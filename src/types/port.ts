export type PortCategory =
  | 'files'
  | 'remote'
  | 'mail'
  | 'network'
  | 'web'
  | 'dev'
  | 'database'
  | 'cache'
  | 'vpn'

export type SecurityLevel = 'encrypted' | 'plaintext' | 'starttls' | 'internal'

export type TransportProtocol = 'TCP' | 'UDP' | 'TCP/UDP'

export type FirewallState = 'open' | 'closed' | 'filtered'

export type DoorVisualKind =
  | 'box'
  | 'key'
  | 'pw-leak'
  | 'envelope'
  | 'dns-query'
  | 'http-hi'
  | 'mailbox'
  | 'padlock'
  | 'dev-gear'
  | 'db-cylinder'
  | 'screen'
  | 'cache-bolt'
  | 'side-door'
  | 'dhcp-ip'
  | 'clock'
  | 'smb-folder'
  | 'shield-mail'
  | 'vpn-tunnel'

export interface HandshakeStep {
  id: string
  direction: 'client-to-server' | 'server-to-client'
  label: string
  protocolTag: string
  summary: string
  detail: string
  encrypted: boolean
}

export interface SnifferFrame {
  direction: 'client-to-server' | 'server-to-client'
  appView: string
  wireView: string
  sensitive: boolean
  note: string
}

export interface QuizQuestion {
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface PortDefinition {
  id: string
  port: number
  name: string
  fullName: string
  category: PortCategory
  categoryLabel: string
  inCore15: boolean
  transport: TransportProtocol
  security: SecurityLevel
  securityLabel: string
  tagline: string
  realWorldExample: string
  dangerCallout?: string
  visualKind: DoorVisualKind
  accentToken: string
  defaultRttOverheadMs: number
  protocolOverheadPct: number
  baseMaxMbps: number
  handshake: HandshakeStep[]
  sniffer: {
    intro: string
    visibleMetadata: string[]
    frames: SnifferFrame[]
    defenseAdvice: string
  }
  quiz: QuizQuestion
}

export interface SimulationParams {
  firewall: FirewallState
  bandwidthMbps: number
  latencyMs: number
  packetLossPct: number
  payloadKB: number
}

export interface SimulationMetrics {
  effectiveMbps: number
  effectiveRttMs: number
  deliveryRatePct: number
  retransmitRatePct: number
  handshakeTimeMs: number
  transferTimeMs: number | null
  statusCode: 'ESTABLISHED' | 'CONNECTION_REFUSED' | 'TIMEOUT_DROPPED'
  statusLabel: string
  diagnosis: string
}

export interface ComparisonPair {
  id: string
  title: string
  subtitle: string
  leftPortId: string
  rightPortId: string
  keyDifference: string
  studentTakeaway: string
}
