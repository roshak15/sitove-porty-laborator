import { useEffect, useMemo, useRef, useState } from 'react'
import { CHAIN_PRESETS, DETECTIVE_CASES, REQUEST_CHAIN_NODES } from '../data/requestChain'
import { simulateRequestChain } from '../engine/chainSimulator'
import type { ChainNodeHealth, DetectiveCase } from '../types/lab'
import type { PortDefinition } from '../types/port'
import { AlertIcon, ArrowRightIcon, CheckIcon, PlayIcon, ResetIcon } from './Icons'
import { resolvePortAccentCss } from './accent'

interface RequestChainLabProps {
  ports: PortDefinition[]
  solvedCaseIds: string[]
  onSolveCase: (caseId: string) => void
  onOpenPortLab: (portId: string) => void
}

type ChainSubMode = 'simulator' | 'detective'

const HEALTH_OPTIONS: Array<{ value: ChainNodeHealth; label: string }> = [
  { value: 'ok', label: 'OK' },
  { value: 'closed', label: 'RST' },
  { value: 'filtered', label: 'DROP' },
  { value: 'degraded', label: 'Pomalý' },
]

function buildHealthyMap(): Record<string, ChainNodeHealth> {
  const map: Record<string, ChainNodeHealth> = {}
  for (const node of REQUEST_CHAIN_NODES) {
    map[node.portId] = 'ok'
  }
  return map
}

export function RequestChainLab({
  ports,
  solvedCaseIds,
  onSolveCase,
  onOpenPortLab,
}: RequestChainLabProps) {
  const portMap = useMemo(() => new Map(ports.map((p) => [p.id, p])), [ports])
  const solvedCasesSet = useMemo(() => new Set(solvedCaseIds), [solvedCaseIds])

  const [subMode, setSubMode] = useState<ChainSubMode>('simulator')
  const [healthMap, setHealthMap] = useState<Record<string, ChainNodeHealth>>(buildHealthyMap)
  const [activeHop, setActiveHop] = useState<number | null>(null)
  const [isAnimating, setIsAnimating] = useState(false)

  // Detective state
  const [selectedCaseId, setSelectedCaseId] = useState<string>(() => DETECTIVE_CASES[0]?.id ?? '')
  const [pickedCulpritByCase, setPickedCulpritByCase] = useState<Record<string, string | null>>({})

  const timerRef = useRef<number | null>(null)

  const clearAnimTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    return () => clearAnimTimer()
  }, [])

  const simulation = useMemo(
    () => simulateRequestChain(REQUEST_CHAIN_NODES, healthMap),
    [healthMap],
  )

  const startChainSweep = () => {
    clearAnimTimer()
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      setActiveHop(null)
      setIsAnimating(false)
      return
    }

    let idx = 0
    setIsAnimating(true)
    setActiveHop(1)

    timerRef.current = window.setInterval(() => {
      idx += 1
      const currentStep = simulation.steps[idx]
      if (!currentStep || currentStep.status === 'skipped') {
        clearAnimTimer()
        setIsAnimating(false)
        setActiveHop(null)
        return
      }
      setActiveHop(currentStep.stepNumber)
    }, 420)
  }

  const handleSelectHealth = (portId: string, health: ChainNodeHealth) => {
    clearAnimTimer()
    setIsAnimating(false)
    setActiveHop(null)
    setHealthMap((prev) => ({
      ...prev,
      [portId]: health,
    }))
  }

  const handleApplyPreset = (health: Record<string, ChainNodeHealth>) => {
    setHealthMap({ ...health })
    clearAnimTimer()
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    let idx = 0
    setIsAnimating(true)
    setActiveHop(1)
    timerRef.current = window.setInterval(() => {
      idx += 1
      const nextHealth = health[REQUEST_CHAIN_NODES[idx]?.portId ?? '']
      const prevHealth = health[REQUEST_CHAIN_NODES[idx - 1]?.portId ?? '']
      if (
        idx >= REQUEST_CHAIN_NODES.length ||
        prevHealth === 'closed' ||
        prevHealth === 'filtered'
      ) {
        clearAnimTimer()
        setIsAnimating(false)
        setActiveHop(null)
        return
      }
      if (nextHealth) {
        setActiveHop(idx + 1)
      }
    }, 380)
  }

  const activeCase: DetectiveCase | undefined = useMemo(
    () => DETECTIVE_CASES.find((c) => c.id === selectedCaseId) ?? DETECTIVE_CASES[0],
    [selectedCaseId],
  )

  const pickedPortId = activeCase ? (pickedCulpritByCase[activeCase.id] ?? null) : null
  const isCaseSolvedCorrectly = Boolean(
    activeCase && pickedPortId && pickedPortId === activeCase.culpritPortId,
  )

  const handlePickSuspect = (portId: string) => {
    if (!activeCase) return
    setPickedCulpritByCase((prev) => ({
      ...prev,
      [activeCase.id]: portId,
    }))
    if (portId === activeCase.culpritPortId) {
      onSolveCase(activeCase.id)
    }
  }

  const handleSimulateDetectiveCase = () => {
    if (!activeCase) return
    setSubMode('simulator')
    handleApplyPreset(activeCase.presetHealth)
  }

  return (
    <div className="lab-workspace" aria-label="Cesta požadavku webem a detektivní případy">
      {/* Sub-mode Toggle */}
      <div className="chain-submode-bar">
        <div className="scope-toggle" role="tablist" aria-label="Režim cesty webu">
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'simulator'}
            className={`scope-btn${subMode === 'simulator' ? ' is-active' : ''}`}
            onClick={() => setSubMode('simulator')}
          >
            Řetězec požadavku (6 portů)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'detective'}
            className={`scope-btn${subMode === 'detective' ? ' is-active' : ''}`}
            onClick={() => setSubMode('detective')}
          >
            Detektivní případy ({solvedCasesSet.size}/{DETECTIVE_CASES.length})
          </button>
        </div>

        <p className="chain-subtitle">
          Co se stane od zapnutí Wi-Fi až po načtení známek ze školní databáze — zkuste libovolný článek rozbít.
        </p>
      </div>

      {subMode === 'simulator' ? (
        <div className="chain-sim-layout">
          {/* Simulated Browser Bar + Presets */}
          <section className="chain-toolbar-card" aria-label="Ovládání simulace webového požadavku">
            <div className="chain-browser-row">
              <div className="chain-url-bar" aria-label="Cílová adresa">
                <span className="chain-url-lock">HTTPS</span>
                <code className="chain-url-text">https://bakalari.skola.cz/rozvrh</code>
              </div>

              <div className="chain-actions-group">
                <button
                  type="button"
                  className="btn-compact"
                  onClick={() => handleApplyPreset(buildHealthyMap())}
                >
                  <ResetIcon size={14} />
                  <span>Vše opravit (OK)</span>
                </button>
                <button
                  type="button"
                  className="btn-primary chain-run-btn"
                  onClick={startChainSweep}
                  disabled={isAnimating}
                >
                  <PlayIcon size={14} />
                  <span>{isAnimating ? 'Probíhá dotaz…' : 'Spustit požadavek'}</span>
                </button>
              </div>
            </div>

            <div className="chain-presets-row" aria-label="Rychlé scénáře poruch">
              <span className="filter-row-label">Scénáře:</span>
              <div className="chain-presets-list">
                {CHAIN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="filter-pill"
                    onClick={() => handleApplyPreset(preset.health)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 6-Node Chain Grid */}
          <section className="chain-nodes-grid" aria-label="Šest kroků síťového požadavku">
            {REQUEST_CHAIN_NODES.map((node, index) => {
              const portDef = portMap.get(node.portId)
              const outcome = simulation.steps[index]
              const currentHealth = healthMap[node.portId] ?? 'ok'
              const isHighlighted = activeHop === node.stepNumber
              const accentCss = portDef ? resolvePortAccentCss(portDef) : 'var(--cat-web)'

              const statusBadgeText =
                outcome?.status === 'passed'
                  ? `OK · ${outcome.elapsedMs} ms`
                  : outcome?.status === 'degraded'
                    ? `Pomalé · ${outcome.elapsedMs} ms`
                    : outcome?.status === 'failed'
                      ? `Selhalo · ${outcome.elapsedMs} ms`
                      : 'Přeskočeno'

              return (
                <article
                  key={node.portId}
                  data-chain-node={node.portId}
                  className={`chain-node-card chain-node-card--${outcome?.status ?? 'passed'}${
                    isHighlighted ? ' is-sweeping' : ''
                  }`}
                >
                  <div className="chain-node-top">
                    <div className="chain-node-step-wrap">
                      <span className="chain-step-badge tabular-nums">{node.stepNumber}</span>
                      <span className="chain-node-port tabular-nums" style={{ color: accentCss }}>
                        :{portDef?.port ?? ''}
                      </span>
                      <strong className="chain-node-name">{portDef?.name ?? node.portId}</strong>
                    </div>

                    <span
                      className={`chain-outcome-pill chain-outcome-pill--${
                        outcome?.status ?? 'passed'
                      } tabular-nums`}
                    >
                      {statusBadgeText}
                    </span>
                  </div>

                  <h3 className="chain-node-title">{node.shortTitle}</h3>
                  <p className="chain-node-desc">{node.roleSummary}</p>

                  <div
                    className="chain-health-switch"
                    role="radiogroup"
                    aria-label={`Stav uzlu ${portDef?.name ?? node.portId}`}
                  >
                    {HEALTH_OPTIONS.map((opt) => {
                      const active = currentHealth === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`chain-health-btn chain-health-btn--${opt.value}${
                            active ? ' is-active' : ''
                          }`}
                          onClick={() => handleSelectHealth(node.portId, opt.value)}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>

                  <div className="chain-node-foot">
                    <span className="chain-node-note">{outcome?.note}</span>
                    {portDef && (
                      <button
                        type="button"
                        className="btn-text-reset"
                        onClick={() => onOpenPortLab(portDef.id)}
                      >
                        Detail
                      </button>
                    )}
                  </div>

                  {index < REQUEST_CHAIN_NODES.length - 1 && (
                    <span className="chain-connector-hint" aria-hidden="true">
                      <ArrowRightIcon size={14} />
                    </span>
                  )}
                </article>
              )
            })}
          </section>

          {/* Simulated Browser Output & Linux CLI Diagnostics */}
          <section
            className={`chain-result-card ${simulation.success ? 'is-success' : 'is-error'}`}
            aria-live="polite"
            aria-label="Výsledek v prohlížeči a diagnostika správce"
          >
            <div className="chain-result-head">
              <div className="chain-result-badge-row">
                <span className={`chain-browser-code ${simulation.success ? 'is-ok' : 'is-fail'}`}>
                  {simulation.browserCode}
                </span>
                <span className="chain-total-time tabular-nums">
                  Celkový čas: {simulation.totalMs} ms
                </span>
              </div>
              <h3 className="chain-result-title">{simulation.browserTitle}</h3>
              <p className="chain-result-explanation">{simulation.browserExplanation}</p>
            </div>

            <div className="chain-cli-box">
              <span className="chain-cli-label">Jak to správce ověří v terminálu:</span>
              <pre className="terminal-output-box">
                <code>{`${simulation.cliCommand}\n${simulation.cliOutput}`}</code>
              </pre>
            </div>
          </section>
        </div>
      ) : (
        /* Detective Sub-mode */
        <div className="detective-layout">
          <div className="detective-case-tabs" role="tablist" aria-label="Výběr detektivního případu">
            {DETECTIVE_CASES.map((c, idx) => {
              const isSelected = activeCase?.id === c.id
              const isSolved = solvedCasesSet.has(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`mission-pill${isSelected ? ' is-active' : ''}${
                    isSolved ? ' is-done' : ''
                  }`}
                  onClick={() => setSelectedCaseId(c.id)}
                >
                  <span className="mission-pill-num tabular-nums">{idx + 1}</span>
                  <span className="mission-pill-text">
                    <strong className="mission-pill-title">Případ {idx + 1}</strong>
                    <span className="mission-pill-diff">{c.symptomCode}</span>
                  </span>
                  {isSolved && (
                    <span className="mission-pill-check" aria-label="Vyřešeno">
                      <CheckIcon size={13} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {activeCase && (
            <section className="detective-case-card" aria-label={activeCase.title}>
              <div className="detective-case-head">
                <span className="chain-browser-code is-fail">{activeCase.symptomCode}</span>
                {solvedCasesSet.has(activeCase.id) && (
                  <span className="port-solved-badge">
                    <CheckIcon size={12} />
                    <span>Vyřešeno</span>
                  </span>
                )}
              </div>

              <h3 className="detective-case-title">{activeCase.title}</h3>
              <p className="detective-ticket-text">{activeCase.ticketText}</p>

              <div className="chain-cli-box">
                <span className="chain-cli-label">Výpis z diagnostiky technika:</span>
                <pre className="terminal-output-box">
                  <code>{`${activeCase.clueCommand}\n${activeCase.clueOutput}`}</code>
                </pre>
              </div>

              <div className="detective-suspects-section">
                <h4 className="sim-section-heading">Které dveře v řetězci chybu způsobily?</h4>
                <div className="detective-suspects-grid">
                  {REQUEST_CHAIN_NODES.map((node) => {
                    const portDef = portMap.get(node.portId)
                    if (!portDef) return null
                    const isPicked = pickedPortId === portDef.id
                    const isCorrect = portDef.id === activeCase.culpritPortId
                    const accentCss = resolvePortAccentCss(portDef)

                    let stateClass = ''
                    if (isPicked) {
                      stateClass = isCorrect ? ' is-correct' : ' is-wrong'
                    }

                    return (
                      <button
                        key={portDef.id}
                        type="button"
                        data-suspect-port={portDef.id}
                        className={`suspect-port-btn${stateClass}`}
                        onClick={() => handlePickSuspect(portDef.id)}
                      >
                        <span className="suspect-port-num tabular-nums" style={{ color: accentCss }}>
                          :{portDef.port}
                        </span>
                        <span className="suspect-port-name">{portDef.name}</span>
                        <span className="suspect-port-role">{node.shortTitle}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {pickedPortId && (
                <div
                  className={`quiz-feedback ${isCaseSolvedCorrectly ? 'is-correct' : 'is-wrong'}`}
                  role="status"
                  aria-live="polite"
                >
                  <div className="quiz-feedback-head">
                    {isCaseSolvedCorrectly ? <CheckIcon size={16} /> : <AlertIcon size={16} />}
                    <strong>
                      {isCaseSolvedCorrectly
                        ? 'Správně! Našli jste příčinu poruchy.'
                        : 'Tady chyba není — zkuste se podívat na kód chyby a výstup terminálu.'}
                    </strong>
                  </div>

                  {isCaseSolvedCorrectly && (
                    <>
                      <p className="quiz-feedback-text">{activeCase.explanation}</p>
                      <div className="quiz-next-wrap">
                        <button
                          type="button"
                          className="btn-compact btn-compact--accent"
                          onClick={handleSimulateDetectiveCase}
                        >
                          <PlayIcon size={14} />
                          <span>Nasimulovat tuto poruchu v řetězci</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
