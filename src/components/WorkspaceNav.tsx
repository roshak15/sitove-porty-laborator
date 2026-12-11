import type { WorkspaceMode } from '../types/lab'
import { CompareIcon, PlayIcon, ShieldIcon } from './Icons'

interface WorkspaceNavProps {
  activeMode: WorkspaceMode
  solvedPortsCount: number
  totalPortsCount: number
  completedMissionsCount: number
  totalMissionsCount: number
  solvedCasesCount: number
  totalCasesCount: number
  onChangeMode: (mode: WorkspaceMode) => void
}

export function WorkspaceNav({
  activeMode,
  solvedPortsCount,
  totalPortsCount,
  completedMissionsCount,
  totalMissionsCount,
  solvedCasesCount,
  totalCasesCount,
  onChangeMode,
}: WorkspaceNavProps) {
  return (
    <nav className="workspace-nav" aria-label="Režimy laboratoře">
      <div className="workspace-tablist" role="tablist" aria-label="Přepínač režimu výuky">
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'ports'}
          className={`workspace-tab-btn${activeMode === 'ports' ? ' is-active' : ''}`}
          onClick={() => onChangeMode('ports')}
        >
          <span className="workspace-tab-main">
            <CompareIcon size={15} />
            <span>Dveře &amp; Porty</span>
          </span>
          <span className="workspace-tab-count tabular-nums">
            {solvedPortsCount}/{totalPortsCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'missions'}
          className={`workspace-tab-btn${activeMode === 'missions' ? ' is-active' : ''}`}
          onClick={() => onChangeMode('missions')}
        >
          <span className="workspace-tab-main">
            <ShieldIcon size={15} />
            <span>Mise: Zabezpeč server</span>
          </span>
          <span className="workspace-tab-count tabular-nums">
            {completedMissionsCount}/{totalMissionsCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'chain'}
          className={`workspace-tab-btn${activeMode === 'chain' ? ' is-active' : ''}`}
          onClick={() => onChangeMode('chain')}
        >
          <span className="workspace-tab-main">
            <PlayIcon size={14} />
            <span>Cesta webu &amp; Detektiv</span>
          </span>
          <span className="workspace-tab-count tabular-nums">
            {solvedCasesCount}/{totalCasesCount}
          </span>
        </button>
      </div>
    </nav>
  )
}
