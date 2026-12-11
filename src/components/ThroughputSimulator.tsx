import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { simulatePortTraffic } from '../engine/throughput'
import type { FirewallState, PortDefinition, SimulationParams } from '../types/port'
import { DoorIllustration } from './DoorIllustration'
import { BurstIcon, PauseIcon, PlayIcon, ResetIcon } from './Icons'
import { resolvePortAccentHex } from './accent'

interface ThroughputSimulatorProps {
  port: PortDefinition
}

interface PacketParticle {
  id: number
  progress: number // 0 -> 1 across pipeline
  direction: 1 | -1
  kind: 'data' | 'ack' | 'rst' | 'retx'
  willDrop: boolean
  droppedAt: number | null
  dropFade: number
}

const DEFAULT_PARAMS: SimulationParams = {
  firewall: 'open',
  bandwidthMbps: 100,
  latencyMs: 25,
  packetLossPct: 0,
  payloadKB: 1024,
}

const FIREWALL_OPTIONS: Array<{ value: FirewallState; label: string }> = [
  { value: 'open', label: 'Otevřený' },
  { value: 'closed', label: 'Zavřený (RST)' },
  { value: 'filtered', label: 'Filtrovaný (DROP)' },
]

export function ThroughputSimulator({ port }: ThroughputSimulatorProps) {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS)
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [isPaused, setIsPaused] = useState<boolean>(() => reducedMotion)

  const metrics = useMemo(() => simulatePortTraffic(port, params), [port, params])

  // Throughput history sparkline across parameter changes
  const [history, setHistory] = useState<number[]>(() => [
    simulatePortTraffic(port, DEFAULT_PARAMS).effectiveMbps,
  ])

  useEffect(() => {
    const initial = simulatePortTraffic(port, DEFAULT_PARAMS).effectiveMbps
    setParams(DEFAULT_PARAMS)
    setHistory([initial])
  }, [port])

  const updateParam = useCallback(
    <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
      setParams((prev) => {
        const next = { ...prev, [key]: value }
        const nextMetrics = simulatePortTraffic(port, next)
        setHistory((hist) => [...hist.slice(-23), nextMetrics.effectiveMbps])
        return next
      })
    },
    [port],
  )

  const handleResetParams = useCallback(() => {
    const nextMetrics = simulatePortTraffic(port, DEFAULT_PARAMS)
    setParams(DEFAULT_PARAMS)
    setHistory((hist) => [...hist.slice(-23), nextMetrics.effectiveMbps])
  }, [port])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches)
      setIsPaused(e.matches)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const accentHex = resolvePortAccentHex(port)

  // Canvas animation state kept in refs for smooth 60fps loop without React re-renders
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const particlesRef = useRef<PacketParticle[]>([])
  const nextPacketIdRef = useRef(1)
  const paramsRef = useRef(params)
  const metricsRef = useRef(metrics)
  const pausedRef = useRef(isPaused)
  const accentRef = useRef(accentHex)
  const portRef = useRef(port)
  const shieldPulseRef = useRef(0)

  paramsRef.current = params
  metricsRef.current = metrics
  pausedRef.current = isPaused
  accentRef.current = accentHex
  portRef.current = port

  const spawnPacket = useCallback((kind: PacketParticle['kind'] = 'data', startProgress = 0.11) => {
    const p = paramsRef.current
    const willDrop = kind === 'data' && p.firewall === 'open' && Math.random() < p.packetLossPct / 100
    particlesRef.current.push({
      id: nextPacketIdRef.current++,
      progress: startProgress,
      direction: kind === 'ack' || kind === 'rst' ? -1 : 1,
      kind,
      willDrop,
      droppedAt: null,
      dropFade: 1,
    })
    if (particlesRef.current.length > 36) {
      particlesRef.current = particlesRef.current.slice(-36)
    }
  }, [])

  const handleSendBurst = useCallback(() => {
    for (let i = 0; i < 4; i++) {
      spawnPacket('data', 0.11 - i * 0.03)
    }
  }, [spawnPacket])

  useEffect(() => {
    particlesRef.current = []
    spawnPacket('data', 0.18)
    spawnPacket('data', 0.42)
  }, [port.id, spawnPacket])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    let width = Math.max(280, container.clientWidth)
    const height = 148

    const applySize = () => {
      width = Math.max(280, container.clientWidth)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }
    applySize()

    const observer = new ResizeObserver(applySize)
    observer.observe(container)

    let rafId = 0
    let lastTime = performance.now()
    let spawnAccumulator = 0

    const drawFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const curParams = paramsRef.current
      const curPort = portRef.current
      const curAccent = accentRef.current
      const paused = pausedRef.current

      // Node X positions with safe horizontal padding for labels like "Server :51820"
      const padLeft = width < 420 ? 38 : 46
      const padRight = width < 420 ? 48 : 54
      const xClient = padLeft
      const xServer = Math.max(padLeft + 150, width - padRight)
      const span = xServer - xClient
      const xNetwork = xClient + span * 0.34
      const xFirewall = xClient + span * 0.67
      const wireY = 54

      const clientNorm = xClient / width
      const firewallNorm = xFirewall / width
      const serverNorm = xServer / width

      // Update particles when not paused
      if (!paused) {
        const spawnInterval = Math.max(0.22, 1.05 - (curParams.bandwidthMbps / 1000) * 0.72)
        spawnAccumulator += dt
        if (spawnAccumulator >= spawnInterval) {
          spawnAccumulator = 0
          spawnPacket('data', clientNorm)
        }

        const speed = Math.max(0.18, 0.78 - (curParams.latencyMs / 300) * 0.52)
        const nextParticles: PacketParticle[] = []

        for (const pkt of particlesRef.current) {
          if (pkt.droppedAt !== null) {
            pkt.dropFade -= dt * 1.9
            if (pkt.dropFade > 0) nextParticles.push(pkt)
            continue
          }

          pkt.progress += pkt.direction * speed * dt

          if (pkt.direction === 1) {
            if (pkt.willDrop && pkt.progress >= (clientNorm + firewallNorm) * 0.52) {
              pkt.droppedAt = pkt.progress
              if (curPort.transport !== 'UDP') {
                spawnPacket('retx', clientNorm)
              }
              nextParticles.push(pkt)
              continue
            }

            if (curParams.firewall === 'filtered' && pkt.progress >= firewallNorm - 0.02) {
              pkt.droppedAt = firewallNorm - 0.02
              shieldPulseRef.current = 1
              nextParticles.push(pkt)
              continue
            }

            if (curParams.firewall === 'closed' && pkt.progress >= serverNorm - 0.05) {
              pkt.direction = -1
              pkt.kind = 'rst'
              pkt.progress = serverNorm - 0.05
              nextParticles.push(pkt)
              continue
            }

            if (curParams.firewall === 'open' && pkt.progress >= serverNorm - 0.01) {
              if (pkt.kind === 'data' || pkt.kind === 'retx') {
                spawnPacket('ack', serverNorm - 0.02)
              }
              continue
            }
          } else {
            if (pkt.progress <= clientNorm + 0.01) {
              continue
            }
          }

          nextParticles.push(pkt)
        }

        particlesRef.current = nextParticles
        shieldPulseRef.current = Math.max(0, shieldPulseRef.current - dt * 2.2)
      }

      // Draw wire background rail
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(xClient, wireY)
      ctx.lineTo(xServer, wireY)
      ctx.stroke()

      // Active path highlight up to firewall or server
      const activeEndX = curParams.firewall === 'filtered' ? xFirewall : xServer
      ctx.strokeStyle =
        curParams.firewall === 'closed'
          ? 'rgba(251, 97, 122, 0.35)'
          : curParams.firewall === 'filtered'
            ? 'rgba(251, 191, 36, 0.35)'
            : `${curAccent}55`
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(xClient, wireY)
      ctx.lineTo(activeEndX, wireY)
      ctx.stroke()

      // Firewall barrier visual
      if (curParams.firewall === 'filtered') {
        ctx.save()
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + shieldPulseRef.current * 0.45})`
        ctx.lineWidth = 2
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(xFirewall + 16, wireY - 26)
        ctx.lineTo(xFirewall + 16, wireY + 26)
        ctx.stroke()
        ctx.restore()
      }

      // Draw particles (or clean static sample when paused initially)
      const renderParticles =
        particlesRef.current.length > 0
          ? particlesRef.current
          : [
              {
                id: 0,
                progress: curParams.firewall === 'filtered' ? firewallNorm - 0.06 : (clientNorm + serverNorm) * 0.5,
                direction: 1 as const,
                kind: 'data' as const,
                willDrop: false,
                droppedAt: null,
                dropFade: 1,
              },
            ]

      for (const pkt of renderParticles) {
        const px = Math.max(xClient, Math.min(xServer, pkt.progress * width))
        const py =
          pkt.droppedAt !== null
            ? wireY + 18 + (1 - pkt.dropFade) * 20
            : pkt.direction === -1
              ? wireY + 20
              : wireY - 20
        const alpha = pkt.droppedAt !== null ? Math.max(0, pkt.dropFade) : 1

        let color = curAccent
        let tag =
          curPort.security === 'encrypted'
            ? curPort.transport === 'UDP'
              ? 'ENC'
              : 'TLS'
            : 'DATA'
        if (pkt.kind === 'ack') {
          color = '#34d399'
          tag = 'ACK'
        } else if (pkt.kind === 'rst') {
          color = '#fb617a'
          tag = 'RST'
        } else if (pkt.kind === 'retx') {
          color = '#fbbf24'
          tag = 'RETX'
        } else if (pkt.droppedAt !== null) {
          color = curParams.firewall === 'filtered' ? '#fbbf24' : '#fb617a'
          tag = curParams.firewall === 'filtered' ? 'DROP' : 'LOSS'
        }

        ctx.save()
        ctx.globalAlpha = alpha
        ctx.fillStyle = '#0d121b'
        ctx.strokeStyle = color
        ctx.lineWidth = 1.6

        const boxW = tag.length > 3 ? 34 : 28
        const boxH = 16
        ctx.beginPath()
        ctx.roundRect(px - boxW / 2, py - boxH / 2, boxW, boxH, 4)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = color
        ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tag, px, py + 0.5)
        ctx.restore()
      }

      // Draw 4 architectural pipeline nodes
      const nodes = [
        { x: xClient, label: 'Klient', sub: 'Zdroj', color: '#cbd5e1' },
        {
          x: xNetwork,
          label: 'Síť',
          sub: `${curParams.latencyMs} ms · ${curParams.packetLossPct}% ztr.`,
          color: curParams.packetLossPct > 0 ? '#fbbf24' : '#60a5fa',
        },
        {
          x: xFirewall,
          label: 'Firewall',
          sub:
            curParams.firewall === 'open'
              ? 'ALLOW'
              : curParams.firewall === 'closed'
                ? 'REJECT'
                : 'DROP',
          color:
            curParams.firewall === 'open'
              ? '#34d399'
              : curParams.firewall === 'closed'
                ? '#fb617a'
                : '#fbbf24',
        },
        {
          x: xServer,
          label: `Server :${curPort.port}`,
          sub: curPort.name,
          color: curParams.firewall === 'closed' ? '#fb617a' : curAccent,
        },
      ]

      for (const node of nodes) {
        ctx.fillStyle = '#161c2a'
        ctx.strokeStyle = node.color
        ctx.lineWidth = 1.75
        ctx.beginPath()
        ctx.arc(node.x, wireY, 9.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = node.color
        ctx.beginPath()
        ctx.arc(node.x, wireY, 3.6, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#f1f5f9'
        ctx.font = '600 12px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'alphabetic'
        ctx.fillText(node.label, node.x, wireY + 46)

        ctx.fillStyle = '#94a3b8'
        ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        ctx.fillText(node.sub, node.x, wireY + 62)
      }

      rafId = requestAnimationFrame(drawFrame)
    }

    rafId = requestAnimationFrame(drawFrame)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [spawnPacket])

  const bwId = useId()
  const latId = useId()
  const lossId = useId()
  const sizeId = useId()

  // Sparkline geometry
  const sparkMax = Math.max(port.baseMaxMbps, params.bandwidthMbps, ...history, 10)
  const sparkPoints = history
    .map((val, idx) => {
      const x = history.length === 1 ? 180 : 34 + (idx / (history.length - 1)) * 316
      const y = 66 - (Math.min(val, sparkMax) / sparkMax) * 52
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const lastSparkY = 66 - (Math.min(history[history.length - 1] ?? 0, sparkMax) / sparkMax) * 52
  const lastSparkX = history.length === 1 ? 180 : 350
  const sparkColor = metrics.effectiveMbps === 0 ? '#fb617a' : accentHex

  const statusTone =
    metrics.statusCode === 'ESTABLISHED'
      ? 'success'
      : metrics.statusCode === 'CONNECTION_REFUSED'
        ? 'danger'
        : 'warning'

  return (
    <div className="sim-layout">
      {/* Live Canvas Pipeline + Door State */}
      <div className="sim-stage-card">
        <div className="sim-stage-header">
          <div className="sim-stage-title-wrap">
            <h3 className="sim-section-heading">Živý tok paketů a stav dveří</h3>
            <span className={`sim-status-chip sim-status-chip--${statusTone}`}>
              {metrics.statusCode}
            </span>
          </div>
          <div className="sim-stage-actions">
            <button
              type="button"
              className="btn-compact"
              onClick={() => setIsPaused((prev) => !prev)}
            >
              {isPaused ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
              <span>{isPaused ? 'Spustit' : 'Pozastavit'}</span>
            </button>
            <button type="button" className="btn-compact btn-compact--accent" onClick={handleSendBurst}>
              <BurstIcon size={14} />
              <span>Odeslat dávku</span>
            </button>
          </div>
        </div>

        <div className="sim-stage-body">
          <div className="sim-canvas-wrap" ref={containerRef}>
            <canvas
              ref={canvasRef}
              className="sim-canvas"
              aria-label={`Animace průtoku paketů na port ${port.port} (${port.name}), stav firewallu: ${metrics.statusLabel}`}
            />
          </div>
          <div className="sim-door-status-box">
            <DoorIllustration
              port={port.port}
              visualKind={port.visualKind}
              accentHex={accentHex}
              state={params.firewall}
            />
            <span className="sim-door-state-label">{metrics.statusLabel}</span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="sim-controls-grid">
        <div className="sim-control-panel">
          <div className="sim-control-header">
            <span className="sim-control-title">Pravidlo firewallu na cílových dveřích</span>
            <button type="button" className="btn-text-reset" onClick={handleResetParams}>
              <ResetIcon size={13} />
              <span>Výchozí parametry</span>
            </button>
          </div>

          <div className="firewall-switch" role="radiogroup" aria-label="Stav firewallu">
            {FIREWALL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={params.firewall === opt.value}
                className={`firewall-option firewall-option--${opt.value}${params.firewall === opt.value ? ' is-active' : ''}`}
                onClick={() => updateParam('firewall', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="sliders-grid">
            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor={bwId}>Šířka pásma linky</label>
                <output htmlFor={bwId} className="slider-readout tabular-nums">
                  {params.bandwidthMbps} Mbps
                </output>
              </div>
              <input
                id={bwId}
                type="range"
                min={10}
                max={1000}
                step={10}
                value={params.bandwidthMbps}
                onChange={(e) => updateParam('bandwidthMbps', Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor={latId}>Jednosměrná latence</label>
                <output htmlFor={latId} className="slider-readout tabular-nums">
                  {params.latencyMs} ms
                </output>
              </div>
              <input
                id={latId}
                type="range"
                min={5}
                max={300}
                step={5}
                value={params.latencyMs}
                onChange={(e) => updateParam('latencyMs', Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor={lossId}>Ztrátovost paketů</label>
                <output htmlFor={lossId} className="slider-readout tabular-nums">
                  {params.packetLossPct} %
                </output>
              </div>
              <input
                id={lossId}
                type="range"
                min={0}
                max={25}
                step={1}
                value={params.packetLossPct}
                onChange={(e) => updateParam('packetLossPct', Number(e.target.value))}
              />
            </div>

            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor={sizeId}>Velikost dat</label>
                <output htmlFor={sizeId} className="slider-readout tabular-nums">
                  {params.payloadKB} KB
                </output>
              </div>
              <input
                id={sizeId}
                type="range"
                min={64}
                max={10240}
                step={64}
                value={params.payloadKB}
                onChange={(e) => updateParam('payloadKB', Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        {/* KPIs + History Sparkline */}
        <div className="sim-telemetry-panel">
          <div className="kpi-grid">
            <div className="kpi-tile">
              <span className="kpi-label">Propustnost</span>
              <strong className="kpi-value tabular-nums">{metrics.effectiveMbps} Mbps</strong>
              <span className="kpi-sub tabular-nums">Limit služby: {port.baseMaxMbps} Mbps</span>
            </div>

            <div className="kpi-tile">
              <span className="kpi-label">Skutečné RTT</span>
              <strong className="kpi-value tabular-nums">
                {metrics.statusCode === 'TIMEOUT_DROPPED' ? 'Bez odpovědi' : `${metrics.effectiveRttMs} ms`}
              </strong>
              <span className="kpi-sub tabular-nums">Režie portu: +{port.defaultRttOverheadMs} ms</span>
            </div>

            <div className="kpi-tile">
              <span className="kpi-label">Doručeno</span>
              <strong className="kpi-value tabular-nums">{metrics.deliveryRatePct} %</strong>
              <span className="kpi-sub tabular-nums">Retransmise: {metrics.retransmitRatePct} %</span>
            </div>

            <div className="kpi-tile">
              <span className="kpi-label">Doba přenosu</span>
              <strong className="kpi-value tabular-nums">
                {metrics.transferTimeMs !== null ? `${metrics.transferTimeMs} ms` : 'Nedoručeno'}
              </strong>
              <span className="kpi-sub tabular-nums">Handshake: {metrics.handshakeTimeMs} ms</span>
            </div>
          </div>

          {/* Live SVG Throughput History */}
          <div className="sparkline-box">
            <div className="sparkline-header">
              <span className="sparkline-title">Vývoj propustnosti při ladění linky</span>
              <span className="sparkline-current tabular-nums" style={{ color: sparkColor }}>
                {metrics.effectiveMbps} Mbps
              </span>
            </div>
            <svg
              viewBox="0 0 360 80"
              className="sparkline-svg"
              role="img"
              aria-label={`Graf historie propustnosti, aktuálně ${metrics.effectiveMbps} Mbps`}
            >
              <line x1="34" y1="14" x2="352" y2="14" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
              <line x1="34" y1="40" x2="352" y2="40" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
              <line x1="34" y1="66" x2="352" y2="66" stroke="rgba(148,163,184,0.28)" strokeWidth="1" />
              <text x="30" y="17" textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="var(--font-mono)">
                {Math.round(sparkMax)}
              </text>
              <text x="30" y="69" textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="var(--font-mono)">
                0
              </text>
              {history.length > 1 && (
                <>
                  <polygon
                    points={`34,66 ${sparkPoints} 350,66`}
                    fill={sparkColor}
                    fillOpacity="0.14"
                  />
                  <polyline
                    points={sparkPoints}
                    fill="none"
                    stroke={sparkColor}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
              <circle cx={lastSparkX} cy={lastSparkY} r="4" fill={sparkColor} />
            </svg>
          </div>
        </div>
      </div>

      {/* Diagnosis Banner */}
      <div className={`diagnosis-banner diagnosis-banner--${statusTone}`} role="status" aria-live="polite">
        <strong className="diagnosis-title">{metrics.statusLabel}:</strong>{' '}
        <span>{metrics.diagnosis}</span>
      </div>
    </div>
  )
}
