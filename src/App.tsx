import { useCallback, useMemo, useRef, useState } from 'react'
import { MISSIONS } from './data/missions'
import { CATEGORY_LABELS, PORTS } from './data/ports'
import { DETECTIVE_CASES } from './data/requestChain'
import type { WorkspaceMode } from './types/lab'
import type { PortCategory, SecurityLevel } from './types/port'
import {
  loadCompletedMissions,
  loadSolvedCases,
  loadSolvedPorts,
  resetAllLabProgress,
  saveCompletedMission,
  saveSolvedCase,
  saveSolvedPort,
} from './utils/storage'
import { ComparisonModal } from './components/ComparisonModal'
import { FilterBar, type TransportFilter } from './components/FilterBar'
import { HeaderBar, type ScopeMode } from './components/HeaderBar'
import { MissionSandbox } from './components/MissionSandbox'
import { PortCard } from './components/PortCard'
import { PortLabModal } from './components/PortLabModal'
import { RequestChainLab } from './components/RequestChainLab'
import { WorkspaceNav } from './components/WorkspaceNav'

export function App() {
  const validIds = useMemo(() => new Set(PORTS.map((p) => p.id)), [])
  const validMissionIds = useMemo(() => new Set(MISSIONS.map((m) => m.id)), [])
  const validCaseIds = useMemo(() => new Set(DETECTIVE_CASES.map((c) => c.id)), [])

  const [activeMode, setActiveMode] = useState<WorkspaceMode>('ports')
  const [solvedIds, setSolvedIds] = useState<string[]>(() => loadSolvedPorts(validIds))
  const [completedMissionIds, setCompletedMissionIds] = useState<string[]>(() =>
    loadCompletedMissions(validMissionIds),
  )
  const [solvedCaseIds, setSolvedCaseIds] = useState<string[]>(() =>
    loadSolvedCases(validCaseIds),
  )

  const [scope, setScope] = useState<ScopeMode>('core15')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<'all' | PortCategory>('all')
  const [selectedTransport, setSelectedTransport] = useState<TransportFilter>('all')
  const [selectedSecurity, setSelectedSecurity] = useState<'all' | SecurityLevel>('all')

  const [selectedPortId, setSelectedPortId] = useState<string | null>(null)
  const [comparisonOpen, setComparisonOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const lastTriggerRef = useRef<HTMLElement | null>(null)

  const solvedSet = useMemo(() => new Set(solvedIds), [solvedIds])

  const coreCount = useMemo(() => PORTS.filter((p) => p.inCore15).length, [])
  const totalCount = PORTS.length

  const scopedPorts = useMemo(
    () => (scope === 'core15' ? PORTS.filter((p) => p.inCore15) : PORTS),
    [scope],
  )

  const availableCategories = useMemo(() => {
    const present = new Set<PortCategory>()
    for (const p of scopedPorts) {
      present.add(p.category)
    }
    return (Object.keys(CATEGORY_LABELS) as PortCategory[]).filter((cat) => present.has(cat))
  }, [scopedPorts])

  const effectiveCategory =
    selectedCategory !== 'all' && !availableCategories.includes(selectedCategory)
      ? 'all'
      : selectedCategory

  const filteredPorts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return scopedPorts.filter((port) => {
      if (effectiveCategory !== 'all' && port.category !== effectiveCategory) return false

      if (selectedTransport !== 'all') {
        if (selectedTransport === 'TCP' && port.transport === 'UDP') return false
        if (selectedTransport === 'UDP' && port.transport === 'TCP') return false
      }

      if (selectedSecurity !== 'all' && port.security !== selectedSecurity) return false

      if (q.length > 0) {
        const haystack = [
          String(port.port),
          port.name,
          port.fullName,
          port.categoryLabel,
          port.tagline,
          port.realWorldExample,
          port.transport,
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }

      return true
    })
  }, [scopedPorts, effectiveCategory, selectedTransport, selectedSecurity, searchQuery])

  const selectedPort = useMemo(
    () => PORTS.find((p) => p.id === selectedPortId) ?? null,
    [selectedPortId],
  )

  const nextUnsolvedPort = useMemo(() => {
    const pool = scopedPorts.filter((p) => p.id !== selectedPortId && !solvedSet.has(p.id))
    if (pool.length > 0) return pool[0]
    return PORTS.find((p) => p.id !== selectedPortId && !solvedSet.has(p.id)) ?? null
  }, [scopedPorts, selectedPortId, solvedSet])

  const handleOpenPort = useCallback((portId: string, triggerElement?: HTMLButtonElement) => {
    if (triggerElement) {
      lastTriggerRef.current = triggerElement
    }
    setComparisonOpen(false)
    setSelectedPortId(portId)
  }, [])

  const handleClosePortModal = useCallback(() => {
    setSelectedPortId(null)
    const trigger = lastTriggerRef.current
    if (trigger) {
      window.requestAnimationFrame(() => trigger.focus())
    }
  }, [])

  const handleCloseComparison = useCallback(() => {
    setComparisonOpen(false)
  }, [])

  const handleMarkSolved = useCallback(
    (portId: string) => {
      setSolvedIds(saveSolvedPort(portId, validIds))
    },
    [validIds],
  )

  const handleCompleteMission = useCallback(
    (missionId: string) => {
      setCompletedMissionIds(saveCompletedMission(missionId, validMissionIds))
    },
    [validMissionIds],
  )

  const handleSolveCase = useCallback(
    (caseId: string) => {
      setSolvedCaseIds(saveSolvedCase(caseId, validCaseIds))
    },
    [validCaseIds],
  )

  const handleClearFilters = useCallback(() => {
    setSearchQuery('')
    setSelectedCategory('all')
    setSelectedTransport('all')
    setSelectedSecurity('all')
  }, [])

  const handleResetProgress = useCallback(() => {
    resetAllLabProgress()
    setSolvedIds([])
    setCompletedMissionIds([])
    setSolvedCaseIds([])
    setConfirmReset(false)
  }, [])

  const handleSelectNextUnsolved = useCallback(() => {
    if (!nextUnsolvedPort) return
    if (!nextUnsolvedPort.inCore15 && scope === 'core15') {
      setScope('all')
    }
    setSelectedPortId(nextUnsolvedPort.id)
  }, [nextUnsolvedPort, scope])

  const hasAnyProgress =
    solvedIds.length > 0 || completedMissionIds.length > 0 || solvedCaseIds.length > 0

  return (
    <div className="app-shell">
      <HeaderBar
        activeMode={activeMode}
        scope={scope}
        coreCount={coreCount}
        totalCount={totalCount}
        solvedCount={solvedIds.length}
        onScopeChange={setScope}
        onOpenComparison={() => setComparisonOpen(true)}
      />

      <WorkspaceNav
        activeMode={activeMode}
        solvedPortsCount={solvedIds.length}
        totalPortsCount={totalCount}
        completedMissionsCount={completedMissionIds.length}
        totalMissionsCount={MISSIONS.length}
        solvedCasesCount={solvedCaseIds.length}
        totalCasesCount={DETECTIVE_CASES.length}
        onChangeMode={setActiveMode}
      />

      <main className="app-main">
        {activeMode === 'ports' && (
          <>
            <FilterBar
              searchQuery={searchQuery}
              selectedCategory={effectiveCategory}
              selectedTransport={selectedTransport}
              selectedSecurity={selectedSecurity}
              availableCategories={availableCategories}
              matchingCount={filteredPorts.length}
              onSearchChange={setSearchQuery}
              onCategoryChange={setSelectedCategory}
              onTransportChange={setSelectedTransport}
              onSecurityChange={setSelectedSecurity}
              onClearAll={handleClearFilters}
            />

            {filteredPorts.length === 0 ? (
              <section className="empty-state" aria-label="Žádné odpovídající porty">
                <h2>Žádné dveře neodpovídají zadaným filtrům</h2>
                <p>
                  Zkuste upravit hledaný výraz nebo vymazat filtry pro zobrazení všech dostupných
                  portů.
                </p>
                <button type="button" className="btn-primary" onClick={handleClearFilters}>
                  Vymazat filtry
                </button>
              </section>
            ) : (
              <section className="doors-grid" aria-label="Přehled síťových portů jako dveří budovy">
                {filteredPorts.map((port) => (
                  <PortCard
                    key={port.id}
                    port={port}
                    isSolved={solvedSet.has(port.id)}
                    onSelect={handleOpenPort}
                  />
                ))}
              </section>
            )}
          </>
        )}

        {activeMode === 'missions' && (
          <MissionSandbox
            ports={PORTS}
            completedMissionIds={completedMissionIds}
            onCompleteMission={handleCompleteMission}
            onOpenPortLab={(portId) => handleOpenPort(portId)}
          />
        )}

        {activeMode === 'chain' && (
          <RequestChainLab
            ports={PORTS}
            solvedCaseIds={solvedCaseIds}
            onSolveCase={handleSolveCase}
            onOpenPortLab={(portId) => handleOpenPort(portId)}
          />
        )}
      </main>

      <footer className="app-footer">
        <p className="footer-motto">
          <strong className="footer-term footer-term--ip">IP</strong> = adresa ulice ·{' '}
          <strong className="footer-term footer-term--port">port</strong> = konkrétní dveře
        </p>

        <div className="footer-actions">
          {!confirmReset ? (
            <button
              type="button"
              className="btn-text-reset"
              disabled={!hasAnyProgress}
              onClick={() => setConfirmReset(true)}
            >
              Vynulovat pokrok
            </button>
          ) : (
            <div className="reset-confirm-group">
              <span className="reset-confirm-label">Opravdu smazat postup?</span>
              <button
                type="button"
                className="btn-compact btn-compact--danger"
                onClick={handleResetProgress}
              >
                Ano, vynulovat
              </button>
              <button
                type="button"
                className="btn-compact"
                onClick={() => setConfirmReset(false)}
              >
                Zrušit
              </button>
            </div>
          )}
        </div>
      </footer>

      <PortLabModal
        port={selectedPort}
        isSolved={selectedPort ? solvedSet.has(selectedPort.id) : false}
        hasNextUnsolved={nextUnsolvedPort !== null}
        onClose={handleClosePortModal}
        onMarkSolved={handleMarkSolved}
        onSelectNextUnsolved={handleSelectNextUnsolved}
      />

      <ComparisonModal
        isOpen={comparisonOpen}
        onClose={handleCloseComparison}
        onOpenPortLab={(portId) => handleOpenPort(portId)}
      />
    </div>
  )
}

export default App
