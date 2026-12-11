import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { COMPARISON_PAIRS } from '../data/comparisons'
import { PORTS } from '../data/ports'
import { simulatePortTraffic } from '../engine/throughput'
import type { PortDefinition, SimulationParams } from '../types/port'
import { DoorIllustration } from './DoorIllustration'
import { ArrowRightIcon, CloseIcon, LockIcon, UnlockIcon } from './Icons'
import { resolvePortAccentCss, resolvePortAccentHex } from './accent'

interface ComparisonModalProps {
  isOpen: boolean
  onClose: () => void
  onOpenPortLab: (portId: string) => void
}

export function ComparisonModal({ isOpen, onClose, onOpenPortLab }: ComparisonModalProps) {
  const [selectedPairId, setSelectedPairId] = useState<string>(() => COMPARISON_PAIRS[0]?.id ?? '')
  const [bandwidthMbps, setBandwidthMbps] = useState(100)
  const [latencyMs, setLatencyMs] = useState(25)
  const [packetLossPct, setPacketLossPct] = useState(0)

  const titleId = useId()
  const bwId = useId()
  const latId = useId()
  const lossId = useId()
  const closeBtnRef = useRef<HTMLButtonElement | null>(null)

  const portMap = useMemo(() => {
    const map = new Map<string, PortDefinition>()
    for (const p of PORTS) {
      map.set(p.id, p)
    }
    return map
  }, [])

  useEffect(() => {
    if (!isOpen) return
    if (!COMPARISON_PAIRS.some((pair) => pair.id === selectedPairId)) {
      setSelectedPairId(COMPARISON_PAIRS[0]?.id ?? '')
    }
  }, [isOpen, selectedPairId])

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const activePair =
    COMPARISON_PAIRS.find((pair) => pair.id === selectedPairId) ?? COMPARISON_PAIRS[0] ?? null

  const sharedParams: SimulationParams = {
    firewall: 'open',
    bandwidthMbps,
    latencyMs,
    packetLossPct,
    payloadKB: 1024,
  }

  const leftPort = activePair ? portMap.get(activePair.leftPortId) : undefined
  const rightPort = activePair ? portMap.get(activePair.rightPortId) : undefined

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="modal-dialog comparison-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="comp-modal-header">
          <div className="lab-modal-topbar">
            <h2 id={titleId} className="comp-title">
              Porovnání dvojic portů
            </h2>

            <button
              ref={closeBtnRef}
              type="button"
              className="btn-modal-close"
              onClick={onClose}
              aria-label="Zavřít srovnání portů"
            >
              <CloseIcon size={18} />
              <span className="btn-modal-close-text">Zavřít</span>
            </button>
          </div>
        </header>

        <div className="comp-modal-body">
          {COMPARISON_PAIRS.length > 0 && (
            <div className="comp-pair-selector" role="group" aria-label="Výběr dvojice portů">
              {COMPARISON_PAIRS.map((pair) => {
                const isSelected = activePair?.id === pair.id
                return (
                  <button
                    key={pair.id}
                    type="button"
                    className={`comp-pair-chip${isSelected ? ' is-active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedPairId(pair.id)}
                  >
                    <span className="comp-pair-chip-title tabular-nums">{pair.title}</span>
                  </button>
                )
              })}
            </div>
          )}

          {!activePair ? (
            <div className="empty-panel">
              <p>Srovnávací dvojice zatím nejsou k dispozici.</p>
            </div>
          ) : (
            <>
              <p className="comp-active-subtitle">{activePair.subtitle}</p>

              {/* Shared Network Condition Sliders */}
              <section className="comp-sliders-panel" aria-label="Sdílené parametry sítě">
                <div className="comp-sliders-grid">
                  <div className="slider-field">
                    <div className="slider-label-row">
                      <label htmlFor={bwId}>Šířka pásma</label>
                      <output htmlFor={bwId} className="slider-readout tabular-nums">
                        {bandwidthMbps} Mbps
                      </output>
                    </div>
                    <input
                      id={bwId}
                      type="range"
                      min={10}
                      max={1000}
                      step={10}
                      value={bandwidthMbps}
                      onChange={(e) => setBandwidthMbps(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-field">
                    <div className="slider-label-row">
                      <label htmlFor={latId}>Jednosměrná latence</label>
                      <output htmlFor={latId} className="slider-readout tabular-nums">
                        {latencyMs} ms
                      </output>
                    </div>
                    <input
                      id={latId}
                      type="range"
                      min={5}
                      max={300}
                      step={5}
                      value={latencyMs}
                      onChange={(e) => setLatencyMs(Number(e.target.value))}
                    />
                  </div>

                  <div className="slider-field">
                    <div className="slider-label-row">
                      <label htmlFor={lossId}>Ztrátovost paketů</label>
                      <output htmlFor={lossId} className="slider-readout tabular-nums">
                        {packetLossPct} %
                      </output>
                    </div>
                    <input
                      id={lossId}
                      type="range"
                      min={0}
                      max={25}
                      step={1}
                      value={packetLossPct}
                      onChange={(e) => setPacketLossPct(Number(e.target.value))}
                    />
                  </div>
                </div>
              </section>

              {/* Side-by-Side Port Columns */}
              <div className="comp-columns">
                {[leftPort, rightPort].map((sidePort, idx) => {
                  if (!sidePort) {
                    return (
                      <div key={`missing-${idx}`} className="comp-side-card">
                        <p>Port pro tuto stranu srovnání nebyl nalezen.</p>
                      </div>
                    )
                  }

                  const sim = simulatePortTraffic(sidePort, sharedParams)
                  const accentCss = resolvePortAccentCss(sidePort)
                  const accentHex = resolvePortAccentHex(sidePort)
                  const previewFrame =
                    sidePort.sniffer.frames.find((frame) => frame.sensitive) ??
                    sidePort.sniffer.frames[0]
                  const isPlaintextLeak = Boolean(
                    previewFrame && (previewFrame.sensitive || sidePort.security === 'plaintext'),
                  )

                  return (
                    <section
                      key={sidePort.id}
                      className="comp-side-card"
                      aria-label={`Port ${sidePort.port} ${sidePort.name}`}
                    >
                      <div className="comp-side-head">
                        <div>
                          <span className="comp-side-port tabular-nums" style={{ color: accentCss }}>
                            :{sidePort.port}
                          </span>
                          <h3 className="comp-side-name">{sidePort.name}</h3>
                          <p className="comp-side-fullname">{sidePort.fullName}</p>
                        </div>

                        <DoorIllustration
                          port={sidePort.port}
                          visualKind={sidePort.visualKind}
                          accentHex={accentHex}
                          state="open"
                          compact
                        />
                      </div>

                      <div className="port-card-pills">
                        <span className="port-transport-pill">{sidePort.transport}</span>
                        <span className={`security-pill security-pill--${sidePort.security}`}>
                          {sidePort.securityLabel}
                        </span>
                      </div>

                      <dl className="comp-metrics-list">
                        <div className="comp-metric-row">
                          <dt>Propustnost</dt>
                          <dd className="tabular-nums">{sim.effectiveMbps} Mbps</dd>
                        </div>
                        <div className="comp-metric-row">
                          <dt>Skutečné RTT</dt>
                          <dd className="tabular-nums">{sim.effectiveRttMs} ms</dd>
                        </div>
                        <div className="comp-metric-row">
                          <dt>Doručeno</dt>
                          <dd className="tabular-nums">{sim.deliveryRatePct} %</dd>
                        </div>
                        <div className="comp-metric-row">
                          <dt>Přenos 1 MB</dt>
                          <dd className="tabular-nums">
                            {sim.transferTimeMs !== null ? `${sim.transferTimeMs} ms` : '—'}
                          </dd>
                        </div>
                      </dl>

                      {previewFrame && (
                        <div className="comp-wire-preview">
                          <div className="comp-wire-head">
                            <span>Ukázka odposlechu na síti</span>
                            <span
                              className={`frame-badge ${
                                isPlaintextLeak ? 'frame-badge--leak' : 'frame-badge--safe'
                              }`}
                            >
                              {isPlaintextLeak ? (
                                <UnlockIcon size={12} />
                              ) : (
                                <LockIcon size={12} />
                              )}
                              <span>
                                {isPlaintextLeak
                                  ? 'Čitelný plain text'
                                  : sidePort.security === 'encrypted'
                                    ? 'Šifrovaný přenos'
                                    : 'Bez úniku tajných dat'}
                              </span>
                            </span>
                          </div>
                          <pre
                            className={`frame-code${
                              isPlaintextLeak ? ' frame-code--leak' : ''
                            }`}
                          >
                            <code>{previewFrame.wireView}</code>
                          </pre>
                        </div>
                      )}

                      <button
                        type="button"
                        className="btn-compact comp-open-lab-btn"
                        onClick={() => onOpenPortLab(sidePort.id)}
                      >
                        <span>Otevřít laboratoř portu :{sidePort.port}</span>
                        <ArrowRightIcon size={14} />
                      </button>
                    </section>
                  )
                })}
              </div>

              {/* Key Difference & Takeaway */}
              <div className="comp-summary-grid">
                <div className="comp-summary-box">
                  <h3 className="comp-summary-heading">Klíčový rozdíl</h3>
                  <p className="comp-summary-text">{activePair.keyDifference}</p>
                </div>
                <div className="comp-summary-box comp-summary-box--takeaway">
                  <h3 className="comp-summary-heading">Závěr pro praxi</h3>
                  <p className="comp-summary-text">{activePair.studentTakeaway}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
