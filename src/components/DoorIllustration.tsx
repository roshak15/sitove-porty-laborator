import { useId } from 'react'
import type { DoorVisualKind, FirewallState } from '../types/port'

export type DoorState = 'idle' | FirewallState

interface DoorIllustrationProps {
  port: number
  visualKind: DoorVisualKind
  accentHex: string
  state?: DoorState
  compact?: boolean
  className?: string
}

export function DoorIllustration({
  port,
  visualKind,
  accentHex,
  state = 'idle',
  compact = false,
  className = '',
}: DoorIllustrationProps) {
  const rawId = useId()
  const safeId = rawId.replace(/:/g, '')
  const plateFontSize = port >= 10000 ? 7.5 : port >= 1000 ? 9 : 10.5

  const isOpen = state === 'open'
  const isClosed = state === 'closed'
  const isFiltered = state === 'filtered'

  const doorStroke = isClosed
    ? '#fb617a'
    : isFiltered
      ? '#fbbf24'
      : isOpen
        ? accentHex
        : 'rgba(148, 163, 184, 0.48)'

  const doorwayFill = isOpen
    ? accentHex
    : visualKind === 'screen' || visualKind === 'side-door' || visualKind === 'db-cylinder'
      ? accentHex
      : '#161c2a'

  return (
    <svg
      viewBox="0 0 128 92"
      width={compact ? 116 : 168}
      height={compact ? 83 : 120}
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={`door-sheen-${safeId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={`open-glow-${safeId}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
          <stop offset="100%" stopColor={accentHex} stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* Architectural threshold baseline */}
      <line
        x1="12"
        y1="82"
        x2="118"
        y2="82"
        stroke="rgba(148, 163, 184, 0.25)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Outer Door Frame */}
      <rect
        x="66"
        y="10"
        width="44"
        height="72"
        rx="2.5"
        fill="#0d121b"
        stroke={doorStroke}
        strokeWidth="1.6"
      />

      {/* Interior doorway / open light gap */}
      {isOpen ? (
        <>
          <rect
            x="68"
            y="12"
            width="40"
            height="69"
            rx="1.5"
            fill={`url(#open-glow-${safeId})`}
          />
          {/* Swung-in door leaf */}
          <polygon
            points="68,12 91,17 91,77 68,81"
            fill={`url(#door-sheen-${safeId})`}
            stroke="rgba(241, 245, 249, 0.3)"
            strokeWidth="1.2"
          />
          {/* Open doorway beam on floor */}
          <polygon
            points="91,81 108,81 114,88 84,88"
            fill={accentHex}
            fillOpacity="0.16"
          />
        </>
      ) : (
        <>
          {/* Closed / Ready door leaf */}
          <rect
            x="69"
            y="13"
            width="38"
            height="68"
            rx="1.5"
            fill={`url(#door-sheen-${safeId})`}
          />

          {/* Subtle architectural door recess or tint for visualKind */}
          {(visualKind === 'db-cylinder' || visualKind === 'screen' || visualKind === 'side-door') && (
            <rect
              x="73"
              y="32"
              width="30"
              height="43"
              rx="1.5"
              fill={doorwayFill}
              fillOpacity={visualKind === 'side-door' ? 0.36 : 0.28}
              stroke={accentHex}
              strokeOpacity="0.6"
              strokeWidth="1.1"
            />
          )}

          {/* Slight doorway crack for FTP ('box') matching IMG_3833.png */}
          {visualKind === 'box' && !isClosed && !isFiltered && (
            <rect x="69" y="13" width="4" height="68" fill={accentHex} fillOpacity="0.28" />
          )}

          {/* Door handle */}
          <circle
            cx="101.5"
            cy="49"
            r="2"
            fill={isClosed ? '#fb617a' : accentHex}
          />
        </>
      )}

      {/* Port Number Plate */}
      <rect
        x="75"
        y="17"
        width="26"
        height="13"
        rx="2"
        fill="#f1f5f9"
      />
      <text
        x="88"
        y="26.5"
        textAnchor="middle"
        fill="#0b0e14"
        fontFamily="var(--font-mono)"
        fontWeight="700"
        fontSize={plateFontSize}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {port}
      </text>

      {/* Distinct Threshold / Foreground Metaphor Visual */}
      {renderVisualMotif(visualKind, accentHex)}

      {/* Firewall Closed Deadbolt Overlay */}
      {isClosed && (
        <g>
          <rect
            x="64"
            y="43"
            width="48"
            height="12"
            rx="2.5"
            fill="#1f1219"
            stroke="#fb617a"
            strokeWidth="1.5"
          />
          <text
            x="88"
            y="52"
            textAnchor="middle"
            fill="#fda4af"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fontSize="8"
          >
            RST
          </text>
        </g>
      )}

      {/* Firewall Filtered Barrier Overlay */}
      {isFiltered && (
        <g>
          <line
            x1="58"
            y1="10"
            x2="58"
            y2="82"
            stroke="#fbbf24"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <path
            d="M58 29l11 4.2v7.2c0 6.8-4.7 11.4-11 13.4-6.3-2-11-6.6-11-13.4v-7.2L58 29z"
            fill="#1a1812"
            stroke="#fbbf24"
            strokeWidth="1.6"
          />
          <path
            d="M54 38.5l8 7M62 38.5l-8 7"
            stroke="#fde68a"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  )
}

function renderVisualMotif(kind: DoorVisualKind, accentHex: string) {
  switch (kind) {
    case 'box':
      return (
        <g>
          <rect
            x="38"
            y="59"
            width="24"
            height="21"
            rx="2"
            fill="#c0844d"
            stroke="#fbbf24"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <path d="M38 66h24M50 59v7" stroke="#78350f" strokeWidth="1.4" />
        </g>
      )

    case 'key':
      return (
        <g>
          <circle cx="38" cy="68" r="6.5" stroke={accentHex} strokeWidth="2.3" fill="#0d121b" />
          <circle cx="38" cy="68" r="2.2" fill={accentHex} />
          <path
            d="M44.5 68h19M57 68v5M62 68v4"
            stroke={accentHex}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </g>
      )

    case 'pw-leak':
      return (
        <g>
          <rect
            x="14"
            y="55"
            width="48"
            height="18"
            rx="4"
            fill="#f8fafc"
            stroke="#fb617a"
            strokeWidth="1.5"
          />
          <text
            x="38"
            y="67"
            textAnchor="middle"
            fill="#be123c"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fontSize="8.5"
          >
            pw:1234
          </text>
        </g>
      )

    case 'envelope':
      return (
        <g>
          <rect
            x="24"
            y="57"
            width="30"
            height="20"
            rx="2.5"
            fill="#f1f5f9"
            stroke={accentHex}
            strokeWidth="1.4"
          />
          <path
            d="M25 58.5L39 68.5L53 58.5"
            stroke="#f59e42"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M57 67h6M60 64l3 3-3 3"
            stroke={accentHex}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )

    case 'dns-query':
      return (
        <g>
          <rect
            x="11"
            y="55"
            width="52"
            height="18"
            rx="9"
            fill="#f1f5f9"
            stroke={accentHex}
            strokeWidth="1.4"
          />
          <text
            x="37"
            y="66.8"
            textAnchor="middle"
            fill="#0f172a"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fontSize="7.8"
          >
            shop.com?
          </text>
        </g>
      )

    case 'http-hi':
      return (
        <g>
          <rect
            x="21"
            y="54"
            width="36"
            height="20"
            rx="5"
            fill="#f1f5f9"
            stroke={accentHex}
            strokeWidth="1.5"
          />
          <text
            x="39"
            y="67"
            textAnchor="middle"
            fill="#0f172a"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fontSize="10"
          >
            hi!
          </text>
        </g>
      )

    case 'mailbox':
      return (
        <g>
          <rect
            x="22"
            y="60"
            width="32"
            height="19"
            rx="2.5"
            fill="#1e293b"
            stroke={accentHex}
            strokeWidth="1.5"
          />
          <path
            d="M22 65h10l3 3.5h6l3-3.5h10"
            stroke={accentHex}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )

    case 'padlock':
      return (
        <g>
          <path
            d="M36 59v-4.5a6.5 6.5 0 0 1 13 0V59"
            stroke={accentHex}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="32"
            y="59"
            width="21"
            height="18"
            rx="3"
            fill="#13231c"
            stroke={accentHex}
            strokeWidth="1.8"
          />
          <circle cx="42.5" cy="67" r="2.2" fill={accentHex} />
        </g>
      )

    case 'dev-gear':
      return (
        <g transform="translate(42, 65)">
          <circle cx="0" cy="0" r="10" fill="#161c2a" stroke={accentHex} strokeWidth="2" />
          <circle cx="0" cy="0" r="4" fill={accentHex} />
          <path
            d="M0 -13v3M0 10v3M-13 0h3M10 0h3M-9.2 -9.2l2.1 2.1M7.1 7.1l2.1 2.1M9.2 -9.2l-2.1 2.1M-7.1 7.1l-2.1 2.1"
            stroke={accentHex}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )

    case 'db-cylinder':
      return (
        <g>
          <ellipse cx="44" cy="54" rx="14" ry="4.5" fill="#1e1b4b" stroke={accentHex} strokeWidth="1.5" />
          <path
            d="M30 54v20c0 2.5 6.3 4.5 14 4.5s14-2 14-4.5V54"
            fill="#161c2a"
            stroke={accentHex}
            strokeWidth="1.5"
          />
          <path
            d="M30 61c0 2.5 6.3 4.5 14 4.5s14-2 14-4.5M30 68c0 2.5 6.3 4.5 14 4.5s14-2 14-4.5"
            stroke={accentHex}
            strokeOpacity="0.7"
            strokeWidth="1.3"
          />
        </g>
      )

    case 'screen':
      return (
        <g>
          <rect
            x="22"
            y="50"
            width="34"
            height="22"
            rx="2.5"
            fill="#0d121b"
            stroke={accentHex}
            strokeWidth="1.7"
          />
          <rect x="26" y="54" width="26" height="14" rx="1" fill={accentHex} fillOpacity="0.22" />
          <path d="M35 72v6M43 72v6M30 78h18" stroke={accentHex} strokeWidth="1.7" strokeLinecap="round" />
        </g>
      )

    case 'cache-bolt':
      return (
        <g>
          <polygon
            points="46,45 33,64 42,64 38,80 54,60 44,60"
            fill={accentHex}
            stroke="#f1f5f9"
            strokeOpacity="0.4"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      )

    case 'side-door':
      return (
        <g>
          <rect
            x="33"
            y="52"
            width="24"
            height="27"
            rx="2"
            fill="#161c2a"
            stroke={accentHex}
            strokeWidth="1.5"
          />
          <rect x="37" y="56" width="16" height="10" rx="1" fill={accentHex} fillOpacity="0.25" />
          <path d="M37 72h16" stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )

    case 'dhcp-ip':
      return (
        <g>
          <rect
            x="14"
            y="55"
            width="46"
            height="19"
            rx="4"
            fill="#161c2a"
            stroke={accentHex}
            strokeWidth="1.6"
          />
          <text
            x="37"
            y="67.5"
            textAnchor="middle"
            fill="#f1f5f9"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fontSize="8.5"
          >
            IP: ???
          </text>
        </g>
      )

    case 'clock':
      return (
        <g>
          <circle cx="42" cy="64" r="13.5" fill="#0d121b" stroke={accentHex} strokeWidth="1.8" />
          <path
            d="M42 56v8l5.5 3.5"
            stroke="#f1f5f9"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="42" cy="64" r="1.5" fill={accentHex} />
        </g>
      )

    case 'smb-folder':
      return (
        <g>
          <path
            d="M24 55h12l3 3.5h17v19H24V55z"
            fill="#161c2a"
            stroke={accentHex}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="68" r="2" fill={accentHex} />
          <circle cx="46" cy="68" r="2" fill={accentHex} />
          <line x1="36" y1="68" x2="44" y2="68" stroke={accentHex} strokeWidth="1.5" />
        </g>
      )

    case 'shield-mail':
      return (
        <g>
          <rect
            x="18"
            y="57"
            width="28"
            height="19"
            rx="2.5"
            fill="#f1f5f9"
            stroke={accentHex}
            strokeWidth="1.4"
          />
          <path d="M19 58.5L32 67.5L45 58.5" stroke={accentHex} strokeWidth="1.7" />
          <path
            d="M52 50l9 3.5v5.8c0 5.4-3.8 9-9 10.7-5.2-1.7-9-5.3-9-10.7v-5.8L52 50z"
            fill="#161c2a"
            stroke="#34d399"
            strokeWidth="1.6"
          />
          <path d="M48.5 59.5l2.5 2.5 4.8-5" stroke="#34d399" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )

    case 'vpn-tunnel':
      return (
        <g>
          <path
            d="M20 79V64a17 17 0 0 1 34 0v15"
            fill="#0d121b"
            stroke={accentHex}
            strokeWidth="2"
          />
          <path
            d="M27 79V65a10 10 0 0 1 20 0v14"
            fill={accentHex}
            fillOpacity="0.16"
            stroke={accentHex}
            strokeWidth="1.4"
          />
          <path
            d="M32 69h10M39 66l3 3-3 3"
            stroke="#f1f5f9"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )
  }
}
