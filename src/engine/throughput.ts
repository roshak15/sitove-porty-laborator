import type { PortDefinition, SimulationMetrics, SimulationParams } from '../types/port'

const CONNECTIONLESS_UDP_PORTS = new Set([53, 67, 123])

export function simulatePortTraffic(
  port: PortDefinition,
  params: SimulationParams,
): SimulationMetrics {
  const latencyMs = Math.max(0, params.latencyMs)
  const bandwidthMbps = Math.max(0, params.bandwidthMbps)
  const packetLossPct = Math.min(100, Math.max(0, params.packetLossPct))
  const payloadKB = Math.max(0, params.payloadKB)

  if (params.firewall === 'closed') {
    const rttMs = Math.max(1, Math.round(latencyMs * 2))
    const rejectionHint =
      port.transport === 'UDP'
        ? 'ICMP Port Unreachable'
        : 'TCP RST (Reset)'

    return {
      effectiveMbps: 0,
      effectiveRttMs: rttMs,
      deliveryRatePct: 0,
      retransmitRatePct: 0,
      handshakeTimeMs: rttMs,
      transferTimeMs: null,
      statusCode: 'CONNECTION_REFUSED',
      statusLabel: 'Spojení odmítnuto (RST / ICMP)',
      diagnosis: `Dveře portu ${port.port} (${port.name}) jsou zavřené — cílový systém okamžitě vrátil zprávu ${rejectionHint}. Klient tak poznal zamítnutí za ${rttMs} ms bez zbytečného čekání.`,
    }
  }

  if (params.firewall === 'filtered') {
    const timeoutMs = Math.max(3000, Math.round(latencyMs * 12))

    return {
      effectiveMbps: 0,
      effectiveRttMs: 0,
      deliveryRatePct: 0,
      retransmitRatePct: 0,
      handshakeTimeMs: timeoutMs,
      transferTimeMs: null,
      statusCode: 'TIMEOUT_DROPPED',
      statusLabel: 'Časový limit vypršel (DROP)',
      diagnosis: `Firewall tiše zahazuje pakety pro port ${port.port} (${port.name}) pravidlem DROP bez jakékoli odpovědi. Na rozdíl od zavřeného portu (RST) klient marně opakuje pokusy až do vypršení limitu (${timeoutMs} ms).`,
    }
  }

  const baseRtt = Math.max(2, latencyMs * 2 + port.defaultRttOverheadMs)
  const isPureUdp = port.transport === 'UDP'

  let handshakeRounds = 1
  if (CONNECTIONLESS_UDP_PORTS.has(port.port)) {
    handshakeRounds = 0
  } else if (port.port === 51820) {
    handshakeRounds = 1
  } else if (port.security === 'encrypted' || port.security === 'starttls') {
    handshakeRounds = 2
  }

  const handshakeTimeMs = Number((handshakeRounds * baseRtt).toFixed(1))
  const lossFrac = Math.min(1, packetLossPct / 100)

  let lossScale: number
  let retransmitRatePct: number
  let deliveryRatePct: number

  if (isPureUdp) {
    retransmitRatePct = 0
    deliveryRatePct = Number(Math.max(0, 100 - packetLossPct).toFixed(1))
    lossScale = Math.max(0, 1 - lossFrac)
  } else {
    const latencyFactor = Math.max(0.5, latencyMs / 35)
    lossScale =
      lossFrac >= 1 ? 0 : 1 / (1 + 2.8 * Math.sqrt(lossFrac) * latencyFactor)
    retransmitRatePct = Number(Math.min(45, packetLossPct * 1.4).toFixed(1))
    deliveryRatePct = Number(Math.max(20, 100 - packetLossPct * 0.35).toFixed(1))
  }

  const overheadFactor = Math.max(0.15, 1 - port.protocolOverheadPct / 100)
  const rttAttenuation = isPureUdp
    ? 1
    : 1 / (1 + Math.max(0, latencyMs - 15) / 450)

  const rawMbps =
    Math.min(bandwidthMbps, port.baseMaxMbps) *
    overheadFactor *
    lossScale *
    rttAttenuation

  const effectiveMbps = Number(Math.max(0, rawMbps).toFixed(2))
  const effectiveRttMs = Number(baseRtt.toFixed(1))
  const transferTimeMs =
    effectiveMbps > 0
      ? Number(((payloadKB * 8) / effectiveMbps + handshakeTimeMs).toFixed(1))
      : null

  let diagnosis: string
  if (packetLossPct >= 5) {
    if (isPureUdp) {
      diagnosis = `Ztrátovost ${packetLossPct} % na čistém UDP (${port.name}) způsobuje přímou ztrátu dat: doručí se jen ${deliveryRatePct} % datagramů, protože transportní vrstva neprovádí automatické opakování (retransmise).`
    } else {
      diagnosis = `Ztrátovost ${packetLossPct} % nutí protokol TCP zmenšovat okno zahlcení (cwnd) a znovu posílat ${retransmitRatePct} % paketů. Reálná propustnost (throughput) proto klesla na ${effectiveMbps} Mbps, přestože spolehlivé doručení zůstává ${deliveryRatePct} %.`
    }
  } else if (packetLossPct > 0) {
    if (isPureUdp) {
      diagnosis = `Drobná ztráta ${packetLossPct} % paketů na UDP snižuje míru doručení na ${deliveryRatePct} % bez zdržení retransmisemi.`
    } else {
      diagnosis = `Mírná ztrátovost ${packetLossPct} % spouští občasné retransmise TCP (${retransmitRatePct} %), což snižuje propustnost na ${effectiveMbps} Mbps.`
    }
  } else if (!isPureUdp && latencyMs >= 100) {
    diagnosis = `Vysoké zpoždění sítě (RTT ${effectiveRttMs} ms) prodlužuje úvodní handshake na ${handshakeTimeMs} ms a přes omezení TCP okna (BDP) sráží propustnost na ${effectiveMbps} Mbps.`
  } else if (bandwidthMbps > port.baseMaxMbps * 1.15) {
    diagnosis = `Fyzická linka má ${bandwidthMbps} Mbps, ale samotný protokol ${port.name} má strop zpracování ${port.baseMaxMbps} Mbps a režii ${port.protocolOverheadPct} % — reálný přenos proto dosahuje ${effectiveMbps} Mbps.`
  } else if (port.security === 'encrypted' || port.security === 'starttls') {
    diagnosis = `Linka je stabilní bez ztrát. Šifrování a ${handshakeRounds}-RTT handshake (${handshakeTimeMs} ms) přidávají ${port.protocolOverheadPct} % režii, ale chrání přenos na rychlosti ${effectiveMbps} Mbps.`
  } else if (handshakeRounds === 0) {
    diagnosis = `Bezstavová UDP komunikace na portu ${port.port} (${port.name}) nepotřebuje handshake (0 ms) a při nulové ztrátovosti dosahuje čisté propustnosti ${effectiveMbps} Mbps.`
  } else {
    diagnosis = `Spojení na portu ${port.port} (${port.name}) běží plynule bez ztráty paketů s 1-RTT handshakem (${handshakeTimeMs} ms) a propustností ${effectiveMbps} Mbps.`
  }

  return {
    effectiveMbps,
    effectiveRttMs,
    deliveryRatePct,
    retransmitRatePct,
    handshakeTimeMs,
    transferTimeMs,
    statusCode: 'ESTABLISHED',
    statusLabel: 'Spojení navázáno',
    diagnosis,
  }
}
