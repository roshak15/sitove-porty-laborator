import { useEffect, useState } from 'react'
import type { PortDefinition } from '../types/port'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  LockIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  UnlockIcon,
} from './Icons'

interface HandshakeStepperProps {
  port: PortDefinition
}

export function HandshakeStepper({ port }: HandshakeStepperProps) {
  const steps = port.handshake
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    setActiveIndex(0)
    setIsPlaying(false)
  }, [port.id])

  useEffect(() => {
    if (!isPlaying || steps.length <= 1) return

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 2600)

    return () => {
      window.clearInterval(timer)
    }
  }, [isPlaying, steps.length])

  if (steps.length === 0) {
    return (
      <div className="empty-panel">
        <p>Pro tento port nejsou definovány kroky komunikace.</p>
      </div>
    )
  }

  const safeIndex = Math.min(activeIndex, steps.length - 1)
  const activeStep = steps[safeIndex]

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false)
      return
    }
    if (safeIndex >= steps.length - 1) {
      setActiveIndex(0)
    }
    setIsPlaying(true)
  }

  const handleReset = () => {
    setIsPlaying(false)
    setActiveIndex(0)
  }

  const handlePrev = () => {
    setIsPlaying(false)
    setActiveIndex((prev) => Math.max(0, prev - 1))
  }

  const handleNext = () => {
    setIsPlaying(false)
    setActiveIndex((prev) => Math.min(steps.length - 1, prev + 1))
  }

  return (
    <div className="handshake-layout">
      <div className="handshake-toolbar">
        <div>
          <h3 className="sim-section-heading">Úvodní domluva a průběh spojení</h3>
          <span className="handshake-step-counter tabular-nums">
            Krok {safeIndex + 1} z {steps.length}
          </span>
        </div>

        <div className="handshake-controls">
          <button
            type="button"
            className="btn-compact"
            onClick={handlePrev}
            disabled={safeIndex === 0}
          >
            <ArrowLeftIcon size={14} />
            <span>Předchozí</span>
          </button>

          <button
            type="button"
            className="btn-compact btn-compact--accent"
            onClick={handleTogglePlay}
            disabled={steps.length <= 1}
          >
            {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            <span>{isPlaying ? 'Pozastavit' : 'Přehrát'}</span>
          </button>

          <button
            type="button"
            className="btn-compact"
            onClick={handleNext}
            disabled={safeIndex >= steps.length - 1}
          >
            <span>Další</span>
            <ArrowRightIcon size={14} />
          </button>

          <button type="button" className="btn-compact" onClick={handleReset}>
            <ResetIcon size={14} />
            <span>Od začátku</span>
          </button>
        </div>
      </div>

      {/* Interactive Sequence Diagram */}
      <div className="sequence-diagram" aria-label="Sekvenční diagram komunikace klient a server">
        <div className="sequence-endpoints">
          <span className="sequence-endpoint">Klient (odesílatel)</span>
          <span className="sequence-endpoint sequence-endpoint--server tabular-nums">
            Server :{port.port} ({port.name})
          </span>
        </div>

        <ol className="sequence-list">
          {steps.map((step, index) => {
            const isActive = index === safeIndex
            const isDone = index < safeIndex
            const isRight = step.direction === 'client-to-server'

            return (
              <li key={step.id} className="sequence-item">
                <button
                  type="button"
                  className={`sequence-step-btn${isActive ? ' is-active' : ''}${isDone ? ' is-passed' : ''}`}
                  aria-current={isActive ? 'step' : undefined}
                  onClick={() => {
                    setIsPlaying(false)
                    setActiveIndex(index)
                  }}
                >
                  <div className="sequence-step-meta">
                    <span className="sequence-step-num tabular-nums">{index + 1}</span>
                    <span className="sequence-protocol-tag">{step.protocolTag}</span>
                    <strong className="sequence-step-label">{step.label}</strong>
                    <span
                      className={`sequence-enc-pill ${step.encrypted ? 'is-encrypted' : 'is-plaintext'}`}
                    >
                      {step.encrypted ? <LockIcon size={12} /> : <UnlockIcon size={12} />}
                      <span>{step.encrypted ? 'Šifrované' : 'Nešifrované'}</span>
                    </span>
                  </div>

                  <div className="sequence-arrow-track" aria-hidden="true">
                    <span className="sequence-node-dot" />
                    <span className={`sequence-arrow-line ${isRight ? 'to-right' : 'to-left'}`}>
                      <span className="sequence-arrow-summary">{step.summary}</span>
                      <span className="sequence-arrow-head">
                        {isRight ? <ArrowRightIcon size={15} /> : <ArrowLeftIcon size={15} />}
                      </span>
                    </span>
                    <span className="sequence-node-dot" />
                  </div>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {/* Active Step Explanation */}
      <div className="step-detail-card" role="region" aria-live="polite" aria-label="Detail vybraného kroku">
        <div className="step-detail-header">
          <span className="sequence-protocol-tag">{activeStep.protocolTag}</span>
          <strong className="step-detail-title">{activeStep.label}</strong>
          <span className="step-detail-dir">
            {activeStep.direction === 'client-to-server'
              ? `Klient → Server :${port.port}`
              : `Server :${port.port} → Klient`}
          </span>
        </div>
        <p className="step-detail-summary">{activeStep.summary}</p>
        <p className="step-detail-body">{activeStep.detail}</p>
      </div>
    </div>
  )
}
