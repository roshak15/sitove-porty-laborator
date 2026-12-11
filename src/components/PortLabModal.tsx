import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { PortDefinition } from '../types/port'
import { HandshakeStepper } from './HandshakeStepper'
import { AlertIcon, CheckIcon, CloseIcon } from './Icons'
import { MiniQuizPanel } from './MiniQuizPanel'
import { SnifferPanel } from './SnifferPanel'
import { ThroughputSimulator } from './ThroughputSimulator'
import { resolvePortAccentCss } from './accent'

export type LabTabId = 'throughput' | 'sniffer' | 'handshake' | 'quiz'

interface PortLabModalProps {
  port: PortDefinition | null
  isSolved: boolean
  hasNextUnsolved: boolean
  onClose: () => void
  onMarkSolved: (portId: string) => void
  onSelectNextUnsolved: () => void
}

const LAB_TABS: Array<{ id: LabTabId; label: string; shortLabel: string }> = [
  { id: 'throughput', label: 'Průchodnost & Firewall', shortLabel: 'Průchodnost' },
  { id: 'sniffer', label: 'Odposlech sítě', shortLabel: 'Odposlech' },
  { id: 'handshake', label: 'Krokování komunikace', shortLabel: 'Krokování' },
  { id: 'quiz', label: 'Ověřovací úkol', shortLabel: 'Úkol' },
]

export function PortLabModal({
  port,
  isSolved,
  hasNextUnsolved,
  onClose,
  onMarkSolved,
  onSelectNextUnsolved,
}: PortLabModalProps) {
  const [activeTab, setActiveTab] = useState<LabTabId>('throughput')
  const titleId = useId()
  const baseId = useId()
  const closeBtnRef = useRef<HTMLButtonElement | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const bodyRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!port) return
    setActiveTab('throughput')
    bodyRef.current?.scrollTo({ top: 0 })
  }, [port?.id])

  useEffect(() => {
    if (!port) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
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
  }, [port, onClose])

  if (!port) return null

  const accentCss = resolvePortAccentCss(port)

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = idx
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % LAB_TABS.length
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + LAB_TABS.length) % LAB_TABS.length
    } else if (e.key === 'Home') {
      nextIdx = 0
    } else if (e.key === 'End') {
      nextIdx = LAB_TABS.length - 1
    } else {
      return
    }
    e.preventDefault()
    setActiveTab(LAB_TABS[nextIdx].id)
    tabRefs.current[nextIdx]?.focus()
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="modal-dialog lab-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {/* Top Modal Header */}
        <header className="lab-modal-header">
          <div className="lab-modal-topbar">
            <div className="lab-port-badges">
              <span className="lab-port-number tabular-nums" style={{ color: accentCss }}>
                :{port.port}
              </span>
              <span className="port-transport-pill">{port.transport}</span>
              <span className={`security-pill security-pill--${port.security}`}>
                {port.securityLabel}
              </span>
              {isSolved && (
                <span className="port-solved-badge">
                  <CheckIcon size={13} />
                  <span>Splněno</span>
                </span>
              )}
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              className="btn-modal-close"
              onClick={onClose}
              aria-label="Zavřít laboratoř portu"
            >
              <CloseIcon size={18} />
              <span className="btn-modal-close-text">Zavřít</span>
            </button>
          </div>

          <div className="lab-title-block">
            <h2 id={titleId} className="lab-title">
              {port.name} <span className="lab-fullname">— {port.fullName}</span>
            </h2>
            <p className="lab-example">
              <strong>Reálné použití:</strong> {port.realWorldExample}
            </p>
          </div>

          {port.dangerCallout && (
            <div className="lab-danger-callout" role="note">
              <AlertIcon size={17} className="lab-danger-icon" />
              <span>{port.dangerCallout}</span>
            </div>
          )}

          {/* Tab List */}
          <div className="lab-tablist" role="tablist" aria-label="Moduly laboratoře portu">
            {LAB_TABS.map((tab, idx) => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el
                  }}
                  id={`${baseId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`lab-tab-btn${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  <span className="lab-tab-full">{tab.label}</span>
                  <span className="lab-tab-short">{tab.shortLabel}</span>
                </button>
              )
            })}
          </div>
        </header>

        {/* Scrollable Tab Content */}
        <div className="lab-modal-body" ref={bodyRef}>
          <div
            id={`${baseId}-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${activeTab}`}
            className="lab-tabpanel"
          >
            {activeTab === 'throughput' && <ThroughputSimulator port={port} />}
            {activeTab === 'sniffer' && <SnifferPanel port={port} />}
            {activeTab === 'handshake' && <HandshakeStepper port={port} />}
            {activeTab === 'quiz' && (
              <MiniQuizPanel
                port={port}
                isSolved={isSolved}
                hasNextUnsolved={hasNextUnsolved}
                onMarkSolved={onMarkSolved}
                onSelectNextUnsolved={onSelectNextUnsolved}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
