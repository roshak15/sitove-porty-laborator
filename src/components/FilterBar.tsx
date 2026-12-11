import { useState } from 'react'
import { CATEGORY_LABELS } from '../data/ports'
import type { PortCategory, SecurityLevel } from '../types/port'
import { CloseIcon, FilterIcon, SearchIcon } from './Icons'
import { SECURITY_SHORT_LABELS } from './accent'

export type TransportFilter = 'all' | 'TCP' | 'UDP'

interface FilterBarProps {
  searchQuery: string
  selectedCategory: 'all' | PortCategory
  selectedTransport: TransportFilter
  selectedSecurity: 'all' | SecurityLevel
  availableCategories: PortCategory[]
  matchingCount: number
  onSearchChange: (value: string) => void
  onCategoryChange: (cat: 'all' | PortCategory) => void
  onTransportChange: (transport: TransportFilter) => void
  onSecurityChange: (security: 'all' | SecurityLevel) => void
  onClearAll: () => void
}

const SECURITY_OPTIONS: Array<{ value: 'all' | SecurityLevel; label: string }> = [
  { value: 'all', label: 'Vše' },
  { value: 'encrypted', label: SECURITY_SHORT_LABELS.encrypted },
  { value: 'plaintext', label: SECURITY_SHORT_LABELS.plaintext },
  { value: 'starttls', label: SECURITY_SHORT_LABELS.starttls },
  { value: 'internal', label: SECURITY_SHORT_LABELS.internal },
]

const TRANSPORT_OPTIONS: Array<{ value: TransportFilter; label: string }> = [
  { value: 'all', label: 'Vše' },
  { value: 'TCP', label: 'TCP' },
  { value: 'UDP', label: 'UDP' },
]

export function FilterBar({
  searchQuery,
  selectedCategory,
  selectedTransport,
  selectedSecurity,
  availableCategories,
  matchingCount,
  onSearchChange,
  onCategoryChange,
  onTransportChange,
  onSecurityChange,
  onClearAll,
}: FilterBarProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false)

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedTransport !== 'all' ? 1 : 0) +
    (selectedSecurity !== 'all' ? 1 : 0)

  const hasAnyFilter = activeFilterCount > 0 || searchQuery.trim().length > 0

  return (
    <section className="filter-bar" aria-label="Vyhledávání a filtry portů">
      <div className="filter-top-row">
        <div className="search-input-wrap">
          <SearchIcon size={16} className="search-input-icon" />
          <input
            id="port-search-input"
            type="search"
            className="search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Port nebo služba…"
            aria-label="Hledat port, název nebo účel služby"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Vymazat vyhledávání"
              onClick={() => onSearchChange('')}
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={`filter-mobile-toggle${mobileExpanded ? ' is-open' : ''}`}
          aria-expanded={mobileExpanded}
          aria-controls="secondary-filter-rows"
          onClick={() => setMobileExpanded((prev) => !prev)}
        >
          <FilterIcon size={15} />
          <span>Filtry</span>
          {activeFilterCount > 0 && (
            <span className="filter-count-badge tabular-nums">{activeFilterCount}</span>
          )}
        </button>

        <div className="filter-status-desktop">
          <span className="matching-counter tabular-nums">
            {formatDoorsCount(matchingCount)}
          </span>
          {hasAnyFilter && (
            <button type="button" className="btn-text-reset" onClick={onClearAll}>
              Vymazat filtry
            </button>
          )}
        </div>
      </div>

      <div
        id="secondary-filter-rows"
        className={`filter-secondary-rows${mobileExpanded ? ' is-mobile-open' : ''}`}
      >
        <div className="filter-group" role="group" aria-label="Filtr podle kategorie">
          <span className="filter-group-label">Kategorie</span>
          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill${selectedCategory === 'all' ? ' is-active' : ''}`}
              aria-pressed={selectedCategory === 'all'}
              onClick={() => onCategoryChange('all')}
            >
              Vše
            </button>
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill${selectedCategory === cat ? ' is-active' : ''}`}
                aria-pressed={selectedCategory === cat}
                onClick={() => onCategoryChange(cat)}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-subgroups-row">
          <div className="filter-group" role="group" aria-label="Filtr podle transportního protokolu">
            <span className="filter-group-label">Protokol</span>
            <div className="filter-pills">
              {TRANSPORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`filter-pill${selectedTransport === opt.value ? ' is-active' : ''}`}
                  aria-pressed={selectedTransport === opt.value}
                  onClick={() => onTransportChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group" role="group" aria-label="Filtr podle zabezpečení">
            <span className="filter-group-label">Zabezpečení</span>
            <div className="filter-pills">
              {SECURITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`filter-pill${selectedSecurity === opt.value ? ' is-active' : ''}`}
                  aria-pressed={selectedSecurity === opt.value}
                  onClick={() => onSecurityChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="filter-status-mobile">
        <span className="matching-counter tabular-nums">
          {formatDoorsCount(matchingCount)}
        </span>
        {hasAnyFilter && (
          <button type="button" className="btn-text-reset" onClick={onClearAll}>
            Vymazat filtry
          </button>
        )}
      </div>
    </section>
  )
}

function formatDoorsCount(count: number): string {
  if (count >= 1 && count <= 4) {
    return `Zobrazeny ${count} dveře`
  }
  return `Zobrazeno ${count} dveří`
}
