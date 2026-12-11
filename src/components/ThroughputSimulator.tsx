import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { simulatePortTraffic } from '../engine/throughput'
import type { FirewallState, PortDefinition, SimulationParams } from '../types/port'
import { DoorIllustration } from './DoorIllustration'
import { BurstIcon, PauseIcon, PlayIcon, ResetIcon } from './Icons'
import { resolvePortAccentHex } from './accent'
import { getPortDiagramProfile } from './protocolDiagram'

interface ThroughputSimulatorProps {
  port: PortDefinition
}

type SimSpeed = 0.5 | 1 | 2

interface PacketParticle {
  id: number
  progress: number // 0 -> 1 across pipeline
  direction: 1 | -1
  kind: 'data' | 'reply' | 'ack' | 'rst' | 'retx'
  lane: 0 | 1
  label: string
  willDrop: boolean
  droppedAt: number | null
  dropFade: number
  wide?: boolean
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

const SPEED_OPTIONS: Array<{ value: SimSpeed; label: string; ariaLabel: string }> = [
  { value: 0.5, label: '0.5×', ariaLabel: 'Pomalá rychlost 0.5×' },
  { value: 1, label: '1×', ariaLabel: 'Výuková rychlost 1×' },
  { value: 2, label: '2×', ariaLabel: 'Rychlá rychlost 2×' },
]

function quadraticPoint(
  t: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
): { x: number; y: number } {
  const mt = 1 - t
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  }
}

export function ThroughputSimulator({ port }: ThroughputSimulatorProps) {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS)
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1)
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [isPaused, setIsPaused] = useState<boolean>(() => reducedMotion)

  const profile = useMemo(() => getPortDiagramProfile(port), [port])
  const metrics = useMemo(() => simulatePortTraffic(port, params), [port, params])

  // Throughput history sparkline across parameter changes + calm live sampling
  const [history, setHistory] = useState<number[]>(() => {
    const initial = simulatePortTraffic(port, DEFAULT_PARAMS).effectiveMbps
    return Array(6).fill(initial)
  })

  useEffect(() => {
    const initial = simulatePortTraffic(port, DEFAULT_PARAMS).effectiveMbps
    setParams(DEFAULT_PARAMS)
    setHistory(Array(6).fill(initial))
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

  // Live gentle sparkline heartbeat when active
  useEffect(() => {
    if (isPaused) return
    const timer = window.setInterval(() => {
      const base = metricsRef.current.effectiveMbps
      const sampled =
        paramsRef.current.firewall === 'open' && base > 0
          ? Number((base * (1 + (Math.random() - 0.5) * 0.03)).toFixed(2))
          : 0
      setHistory((hist) => [...hist.slice(-23), sampled])
    }, 1400)
    return () => window.clearInterval(timer)
  }, [isPaused])

  const accentHex = resolvePortAccentHex(port)

  // Canvas animation state kept in refs for smooth 60fps loop without React re-renders
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const particlesRef = useRef<PacketParticle[]>([])
  const nextPacketIdRef = useRef(1)
  const outboundCycleRef = useRef(0)
  const returnCycleRef = useRef(0)
  const laneToggleRef = useRef<0 | 1>(0)
  const paramsRef = useRef(params)
  const metricsRef = useRef(metrics)
  const pausedRef = useRef(isPaused)
  const speedRef = useRef(simSpeed)
  const accentRef = useRef(accentHex)
  const portRef = useRef(port)
  const profileRef = useRef(profile)
  const shieldPulseRef = useRef(0)

  paramsRef.current = params
  metricsRef.current = metrics
  pausedRef.current = isPaused
  speedRef.current = simSpeed
  accentRef.current = accentHex
  portRef.current = port
  profileRef.current = profile

  const spawnPacket = useCallback(
    (
      kind: PacketParticle['kind'] = 'data',
      startProgress = 0.14,
      forcedLane?: 0 | 1,
    ) => {
      const p = paramsRef.current
      const prof = profileRef.current
      const lane: 0 | 1 =
        forcedLane !== undefined
          ? forcedLane
          : prof.topology === 'dual-channel' && prof.secondaryChannel && kind === 'data' && p.firewall === 'open'
            ? (laneToggleRef.current = laneToggleRef.current === 0 ? 1 : 0)
            : 0

      let label = 'DATA'
      let wide = false

      if (kind === 'ack') {
        label = 'ACK'
      } else if (kind === 'rst') {
        label = 'RST'
      } else if (kind === 'retx') {
        label = 'RETX'
      } else if (kind === 'reply') {
        const pool =
          lane === 1 && prof.secondaryChannel ? prof.secondaryChannel.returnTags : prof.returnTags
        const idx = returnCycleRef.current++ % Math.max(1, pool.length)
        label = pool[idx] ?? 'OK'
        wide = Boolean(prof.wideReturnFrames)
      } else {
        const pool =
          lane === 1 && prof.secondaryChannel ? prof.secondaryChannel.outboundTags : prof.outboundTags
        const idx = outboundCycleRef.current++ % Math.max(1, pool.length)
        label = pool[idx] ?? 'DATA'
      }

      const willDrop = kind === 'data' && p.firewall === 'open' && Math.random() < p.packetLossPct / 100
      particlesRef.current.push({
        id: nextPacketIdRef.current++,
        progress: startProgress,
        direction: kind === 'ack' || kind === 'reply' || kind === 'rst' ? -1 : 1,
        kind,
        lane,
        label,
        willDrop,
        droppedAt: null,
        dropFade: 1,
        wide,
      })
      if (particlesRef.current.length > 28) {
        particlesRef.current = particlesRef.current.slice(-28)
      }
    },
    [],
  )

  const handleSendBurst = useCallback(() => {
    for (let i = 0; i < 3; i++) {
      spawnPacket('data', 0.15 - i * 0.06)
    }
  }, [spawnPacket])

  useEffect(() => {
    particlesRef.current = []
    outboundCycleRef.current = 0
    returnCycleRef.current = 0
    laneToggleRef.current = 0
    spawnPacket('data', 0.24, 0)
    if (profile.topology === 'dual-channel') {
      spawnPacket('data', 0.44, 1)
    } else {
      spawnPacket('reply', 0.62, 0)
    }
  }, [port.id, profile.topology, spawnPacket])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    let width = Math.max(280, container.clientWidth)
    const height = 204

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
    let replyCycle = 0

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
      const curProfile = profileRef.current
      const curAccent = accentRef.current
      const paused = pausedRef.current
      const curSpeed = speedRef.current

      const isNarrow = width < 400
      const padLeft = isNarrow ? 42 : 54
      const padRight = isNarrow ? 50 : 62
      const xClient = padLeft
      const xServer = Math.max(padLeft + 150, width - padRight)
      const span = xServer - xClient
      const xNetwork = xClient + span * 0.34
      const xFirewall = xClient + span * 0.67

      const isDual = curProfile.topology === 'dual-channel'
      const wireY = isDual ? 68 : 92
      const dataRailY = 118

      const clientNorm = xClient / width
      const networkNorm = xNetwork / width
      const firewallNorm = xFirewall / width
      const serverNorm = xServer / width

      // Update particles when not paused — intentionally calm student reading speed
      const edgePadNorm = Math.max(0.045, 22 / width)
      if (!paused) {
        const spawnInterval =
          Math.max(0.95, 2.75 - (curParams.bandwidthMbps / 1000) * 1.35) / curSpeed
        spawnAccumulator += dt
        if (spawnAccumulator >= spawnInterval) {
          spawnAccumulator = 0
          spawnPacket('data', clientNorm + edgePadNorm)
        }

        const speed =
          Math.max(0.075, 0.27 - (curParams.latencyMs / 300) * 0.15) * curSpeed
        const nextParticles: PacketParticle[] = []

        for (const pkt of particlesRef.current) {
          if (pkt.droppedAt !== null) {
            pkt.dropFade -= dt * 0.52 * curSpeed
            if (pkt.dropFade > 0) nextParticles.push(pkt)
            continue
          }

          pkt.progress += pkt.direction * speed * dt

          if (pkt.direction === 1) {
            if (pkt.willDrop && pkt.progress >= (clientNorm + firewallNorm) * 0.52) {
              pkt.droppedAt = pkt.progress
              if (curPort.transport !== 'UDP') {
                spawnPacket('retx', clientNorm + edgePadNorm, pkt.lane)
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

            if (curParams.firewall === 'closed' && pkt.progress >= serverNorm - edgePadNorm) {
              pkt.direction = -1
              pkt.kind = 'rst'
              pkt.label = curPort.transport === 'UDP' ? 'ICMP' : 'RST'
              pkt.progress = serverNorm - edgePadNorm
              nextParticles.push(pkt)
              continue
            }

            if (curParams.firewall === 'open' && pkt.progress >= serverNorm - edgePadNorm) {
              if (pkt.kind === 'data' || pkt.kind === 'retx') {
                if (!curProfile.usesTcpAck || replyCycle++ % 2 === 0) {
                  spawnPacket('reply', serverNorm - edgePadNorm, pkt.lane)
                } else {
                  spawnPacket('ack', serverNorm - edgePadNorm, pkt.lane)
                }
              }
              continue
            }
          } else {
            if (pkt.progress <= clientNorm + edgePadNorm) {
              continue
            }
          }

          nextParticles.push(pkt)
        }

        particlesRef.current = nextParticles
        shieldPulseRef.current = Math.max(0, shieldPulseRef.current - dt * 0.85)
      }

      // 1. Top-left mode badge describing this protocol's distinct topology
      ctx.save()
      ctx.font = isNarrow
        ? '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        : '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      const badgePadX = 8
      const badgeText = curProfile.modeBadge
      const badgeW = Math.min(width - 16, ctx.measureText(badgeText).width + badgePadX * 2)
      ctx.fillStyle = 'rgba(22, 28, 42, 0.92)'
      ctx.strokeStyle = `${curAccent}55`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(8, 8, badgeW, 20, 5)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = curAccent
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(badgeText, 8 + badgePadX, 18.5, width - 28)
      ctx.restore()

      const activeEndX = curParams.firewall === 'filtered' ? xFirewall : xServer

      // 2. Topology-specific rails, capsules, zones, taps & Bezier arcs
      if (curProfile.topology === 'dual-channel') {
        // Upper Control Channel (:21)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(xServer, wireY)
        ctx.stroke()

        ctx.strokeStyle =
          curParams.firewall === 'closed'
            ? 'rgba(251, 97, 122, 0.38)'
            : curParams.firewall === 'filtered'
              ? 'rgba(251, 191, 36, 0.38)'
              : `${curAccent}66`
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(activeEndX, wireY)
        ctx.stroke()

        // Lower PASV Data Channel (:49152)
        ctx.save()
        ctx.strokeStyle =
          curParams.firewall === 'open'
            ? 'rgba(56, 189, 248, 0.45)'
            : 'rgba(148, 163, 184, 0.22)'
        ctx.lineWidth = 2
        ctx.setLineDash([6, 4])
        ctx.beginPath()
        ctx.moveTo(xClient, dataRailY)
        ctx.lineTo(activeEndX, dataRailY)
        ctx.stroke()

        // Vertical drop lines linking control and passive data channel at client, firewall, server
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
        ctx.lineWidth = 1.2
        ctx.setLineDash([2, 3])
        for (const vx of [xClient, xFirewall, xServer]) {
          ctx.beginPath()
          ctx.moveTo(vx, wireY + 9)
          ctx.lineTo(vx, dataRailY)
          ctx.stroke()
        }
        ctx.restore()

        ctx.fillStyle = '#94a3b8'
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'
        ctx.fillText('Řídicí :21', xClient + 12, wireY - 8)
        ctx.fillText('Datový :49152 (PASV)', xClient + 12, dataRailY + 14)
      } else if (curProfile.topology === 'encrypted-tunnel') {
        // Armored encrypted sheath
        const sheathX = xClient + 10
        const sheathW = Math.max(36, activeEndX - sheathX - 10)
        ctx.save()
        ctx.fillStyle = `${curAccent}14`
        ctx.strokeStyle =
          curParams.firewall === 'open' ? `${curAccent}66` : 'rgba(251, 191, 36, 0.4)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.roundRect(sheathX, wireY - 25, sheathW, 50, 12)
        ctx.fill()
        ctx.stroke()

        // Inner center line
        ctx.strokeStyle = `${curAccent}44`
        ctx.lineWidth = 1.5
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(xServer, wireY)
        ctx.stroke()
        ctx.restore()

        if (curProfile.tunnelLabel) {
          ctx.save()
          ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
          const lbl = `🔒 ${curProfile.tunnelLabel}`
          const lw = ctx.measureText(lbl).width + 14
          const lx = sheathX + sheathW * 0.5 - lw * 0.5
          ctx.fillStyle = '#0d121b'
          ctx.strokeStyle = `${curAccent}66`
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.roundRect(lx, wireY - 36, lw, 18, 4)
          ctx.fill()
          ctx.stroke()
          ctx.fillStyle = curAccent
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(lbl, sheathX + sheathW * 0.5, wireY - 26.5)
          ctx.restore()
        }
      } else if (curProfile.topology === 'plaintext-exposed') {
        // Open unshielded wire
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(xServer, wireY)
        ctx.stroke()

        ctx.strokeStyle =
          curParams.firewall === 'closed'
            ? 'rgba(251, 97, 122, 0.45)'
            : curParams.firewall === 'filtered'
              ? 'rgba(251, 191, 36, 0.42)'
              : 'rgba(251, 97, 122, 0.48)'
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(activeEndX, wireY)
        ctx.stroke()

        // Eavesdropper probe above network node
        ctx.save()
        ctx.strokeStyle = 'rgba(251, 97, 122, 0.72)'
        ctx.lineWidth = 1.6
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.moveTo(xNetwork, wireY - 8)
        ctx.lineTo(xNetwork, 50)
        ctx.stroke()

        const tapText = curProfile.tapLabel ?? 'ODPOSLECH: čitelné!'
        ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        const tw = ctx.measureText(tapText).width + 14
        const tx = Math.max(8, Math.min(width - tw - 8, xNetwork - tw / 2))
        ctx.setLineDash([])
        ctx.fillStyle = 'rgba(251, 97, 122, 0.16)'
        ctx.strokeStyle = 'rgba(251, 97, 122, 0.7)'
        ctx.beginPath()
        ctx.roundRect(tx, 34, tw, 18, 4)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#fda4af'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tapText, tx + tw / 2, 43.5)
        ctx.restore()
      } else if (curProfile.topology === 'starttls-upgrade') {
        // Left half: open plaintext negotiation (amber)
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(xNetwork, wireY)
        ctx.stroke()

        ctx.fillStyle = '#fbbf24'
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'alphabetic'
        ctx.fillText('1. PLAIN', (xClient + xNetwork) * 0.5, wireY - 26)

        // Right half: upgraded TLS sleeve (emerald)
        const tlsStart = xNetwork + 4
        const tlsEnd = Math.max(tlsStart + 18, activeEndX - 8)
        ctx.save()
        ctx.fillStyle = 'rgba(52, 211, 153, 0.10)'
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.52)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.roundRect(tlsStart, wireY - 24, tlsEnd - tlsStart, 48, 10)
        ctx.fill()
        ctx.stroke()

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(xNetwork, wireY)
        ctx.lineTo(activeEndX, wireY)
        ctx.stroke()

        // TLS upgrade collar pill at xNetwork
        ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        const upText = '2. TLS ↑'
        const uw = ctx.measureText(upText).width + 12
        const ux = xNetwork - uw / 2
        ctx.fillStyle = '#0d121b'
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)'
        ctx.beginPath()
        ctx.roundRect(ux, wireY - 40, uw, 18, 4)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#34d399'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(upText, xNetwork, wireY - 30.5)
        ctx.restore()
      } else if (curProfile.topology === 'udp-datagram') {
        // Subtle baseline
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(xServer, wireY)
        ctx.stroke()

        // Outbound upper Bezier arc
        ctx.save()
        ctx.strokeStyle =
          curParams.firewall === 'closed'
            ? 'rgba(251, 97, 122, 0.45)'
            : curParams.firewall === 'filtered'
              ? 'rgba(251, 191, 36, 0.45)'
              : `${curAccent}88`
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.quadraticCurveTo((xClient + activeEndX) * 0.5, wireY - 54, activeEndX, wireY)
        ctx.stroke()

        // Return lower dashed Bezier arc
        if (curParams.firewall !== 'filtered') {
          ctx.strokeStyle =
            curParams.firewall === 'closed'
              ? 'rgba(251, 97, 122, 0.42)'
              : 'rgba(52, 211, 153, 0.48)'
          ctx.lineWidth = 1.8
          ctx.setLineDash([5, 4])
          ctx.beginPath()
          ctx.moveTo(xServer, wireY)
          ctx.quadraticCurveTo((xClient + xServer) * 0.5, wireY + 50, xClient, wireY)
          ctx.stroke()
        }

        // Optional LAN broadcast ripples (DHCP)
        if (curProfile.broadcastRipple && curParams.firewall === 'open') {
          const pulsePhase = ((now / 1000) * 0.65 * curSpeed) % 1
          for (const offset of [0, 0.5]) {
            const p = (pulsePhase + offset) % 1
            const radius = 12 + p * 24
            ctx.strokeStyle = `rgba(96, 165, 250, ${(1 - p) * 0.48})`
            ctx.lineWidth = 1.4
            ctx.setLineDash([3, 3])
            ctx.beginPath()
            ctx.arc(xNetwork, wireY, radius, 0, Math.PI * 2)
            ctx.stroke()
          }
        }
        ctx.restore()
      } else {
        // internal-lan: shaded private LAN / loopback / VPN zone
        const zoneLeft = Math.max(xClient + 24, xNetwork - 22)
        const zoneRight = Math.min(width - 8, xServer + (isNarrow ? 34 : 44))
        ctx.save()
        ctx.fillStyle = `${curAccent}0f`
        ctx.strokeStyle = `${curAccent}48`
        ctx.lineWidth = 1.4
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.roundRect(zoneLeft, wireY - 32, zoneRight - zoneLeft, 64, 10)
        ctx.fill()
        ctx.stroke()
        ctx.setLineDash([])

        if (curProfile.zoneLabel) {
          ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
          ctx.fillStyle = curAccent
          ctx.textAlign = 'right'
          ctx.textBaseline = 'alphabetic'
          ctx.fillText(curProfile.zoneLabel, zoneRight - 8, wireY - 37)
        }
        ctx.restore()

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(xServer, wireY)
        ctx.stroke()

        ctx.strokeStyle =
          curParams.firewall === 'closed'
            ? 'rgba(251, 97, 122, 0.4)'
            : curParams.firewall === 'filtered'
              ? 'rgba(251, 191, 36, 0.4)'
              : `${curAccent}77`
        ctx.beginPath()
        ctx.moveTo(xClient, wireY)
        ctx.lineTo(activeEndX, wireY)
        ctx.stroke()
      }

      // 3. Firewall barrier visual (when filtered)
      if (curParams.firewall === 'filtered') {
        ctx.save()
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + shieldPulseRef.current * 0.45})`
        ctx.lineWidth = 2.2
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(xFirewall + 16, wireY - 28)
        ctx.lineTo(xFirewall + 16, (isDual ? dataRailY : wireY) + 28)
        ctx.stroke()
        ctx.restore()
      }

      // 4. Draw 4 architectural pipeline nodes + bottom labels safely below rails/arcs
      const nodes = [
        {
          x: xClient,
          label: curProfile.clientLabel,
          sub: curProfile.clientSub,
          color: '#cbd5e1',
        },
        {
          x: xNetwork,
          label: curProfile.networkLabel,
          sub:
            curProfile.networkSubOverride ??
            `${curParams.latencyMs} ms · ${curParams.packetLossPct}%`,
          color: curParams.packetLossPct > 0 ? '#fbbf24' : '#60a5fa',
        },
        {
          x: xFirewall,
          label: curProfile.firewallLabel,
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
          label: curProfile.serverLabel,
          sub: curProfile.serverSub,
          color: curParams.firewall === 'closed' ? '#fb617a' : curAccent,
        },
      ]

      const slotMaxWidth = Math.max(58, span * 0.30)

      for (const node of nodes) {
        ctx.fillStyle = '#161c2a'
        ctx.strokeStyle = node.color
        ctx.lineWidth = 1.75
        ctx.beginPath()
        ctx.arc(node.x, wireY, 8.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = node.color
        ctx.beginPath()
        ctx.arc(node.x, wireY, 3.2, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#f1f5f9'
        ctx.font = isNarrow
          ? '600 10.5px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif'
          : '600 12px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'alphabetic'
        const lblHalf = Math.min(slotMaxWidth, ctx.measureText(node.label).width) * 0.5
        const lblX = Math.max(lblHalf + 6, Math.min(width - lblHalf - 6, node.x))
        ctx.fillText(node.label, lblX, 168, slotMaxWidth)

        ctx.fillStyle = '#94a3b8'
        ctx.font = isNarrow
          ? '500 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
          : '500 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        const subHalf = Math.min(slotMaxWidth, ctx.measureText(node.sub).width) * 0.5
        const subX = Math.max(subHalf + 6, Math.min(width - subHalf - 6, node.x))
        ctx.fillText(node.sub, subX, 185, slotMaxWidth)
      }

      // 5. Draw packet pills above rails and clear of node circles
      const renderParticles: PacketParticle[] =
        particlesRef.current.length > 0
          ? particlesRef.current
          : [
              {
                id: 0,
                progress:
                  curParams.firewall === 'filtered'
                    ? firewallNorm - 0.06
                    : (clientNorm + serverNorm) * 0.5,
                direction: 1,
                kind: 'data',
                lane: 0,
                label: curProfile.outboundTags[0] ?? 'DATA',
                willDrop: false,
                droppedAt: null,
                dropFade: 1,
              },
            ]

      for (const pkt of renderParticles) {
        let px: number
        let py: number

        if (curProfile.topology === 'udp-datagram') {
          const rawT =
            span > 0
              ? Math.max(0.06, Math.min(0.94, (pkt.progress * width - xClient) / span))
              : 0.5
          const ctrlY = pkt.direction === 1 ? wireY - 54 : wireY + 50
          const pt = quadraticPoint(rawT, xClient, wireY, (xClient + xServer) * 0.5, ctrlY, xServer, wireY)
          px = pt.x
          py =
            pkt.droppedAt !== null
              ? pt.y + (1 - pkt.dropFade) * 20
              : pt.y
        } else {
          const laneBaseY = isDual && pkt.lane === 1 ? dataRailY : wireY
          px = Math.max(xClient + 24, Math.min(xServer - 24, pkt.progress * width))
          py =
            pkt.droppedAt !== null
              ? laneBaseY + 14 + (1 - pkt.dropFade) * 18
              : pkt.direction === -1
                ? laneBaseY + 15
                : laneBaseY - 15
        }

        const alpha = pkt.droppedAt !== null ? Math.max(0, pkt.dropFade) : 1

        let color = curAccent
        let tag = pkt.label

        if (curProfile.topology === 'starttls-upgrade' && pkt.kind === 'data') {
          if (pkt.progress < networkNorm) {
            color = '#fbbf24'
          } else {
            color = '#34d399'
            if (!tag.startsWith('TLS')) {
              tag = `TLS ${tag}`
            }
          }
        } else if (curProfile.topology === 'plaintext-exposed' && pkt.kind === 'data') {
          color = '#fb617a'
        }

        if (pkt.kind === 'ack') {
          color = '#34d399'
          tag = 'ACK'
        } else if (pkt.kind === 'reply') {
          color = curProfile.topology === 'plaintext-exposed' ? '#fb923c' : '#34d399'
        } else if (pkt.kind === 'rst') {
          color = '#fb617a'
        } else if (pkt.kind === 'retx') {
          color = '#fbbf24'
          tag = 'RETX'
        }

        if (pkt.droppedAt !== null) {
          color = curParams.firewall === 'filtered' ? '#fbbf24' : '#fb617a'
          tag = curParams.firewall === 'filtered' ? 'DROP' : 'LOSS'
        }

        ctx.save()
        ctx.globalAlpha = alpha
        ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        const measured = ctx.measureText(tag).width
        const baseW = Math.max(36, measured + 12)
        const boxW = pkt.wide ? Math.max(58, baseW + 14) : baseW
        const boxH = 17

        ctx.fillStyle = '#0d121b'
        ctx.strokeStyle = color
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.roundRect(px - boxW / 2, py - boxH / 2, boxW, boxH, 4)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = color
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tag, px, py + 0.5)
        ctx.restore()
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
            <div className="sim-speed-group" role="group" aria-label="Rychlost animace">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-label={opt.ariaLabel}
                  aria-pressed={simSpeed === opt.value}
                  className={`sim-speed-btn tabular-nums${simSpeed === opt.value ? ' is-active' : ''}`}
                  onClick={() => setSimSpeed(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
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
              aria-label={`Animace průtoku paketů (${profile.modeBadge}) na port ${port.port} (${port.name}), stav firewallu: ${metrics.statusLabel}`}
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
