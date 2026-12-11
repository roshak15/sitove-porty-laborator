import type {
  ChainNodeHealth,
  ChainSimulationResult,
  ChainStepOutcome,
  RequestChainNode,
} from '../types/lab'

export function simulateRequestChain(
  nodes: RequestChainNode[],
  healthMap: Record<string, ChainNodeHealth>,
): ChainSimulationResult {
  const steps: ChainStepOutcome[] = []
  let totalMs = 0
  let failedResult: Omit<ChainSimulationResult, 'steps'> | null = null

  for (const node of nodes) {
    if (failedResult) {
      steps.push({
        portId: node.portId,
        stepNumber: node.stepNumber,
        status: 'skipped',
        elapsedMs: 0,
        note: 'Neprovedeno — řetězec se zastavil na předchozím kroku.',
      })
      continue
    }

    const health: ChainNodeHealth = healthMap[node.portId] ?? 'ok'

    if (health === 'ok') {
      totalMs += node.okLatencyMs
      steps.push({
        portId: node.portId,
        stepNumber: node.stepNumber,
        status: 'passed',
        elapsedMs: node.okLatencyMs,
        note: node.okDetail,
      })
    } else if (health === 'degraded') {
      totalMs += node.degradedLatencyMs
      steps.push({
        portId: node.portId,
        stepNumber: node.stepNumber,
        status: 'degraded',
        elapsedMs: node.degradedLatencyMs,
        note: node.degradedDetail,
      })
    } else if (health === 'closed') {
      const failMs = 8
      totalMs += failMs
      steps.push({
        portId: node.portId,
        stepNumber: node.stepNumber,
        status: 'failed',
        elapsedMs: failMs,
        note: `${node.closedError.code}: ${node.closedError.title}`,
      })
      failedResult = {
        success: false,
        totalMs,
        failedPortId: node.portId,
        browserCode: node.closedError.code,
        browserTitle: node.closedError.title,
        browserExplanation: node.closedError.explanation,
        cliCommand: node.closedError.cliCommand,
        cliOutput: node.closedError.cliOutput,
      }
    } else {
      const timeoutMs = 3000
      totalMs += timeoutMs
      steps.push({
        portId: node.portId,
        stepNumber: node.stepNumber,
        status: 'failed',
        elapsedMs: timeoutMs,
        note: `${node.filteredError.code}: ${node.filteredError.title}`,
      })
      failedResult = {
        success: false,
        totalMs,
        failedPortId: node.portId,
        browserCode: node.filteredError.code,
        browserTitle: node.filteredError.title,
        browserExplanation: node.filteredError.explanation,
        cliCommand: node.filteredError.cliCommand,
        cliOutput: node.filteredError.cliOutput,
      }
    }
  }

  if (failedResult) {
    return {
      ...failedResult,
      steps,
    }
  }

  const hadDegraded = steps.some((s) => s.status === 'degraded')

  return {
    success: true,
    totalMs,
    failedPortId: null,
    browserCode: 'HTTP 200 OK',
    browserTitle: hadDegraded
      ? 'Portál bakalari.skola.cz načten se zpožděním'
      : 'Portál bakalari.skola.cz úspěšně načten',
    browserExplanation: hadDegraded
      ? `Všech 6 kroků řetězce prošlo, ale zpomalená síť prodloužila celkové načtení stránky na ${totalMs} ms.`
      : `Všech 6 síťových dveří spolupracovalo čistě: od získání IP adresy až po dotaz do PostgreSQL za ${totalMs} ms.`,
    cliCommand: '$ curl -Iv https://bakalari.skola.cz',
    cliOutput: `< HTTP/2 200\n< content-type: text/html; charset=utf-8\n* Celkový čas řetězce: ${totalMs} ms`,
    steps,
  }
}
