import { useEffect, useId, useState } from 'react'
import type { PortDefinition } from '../types/port'
import { AlertIcon, ArrowLeftIcon, ArrowRightIcon, EyeIcon, LockIcon, ShieldIcon, UnlockIcon } from './Icons'

interface SnifferPanelProps {
  port: PortDefinition
}

export function SnifferPanel({ port }: SnifferPanelProps) {
  const [snifferEnabled, setSnifferEnabled] = useState(false)
  const switchId = useId()

  useEffect(() => {
    setSnifferEnabled(false)
  }, [port.id])

  const hasSensitiveLeak = port.sniffer.frames.some((frame) => frame.sensitive)

  return (
    <div className="sniffer-layout">
      <div className="sniffer-control-bar">
        <div className="sniffer-intro-wrap">
          <h3 className="sim-section-heading">Pasivní odposlech na sdílené síti</h3>
          <p className="sniffer-intro">{port.sniffer.intro}</p>
        </div>

        <button
          id={switchId}
          type="button"
          role="switch"
          aria-checked={snifferEnabled}
          className={`sniffer-toggle-btn${snifferEnabled ? ' is-active' : ''}`}
          onClick={() => setSnifferEnabled((prev) => !prev)}
        >
          <EyeIcon size={16} />
          <span>Odposlech sítě (stejná Wi-Fi / LAN)</span>
          <span className="switch-track" aria-hidden="true">
            <span className="switch-thumb" />
          </span>
        </button>
      </div>

      {/* Visible Network Metadata Chips */}
      <div className="metadata-strip">
        <span className="metadata-strip-label">Viditelná metadata hlaviček (vždy na síti):</span>
        <div className="metadata-chips">
          {port.sniffer.visibleMetadata.map((item) => (
            <span key={item} className="metadata-chip">
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Side-by-side Frame Comparison */}
      {!snifferEnabled ? (
        <div className="sniffer-idle-box">
          <div className="sniffer-idle-text">
            <strong>Odposlech je momentálně vypnutý.</strong>
            <p>
              Vidíte data, která odesílá a přijímá aplikace. Zapněte odposlech výše a podívejte se, co
              dokáže zachytit útočník na stejné Wi-Fi nebo kabelovém switchi.
            </p>
          </div>
          <button
            type="button"
            className="btn-compact btn-compact--accent"
            onClick={() => setSnifferEnabled(true)}
          >
            <EyeIcon size={15} />
            <span>Spustit zachycení paketů</span>
          </button>
        </div>
      ) : (
        <div className="sniffer-status-summary" role="status">
          {hasSensitiveLeak ? (
            <div className="sniffer-alert sniffer-alert--danger">
              <AlertIcon size={17} />
              <span>
                <strong>Pozor — únik citlivých dat!</strong> Na lince jsou zachyceny nešifrované údaje
                v čitelné podobě (<em>plain text</em>).
              </span>
            </div>
          ) : (
            <div className="sniffer-alert sniffer-alert--safe">
              <LockIcon size={16} />
              <span>
                <strong>Obsah je chráněn.</strong> Útočník na síti vidí metadata spojení, nikoli
                tajné údaje nebo uživatelská data.
              </span>
            </div>
          )}
        </div>
      )}

      <div className="frames-list">
        {port.sniffer.frames.map((frame, index) => {
          const isClientToServer = frame.direction === 'client-to-server'
          return (
            <article
              key={`${port.id}-frame-${index}`}
              className={`frame-row${snifferEnabled && frame.sensitive ? ' is-leaking' : ''}`}
            >
              <div className="frame-row-header">
                <span className="frame-direction">
                  {isClientToServer ? (
                    <>
                      <span>Klient</span>
                      <ArrowRightIcon size={14} />
                      <span>Server :{port.port}</span>
                    </>
                  ) : (
                    <>
                      <span>Server :{port.port}</span>
                      <ArrowLeftIcon size={14} />
                      <span>Klient</span>
                    </>
                  )}
                </span>

                {snifferEnabled && (
                  <span
                    className={`frame-badge ${frame.sensitive ? 'frame-badge--leak' : 'frame-badge--safe'}`}
                  >
                    {frame.sensitive ? <UnlockIcon size={13} /> : <LockIcon size={13} />}
                    <span>
                      {frame.sensitive ? 'Únik citlivých dat (plain text)' : 'Bez úniku tajných dat'}
                    </span>
                  </span>
                )}
              </div>

              <div className="frame-columns">
                <div className="frame-col">
                  <span className="frame-col-label">Co posílá aplikace</span>
                  <pre className="frame-code">
                    <code>{frame.appView}</code>
                  </pre>
                </div>

                <div className="frame-col">
                  <span className="frame-col-label">Co zachytí útočník na síti</span>
                  {snifferEnabled ? (
                    <pre className={`frame-code${frame.sensitive ? ' frame-code--leak' : ''}`}>
                      <code>{frame.wireView}</code>
                    </pre>
                  ) : (
                    <div className="frame-code-masked">
                      <span>Zapněte odposlech pro náhled síťového rámce</span>
                    </div>
                  )}
                </div>
              </div>

              <p className="frame-note">{frame.note}</p>
            </article>
          )
        })}
      </div>

      <div className="defense-box">
        <ShieldIcon size={18} className="defense-box-icon" />
        <div>
          <strong className="defense-box-title">Jak komunikaci zabezpečit</strong>
          <p className="defense-box-text">{port.sniffer.defenseAdvice}</p>
        </div>
      </div>
    </div>
  )
}
