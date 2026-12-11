import type { PortDefinition } from '../types/port'
import type {
  DoorPolicy,
  MissionAuditReport,
  MissionCheckResult,
  MissionScenario,
} from '../types/lab'

function formatNmapState(policy: DoorPolicy): string {
  switch (policy) {
    case 'wan':
      return 'open      (přístupný z internetu)'
    case 'lan':
      return 'filtered  (jen interní LAN / VPN)'
    case 'closed':
      return 'closed    (okamžitý TCP RST)'
    case 'filtered':
      return 'filtered  (tichý firewall DROP)'
  }
}

export function evaluateMission(
  mission: MissionScenario,
  policies: Record<string, DoorPolicy>,
  portMap: ReadonlyMap<string, PortDefinition>,
): MissionAuditReport {
  const userResults: MissionCheckResult[] = mission.userChecks.map((check) => {
    const policy = policies[check.portId] ?? 'closed'
    const passed = check.allowedPolicies.includes(policy)
    return {
      id: check.id,
      label: check.label,
      portId: check.portId,
      passed,
      message: passed ? check.passMessage : check.failMessage,
    }
  })

  const securityResults: MissionCheckResult[] = mission.securityChecks.map((check) => {
    const policy = policies[check.portId] ?? 'closed'
    const passed = !check.forbiddenPolicies.includes(policy)
    return {
      id: check.id,
      label: check.label,
      portId: check.portId,
      passed,
      severity: check.severity,
      message: passed ? check.passMessage : check.failMessage,
      attackerAction: passed ? undefined : check.attackerAction,
    }
  })

  const userPassedCount = userResults.filter((r) => r.passed).length
  const secPassedCount = securityResults.filter((r) => r.passed).length

  const availabilityScore =
    userResults.length > 0 ? Math.round((userPassedCount / userResults.length) * 100) : 100
  const securityScore =
    securityResults.length > 0
      ? Math.round((secPassedCount / securityResults.length) * 100)
      : 100
  const overallScore = Math.round((availabilityScore + securityScore) / 2)

  const criticalFailures = securityResults.filter(
    (r) => !r.passed && r.severity === 'critical',
  ).length
  const warningFailures = securityResults.filter(
    (r) => !r.passed && r.severity === 'warning',
  ).length
  const passed = availabilityScore === 100 && criticalFailures === 0 && warningFailures === 0

  const nmapLines: string[] = [
    `$ nmap -sS -Pn ${mission.serverIp}  # ${mission.serverName} (pohled z internetu)`,
    'PORT       PROTO  SERVICE          STAV NA FIREWALLU',
  ]

  for (const slot of mission.slots) {
    const portDef = portMap.get(slot.portId)
    const policy = policies[slot.portId] ?? slot.initialPolicy
    const proto = portDef?.transport === 'UDP' ? 'udp' : 'tcp'
    const portCol = `${portDef?.port ?? '?'}/${proto}`.padEnd(10, ' ')
    const nameCol = (portDef?.name ?? slot.portId).slice(0, 15).padEnd(16, ' ')
    nmapLines.push(`${portCol} ${proto.toUpperCase().padEnd(6, ' ')} ${nameCol} ${formatNmapState(policy)}`)
  }

  let verdictTitle: string
  let verdictSummary: string

  if (passed) {
    verdictTitle = 'Mise splněna! Server je funkční i bezpečný.'
    verdictSummary =
      'Všechny potřebné služby uživatelům fungují a útočník z internetu nenašel žádnou nechráněnou slabinu.'
  } else if (availabilityScore < 100 && securityScore < 100) {
    verdictTitle = 'Server má výpadky i bezpečnostní díry'
    verdictSummary =
      'Část běžného provozu přestala fungovat a zároveň zůstaly otevřené nebezpečné dveře. Projděte oba seznamy níže.'
  } else if (availabilityScore < 100) {
    verdictTitle = 'Bezpečnost je v pořádku, ale rozbili jste provoz'
    verdictSummary =
      'Firewall zablokoval útoky, jenže zablokoval i legitimní uživatele nebo spojení aplikace s databází.'
  } else {
    verdictTitle = 'Pozor — server byl v testu napaden!'
    verdictSummary =
      'Služby uživatelům jedou, ale útočník našel veřejně přístupné interní nebo nešifrované porty.'
  }

  return {
    availabilityScore,
    securityScore,
    overallScore,
    passed,
    verdictTitle,
    verdictSummary,
    userResults,
    securityResults,
    nmapLines,
  }
}
