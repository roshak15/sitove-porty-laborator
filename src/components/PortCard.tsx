import type { PortDefinition } from '../types/port'
import { DoorIllustration } from './DoorIllustration'
import { CheckIcon } from './Icons'
import { resolvePortAccentCss, resolvePortAccentHex, SECURITY_SHORT_LABELS } from './accent'

interface PortCardProps {
  port: PortDefinition
  isSolved: boolean
  onSelect: (portId: string, triggerElement: HTMLButtonElement) => void
}

export function PortCard({ port, isSolved, onSelect }: PortCardProps) {
  const accentCss = resolvePortAccentCss(port)
  const accentHex = resolvePortAccentHex(port)

  return (
    <button
      type="button"
      className="port-card"
      data-port-id={port.id}
      aria-label={`Port ${port.port} ${port.name} — ${port.categoryLabel}, ${port.securityLabel}${isSolved ? ', splněno' : ''}. Otevřít laboratoř.`}
      onClick={(e) => onSelect(port.id, e.currentTarget)}
    >
      <div className="port-card-top">
        <span className="port-card-number tabular-nums" style={{ color: accentCss }}>
          {port.port}
        </span>
        <div className="port-card-meta-right">
          <span className="port-card-category">{port.categoryLabel}</span>
          {isSolved && (
            <span className="port-solved-badge">
              <CheckIcon size={12} />
              <span>Splněno</span>
            </span>
          )}
        </div>
      </div>

      <div className="port-card-middle">
        <div className="port-card-identity">
          <h2 className="port-card-name">{port.name}</h2>
          <div className="port-card-pills">
            <span className="port-transport-pill">{port.transport}</span>
            <span className={`security-pill security-pill--${port.security}`}>
              {SECURITY_SHORT_LABELS[port.security]}
            </span>
          </div>
        </div>

        <DoorIllustration
          port={port.port}
          visualKind={port.visualKind}
          accentHex={accentHex}
          state="idle"
          compact
          className="port-card-door-svg"
        />
      </div>

      <p className="port-card-tagline">{port.tagline}</p>
    </button>
  )
}
