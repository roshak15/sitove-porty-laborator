export type WorkspaceMode = 'ports' | 'missions' | 'chain'

export type DoorPolicy = 'wan' | 'lan' | 'closed' | 'filtered'

export interface MissionPortSlot {
  portId: string
  role: string
  initialPolicy: DoorPolicy
}

export interface MissionUserCheck {
  id: string
  label: string
  portId: string
  allowedPolicies: DoorPolicy[]
  passMessage: string
  failMessage: string
}

export interface MissionSecurityCheck {
  id: string
  label: string
  portId: string
  forbiddenPolicies: DoorPolicy[]
  severity: 'critical' | 'warning'
  passMessage: string
  failMessage: string
  attackerAction: string
}

export interface MissionScenario {
  id: string
  title: string
  difficulty: 'Začátečník' | 'Střední' | 'Pokročilý'
  serverName: string
  serverIp: string
  brief: string
  requirements: string[]
  hint: string
  slots: MissionPortSlot[]
  userChecks: MissionUserCheck[]
  securityChecks: MissionSecurityCheck[]
}

export interface MissionCheckResult {
  id: string
  label: string
  portId: string
  passed: boolean
  severity?: 'critical' | 'warning'
  message: string
  attackerAction?: string
}

export interface MissionAuditReport {
  availabilityScore: number
  securityScore: number
  overallScore: number
  passed: boolean
  verdictTitle: string
  verdictSummary: string
  userResults: MissionCheckResult[]
  securityResults: MissionCheckResult[]
  nmapLines: string[]
}

export type ChainNodeHealth = 'ok' | 'closed' | 'filtered' | 'degraded'

export interface RequestChainNode {
  portId: string
  stepNumber: number
  shortTitle: string
  roleSummary: string
  okLatencyMs: number
  degradedLatencyMs: number
  okDetail: string
  degradedDetail: string
  closedError: {
    code: string
    title: string
    explanation: string
    cliCommand: string
    cliOutput: string
  }
  filteredError: {
    code: string
    title: string
    explanation: string
    cliCommand: string
    cliOutput: string
  }
}

export interface ChainPreset {
  id: string
  label: string
  health: Record<string, ChainNodeHealth>
}

export interface DetectiveCase {
  id: string
  title: string
  symptomCode: string
  ticketText: string
  clueCommand: string
  clueOutput: string
  culpritPortId: string
  presetHealth: Record<string, ChainNodeHealth>
  explanation: string
}

export interface ChainStepOutcome {
  portId: string
  stepNumber: number
  status: 'passed' | 'degraded' | 'failed' | 'skipped'
  elapsedMs: number
  note: string
}

export interface ChainSimulationResult {
  success: boolean
  totalMs: number
  failedPortId: string | null
  browserCode: string
  browserTitle: string
  browserExplanation: string
  cliCommand: string
  cliOutput: string
  steps: ChainStepOutcome[]
}
