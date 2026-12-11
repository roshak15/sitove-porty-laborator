import { useEffect, useMemo, useState } from 'react'
import { MISSIONS } from '../data/missions'
import { evaluateMission } from '../engine/missionAudit'
import type { DoorPolicy, MissionAuditReport, MissionScenario } from '../types/lab'
import type { PortDefinition } from '../types/port'
import { DoorIllustration } from './DoorIllustration'
import { AlertIcon, CheckIcon, PlayIcon, ResetIcon, ShieldIcon } from './Icons'
import { resolvePortAccentCss, resolvePortAccentHex } from './accent'

interface MissionSandboxProps {
  ports: PortDefinition[]
  completedMissionIds: string[]
  onCompleteMission: (missionId: string) => void
  onOpenPortLab: (portId: string) => void
}

const POLICY_OPTIONS: Array<{
  value: DoorPolicy
  shortLabel: string
  hint: string
}> = [
  { value: 'wan', shortLabel: 'WAN', hint: 'Otevřeno z celého internetu' },
  { value: 'lan', shortLabel: 'Jen LAN', hint: 'Pouze interní síť / VPN' },
  { value: 'closed', shortLabel: 'RST', hint: 'Zavřeno (okamžité odmítnutí)' },
  { value: 'filtered', shortLabel: 'DROP', hint: 'Tichý firewall DROP' },
]

function buildInitialPolicies(mission: MissionScenario): Record<string, DoorPolicy> {
  const map: Record<string, DoorPolicy> = {}
  for (const slot of mission.slots) {
    map[slot.portId] = slot.initialPolicy
  }
  return map
}

function mapPolicyToDoorState(policy: DoorPolicy): 'open' | 'closed' | 'filtered' {
  if (policy === 'closed') return 'closed'
  if (policy === 'filtered') return 'filtered'
  return 'open'
}

export function MissionSandbox({
  ports,
  completedMissionIds,
  onCompleteMission,
  onOpenPortLab,
}: MissionSandboxProps) {
  const portMap = useMemo(() => new Map(ports.map((p) => [p.id, p])), [ports])
  const completedSet = useMemo(() => new Set(completedMissionIds), [completedMissionIds])

  const [selectedMissionId, setSelectedMissionId] = useState<string>(
    () => MISSIONS[0]?.id ?? '',
  )
  const mission = useMemo(
    () => MISSIONS.find((m) => m.id === selectedMissionId) ?? MISSIONS[0],
    [selectedMissionId],
  )

  const [policiesByMission, setPoliciesByMission] = useState<
    Record<string, Record<string, DoorPolicy>>
  >(() => {
    const initial: Record<string, Record<string, DoorPolicy>> = {}
    for (const m of MISSIONS) {
      initial[m.id] = buildInitialPolicies(m)
    }
    return initial
  })

  const [reportsByMission, setReportsByMission] = useState<
    Record<string, MissionAuditReport | null>
  >({})
  const [showHint, setShowHint] = useState(false)

  useEffect(() => {
    setShowHint(false)
  }, [mission?.id])

  if (!mission) return null

  const activePolicies = policiesByMission[mission.id] ?? buildInitialPolicies(mission)
  const activeReport = reportsByMission[mission.id] ?? null

  const handleSetPolicy = (portId: string, policy: DoorPolicy) => {
    setPoliciesByMission((prev) => ({
      ...prev,
      [mission.id]: {
        ...(prev[mission.id] ?? buildInitialPolicies(mission)),
        [portId]: policy,
      },
    }))
  }

  const handleResetMission = () => {
    setPoliciesByMission((prev) => ({
      ...prev,
      [mission.id]: buildInitialPolicies(mission),
    }))
    setReportsByMission((prev) => ({
      ...prev,
      [mission.id]: null,
    }))
    setShowHint(false)
  }

  const handleRunAudit = () => {
    const report = evaluateMission(mission, activePolicies, portMap)
    setReportsByMission((prev) => ({
      ...prev,
      [mission.id]: report,
    }))
    if (report.passed) {
      onCompleteMission(mission.id)
    }
  }

  return (
    <div className="lab-workspace" aria-label="Mise zabezpečení serveru">
      {/* Mission Selector Pills */}
      <div className="mission-selector-row" role="tablist" aria-label="Výběr scénáře mise">
        {MISSIONS.map((item, idx) => {
          const isSelected = item.id === mission.id
          const isDone = completedSet.has(item.id)
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`mission-pill${isSelected ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}
              onClick={() => setSelectedMissionId(item.id)}
            >
              <span className="mission-pill-num tabular-nums">{idx + 1}</span>
              <span className="mission-pill-text">
                <strong className="mission-pill-title">{item.title}</strong>
                <span className="mission-pill-diff">{item.difficulty}</span>
              </span>
              {isDone && (
                <span className="mission-pill-check" aria-label="Splněno">
                  <CheckIcon size={13} />
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Mission Brief Card */}
      <section className="mission-brief-card" aria-labelledby="mission-brief-title">
        <div className="mission-brief-head">
          <div>
            <div className="mission-server-meta">
              <span className="mission-server-badge tabular-nums">
                {mission.serverName} · {mission.serverIp}
              </span>
              <span className="mission-diff-badge">{mission.difficulty}</span>
              {completedSet.has(mission.id) && (
                <span className="port-solved-badge">
                  <CheckIcon size={12} />
                  <span>Mise splněna</span>
                </span>
              )}
            </div>
            <h2 id="mission-brief-title" className="mission-brief-title">
              {mission.title}
            </h2>
          </div>

          <button
            type="button"
            className="btn-compact"
            aria-expanded={showHint}
            onClick={() => setShowHint((prev) => !prev)}
          >
            <span>{showHint ? 'Skrýt nápovědu' : 'Zobrazit nápovědu'}</span>
          </button>
        </div>

        <p className="mission-brief-text">{mission.brief}</p>

        <ul className="mission-req-list">
          {mission.requirements.map((req) => (
            <li key={req}>{req}</li>
          ))}
        </ul>

        {showHint && (
          <div className="mission-hint-box" role="note">
            <strong>Nápověda učitele:</strong> {mission.hint}
          </div>
        )}
      </section>

      {/* Interactive Firewall Doors Grid */}
      <section aria-label="Nastavení pravidel firewallu pro jednotlivé dveře">
        <div className="mission-doors-header">
          <h3 className="sim-section-heading">Nastavte pravidla firewallu na dveřích serveru</h3>
          <div className="mission-action-bar">
            <button type="button" className="btn-compact" onClick={handleResetMission}>
              <ResetIcon size={14} />
              <span>Vrátit děravý stav</span>
            </button>
            <button
              type="button"
              className="btn-primary mission-run-btn"
              onClick={handleRunAudit}
            >
              <PlayIcon size={14} />
              <span>Spustit test provozu &amp; útoku</span>
            </button>
          </div>
        </div>

        <div className="mission-doors-grid">
          {mission.slots.map((slot) => {
            const portDef = portMap.get(slot.portId)
            if (!portDef) return null
            const policy = activePolicies[slot.portId] ?? slot.initialPolicy
            const accentCss = resolvePortAccentCss(portDef)
            const accentHex = resolvePortAccentHex(portDef)

            return (
              <article
                key={slot.portId}
                className={`mission-door-card mission-door-card--${policy}`}
                data-mission-port={slot.portId}
              >
                <div className="mission-door-top">
                  <div className="mission-door-id">
                    <span className="mission-door-number tabular-nums" style={{ color: accentCss }}>
                      :{portDef.port}
                    </span>
                    <div>
                      <h4 className="mission-door-name">{portDef.name}</h4>
                      <span className="mission-door-proto">
                        {portDef.transport} · {portDef.securityLabel}
                      </span>
                    </div>
                  </div>

                  <DoorIllustration
                    port={portDef.port}
                    visualKind={portDef.visualKind}
                    accentHex={accentHex}
                    state={mapPolicyToDoorState(policy)}
                    compact
                  />
                </div>

                <p className="mission-door-role">{slot.role}</p>

                <div
                  className="policy-switch"
                  role="radiogroup"
                  aria-label={`Pravidlo firewallu pro port ${portDef.port} ${portDef.name}`}
                >
                  {POLICY_OPTIONS.map((opt) => {
                    const active = policy === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        title={opt.hint}
                        className={`policy-btn policy-btn--${opt.value}${active ? ' is-active' : ''}`}
                        onClick={() => handleSetPolicy(slot.portId, opt.value)}
                      >
                        {opt.shortLabel}
                      </button>
                    )
                  })}
                </div>

                <div className="mission-door-foot">
                  <span className="mission-policy-caption">
                    {POLICY_OPTIONS.find((o) => o.value === policy)?.hint}
                  </span>
                  <button
                    type="button"
                    className="btn-text-reset"
                    onClick={() => onOpenPortLab(portDef.id)}
                  >
                    Detail portu
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* Audit & Attack Simulation Report */}
      <section className="mission-report-card" aria-live="polite" aria-label="Výsledek testu a útoku">
        {!activeReport ? (
          <div className="mission-report-empty">
            <ShieldIcon size={20} />
            <div>
              <strong>Server čeká na otestování</strong>
              <p>
                Přepněte pravidla na dveřích (WAN / Jen LAN / RST / DROP) a klikněte na{' '}
                <strong>Spustit test provozu &amp; útoku</strong>. Simulátor zkontroluje běžné
                uživatele i pohled útočníka z internetu.
              </p>
            </div>
          </div>
        ) : (
          <div className="mission-report-content">
            <div
              className={`mission-verdict-banner ${
                activeReport.passed ? 'is-pass' : 'is-fail'
              }`}
            >
              <div>
                <h3 className="mission-verdict-title">{activeReport.verdictTitle}</h3>
                <p className="mission-verdict-summary">{activeReport.verdictSummary}</p>
              </div>
              <div className="mission-score-pair">
                <div className="mission-score-tile">
                  <span className="mission-score-label">Dostupnost</span>
                  <strong className="mission-score-val tabular-nums">
                    {activeReport.availabilityScore} %
                  </strong>
                </div>
                <div className="mission-score-tile">
                  <span className="mission-score-label">Bezpečnost</span>
                  <strong className="mission-score-val tabular-nums">
                    {activeReport.securityScore} %
                  </strong>
                </div>
              </div>
            </div>

            <div className="mission-report-columns">
              <div className="mission-check-panel">
                <h4 className="mission-panel-heading">Provoz běžných uživatelů &amp; aplikací</h4>
                <ul className="mission-check-list">
                  {activeReport.userResults.map((res) => (
                    <li
                      key={res.id}
                      className={`mission-check-item ${res.passed ? 'is-pass' : 'is-fail'}`}
                    >
                      <span className="mission-check-icon" aria-hidden="true">
                        {res.passed ? <CheckIcon size={14} /> : <AlertIcon size={14} />}
                      </span>
                      <div>
                        <strong>{res.label}</strong>
                        <p>{res.message}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mission-check-panel">
                <h4 className="mission-panel-heading">Útok z internetu (nmap &amp; skenování)</h4>
                <pre className="terminal-output-box">
                  <code>{activeReport.nmapLines.join('\n')}</code>
                </pre>

                <ul className="mission-check-list">
                  {activeReport.securityResults.map((res) => (
                    <li
                      key={res.id}
                      className={`mission-check-item ${res.passed ? 'is-pass' : 'is-fail'}`}
                    >
                      <span className="mission-check-icon" aria-hidden="true">
                        {res.passed ? <CheckIcon size={14} /> : <AlertIcon size={14} />}
                      </span>
                      <div>
                        <strong>{res.label}</strong>
                        <p>{res.message}</p>
                        {res.attackerAction && (
                          <span className="mission-attacker-tag">
                            Útočník: {res.attackerAction}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
