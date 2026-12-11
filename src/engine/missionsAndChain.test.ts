import { afterEach, describe, expect, it } from 'vitest'
import { MISSIONS } from '../data/missions'
import { PORTS } from '../data/ports'
import { CHAIN_PRESETS, DETECTIVE_CASES, REQUEST_CHAIN_NODES } from '../data/requestChain'
import type { ChainNodeHealth, DoorPolicy } from '../types/lab'
import {
  loadCompletedMissions,
  loadSolvedCases,
  loadSolvedPorts,
  resetAllLabProgress,
  saveCompletedMission,
  saveSolvedCase,
  saveSolvedPort,
} from '../utils/storage'
import { simulateRequestChain } from './chainSimulator'
import { evaluateMission } from './missionAudit'

const PORT_MAP = new Map(PORTS.map((p) => [p.id, p]))
const VALID_PORT_IDS = new Set(PORTS.map((p) => p.id))
const VALID_MISSION_IDS = new Set(MISSIONS.map((m) => m.id))
const VALID_CASE_IDS = new Set(DETECTIVE_CASES.map((c) => c.id))

describe('MISSIONS firewall audit & scenario integrity', () => {
  it('references valid port IDs across all 3 missions and fails initial insecure defaults', () => {
    expect(MISSIONS).toHaveLength(3)

    for (const mission of MISSIONS) {
      expect(mission.slots.length).toBeGreaterThanOrEqual(6)
      const initialPolicies: Record<string, DoorPolicy> = {}

      for (const slot of mission.slots) {
        expect(VALID_PORT_IDS.has(slot.portId)).toBe(true)
        initialPolicies[slot.portId] = slot.initialPolicy
      }
      for (const uc of mission.userChecks) {
        expect(VALID_PORT_IDS.has(uc.portId)).toBe(true)
      }
      for (const sc of mission.securityChecks) {
        expect(VALID_PORT_IDS.has(sc.portId)).toBe(true)
      }

      const initialReport = evaluateMission(mission, initialPolicies, PORT_MAP)
      expect(initialReport.passed).toBe(false)
      expect(initialReport.securityScore).toBeLessThan(100)
      expect(initialReport.nmapLines.some((line) => line.includes('open'))).toBe(true)
    }
  })

  it('passes all 3 missions with intended secure policies and detects broken internal dependencies', () => {
    const solutions: Record<string, Record<string, DoorPolicy>> = {
      'mission-school-web': {
        'ftp-21': 'filtered',
        'ssh-22': 'wan',
        'telnet-23': 'closed',
        'http-80': 'wan',
        'https-443': 'wan',
        'mysql-3306': 'lan',
        'redis-6379': 'lan',
      },
      'mission-company-remote': {
        'imap-143': 'closed',
        'smb-445': 'lan',
        'smtp-submission-587': 'wan',
        'imaps-993': 'wan',
        'rdp-3389': 'lan',
        'redis-6379': 'lan',
        'wireguard-51820': 'wan',
      },
      'mission-prod-proxy': {
        'ssh-22': 'lan',
        'telnet-23': 'filtered',
        'https-443': 'wan',
        'dev-3000': 'closed',
        'postgres-5432': 'lan',
        'http-alt-8080': 'lan',
        'mongodb-27017': 'lan',
      },
    }

    for (const mission of MISSIONS) {
      const securePolicies = solutions[mission.id]
      expect(securePolicies).toBeDefined()
      const passReport = evaluateMission(mission, securePolicies, PORT_MAP)
      expect(passReport.availabilityScore).toBe(100)
      expect(passReport.securityScore).toBe(100)
      expect(passReport.passed).toBe(true)
    }

    // Breaking internal MySQL on mission-school-web lowers availability below 100
    const brokenPolicies: Record<string, DoorPolicy> = {
      ...solutions['mission-school-web'],
      'mysql-3306': 'closed',
    }
    const brokenReport = evaluateMission(MISSIONS[0], brokenPolicies, PORT_MAP)
    expect(brokenReport.availabilityScore).toBeLessThan(100)
    expect(brokenReport.securityScore).toBe(100)
    expect(brokenReport.passed).toBe(false)
  })
})

describe('REQUEST_CHAIN_NODES & DETECTIVE_CASES simulation', () => {
  it('references valid port IDs in nodes, presets, and detective cases', () => {
    expect(REQUEST_CHAIN_NODES).toHaveLength(6)
    expect(CHAIN_PRESETS.length).toBeGreaterThanOrEqual(5)
    expect(DETECTIVE_CASES).toHaveLength(4)

    for (const node of REQUEST_CHAIN_NODES) {
      expect(VALID_PORT_IDS.has(node.portId)).toBe(true)
    }
    for (const c of DETECTIVE_CASES) {
      expect(VALID_PORT_IDS.has(c.culpritPortId)).toBe(true)
      const sim = simulateRequestChain(REQUEST_CHAIN_NODES, c.presetHealth)
      expect(sim.success).toBe(false)
      expect(sim.failedPortId).toBe(c.culpritPortId)
    }
  })

  it('produces accurate browser errors and skipped downstream steps across failure modes', () => {
    const allOk: Record<string, ChainNodeHealth> = {
      'dhcp-67': 'ok',
      'dns-53': 'ok',
      'ntp-123': 'ok',
      'https-443': 'ok',
      'http-alt-8080': 'ok',
      'postgres-5432': 'ok',
    }
    const okRes = simulateRequestChain(REQUEST_CHAIN_NODES, allOk)
    expect(okRes.success).toBe(true)
    expect(okRes.browserCode).toBe('HTTP 200 OK')
    expect(okRes.steps.every((s) => s.status === 'passed')).toBe(true)

    const backend502 = simulateRequestChain(REQUEST_CHAIN_NODES, {
      ...allOk,
      'http-alt-8080': 'closed',
    })
    expect(backend502.success).toBe(false)
    expect(backend502.browserCode).toBe('HTTP 502 Bad Gateway')
    expect(backend502.failedPortId).toBe('http-alt-8080')
    expect(backend502.steps[4].status).toBe('failed')
    expect(backend502.steps[5].status).toBe('skipped')

    const ntpBroken = simulateRequestChain(REQUEST_CHAIN_NODES, {
      ...allOk,
      'ntp-123': 'filtered',
    })
    expect(ntpBroken.browserCode).toBe('NET::ERR_CERT_DATE_INVALID')

    const httpsClosed = simulateRequestChain(REQUEST_CHAIN_NODES, {
      ...allOk,
      'https-443': 'closed',
    })
    const httpsFiltered = simulateRequestChain(REQUEST_CHAIN_NODES, {
      ...allOk,
      'https-443': 'filtered',
    })
    expect(httpsClosed.browserCode).toBe('ERR_CONNECTION_REFUSED')
    expect(httpsFiltered.browserCode).toBe('ERR_CONNECTION_TIMED_OUT')
    expect(httpsFiltered.totalMs).toBeGreaterThan(httpsClosed.totalMs)
  })
})

describe('mission & detective storage guards', () => {
  afterEach(() => {
    resetAllLabProgress()
  })

  it('safely persists valid IDs, rejects prototype keys, and clears all lab keys', () => {
    const store = new Map<string, string>()
    const originalWindow = globalThis.window
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v)
          },
          removeItem: (k: string) => {
            store.delete(k)
          },
        },
      },
    })

    try {
      store.set('network-ports-lab:missions:v1', '{broken-json')
      expect(loadCompletedMissions(VALID_MISSION_IDS)).toEqual([])

      store.set(
        'network-ports-lab:detective-cases:v1',
        JSON.stringify(['__proto__', 'constructor', 'case-502-backend', 'unknown-case']),
      )
      expect(loadSolvedCases(VALID_CASE_IDS)).toEqual(['case-502-backend'])

      expect(saveCompletedMission('__proto__', VALID_MISSION_IDS)).toEqual([])
      expect(saveCompletedMission('mission-school-web', VALID_MISSION_IDS)).toEqual([
        'mission-school-web',
      ])
      expect(saveSolvedCase('case-dns-vs-ip', VALID_CASE_IDS)).toEqual([
        'case-502-backend',
        'case-dns-vs-ip',
      ])
      expect(saveSolvedPort('https-443', VALID_PORT_IDS)).toEqual(['https-443'])

      resetAllLabProgress()
      expect(loadSolvedPorts(VALID_PORT_IDS)).toEqual([])
      expect(loadCompletedMissions(VALID_MISSION_IDS)).toEqual([])
      expect(loadSolvedCases(VALID_CASE_IDS)).toEqual([])
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      })
    }
  })
})
