import type { WorkspaceMode } from '../types/lab'
import { CheckIcon, CompareIcon } from './Icons'

export type ScopeMode = 'core15' | 'all'

interface HeaderBarProps {
  activeMode: WorkspaceMode
  scope: ScopeMode
  coreCount: number
  totalCount: number
  solvedCount: number
  onScopeChange: (scope: ScopeMode) => void
  onOpenComparison: () => void
}

export function HeaderBar({
  activeMode,
  scope,
  coreCount,
  totalCount,
  solvedCount,
  onScopeChange,
  onOpenComparison,
}: HeaderBarProps) {
  const displayedTotal =
    activeMode === 'ports' ? (scope === 'core15' ? coreCount : totalCount) : totalCount

  return (
    <header className="app-header">
      <div className="app-header-title-group">
        <h1 className="app-title">
          <span className="app-title-count tabular-nums">{displayedTotal}</span>{' '}
          <span>síťových portů</span>
        </h1>
        <p className="app-subtitle">
          jeden server = jedna{'\u00A0'}budova{'\u00A0'}· každý port jsou{'\u00A0'}dveře
        </p>
      </div>

      <div className="app-header-actions">
        {activeMode === 'ports' && (
          <div className="scope-toggle" role="group" aria-label="Rozsah zobrazených portů">
            <button
              type="button"
              className={`scope-btn${scope === 'core15' ? ' is-active' : ''}`}
              aria-pressed={scope === 'core15'}
              onClick={() => onScopeChange('core15')}
            >
              Základních {coreCount}
            </button>
            <button
              type="button"
              className={`scope-btn${scope === 'all' ? ' is-active' : ''}`}
              aria-pressed={scope === 'all'}
              onClick={() => onScopeChange('all')}
            >
              Všech {totalCount}
            </button>
          </div>
        )}

        <div
          className="progress-badge tabular-nums"
          aria-label={`Procvičeno ${solvedCount} z ${totalCount} portů`}
        >
          <CheckIcon size={14} />
          <span>
            {solvedCount} / {totalCount} procvičeno
          </span>
        </div>

        <button
          type="button"
          className="btn-secondary compare-trigger-btn"
          onClick={onOpenComparison}
        >
          <CompareIcon size={16} />
          <span>Porovnat dvojice</span>
        </button>
      </div>
    </header>
  )
}
