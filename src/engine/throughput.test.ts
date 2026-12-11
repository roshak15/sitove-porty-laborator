import { afterEach, describe, expect, it } from 'vitest'
import { COMPARISON_PAIRS } from '../data/comparisons'
import { CATEGORY_LABELS, PORTS } from '../data/ports'
import type { SimulationParams } from '../types/port'
import { loadSolvedPorts, resetSolvedPorts, saveSolvedPort } from '../utils/storage'
import { simulatePortTraffic } from './throughput'

const DEFAULT_PARAMS: SimulationParams = {
  firewall: 'open',
  bandwidthMbps: 100,
  latencyMs: 35,
  packetLossPct: 0,
  payloadKB: 1024,
}

function getPortOrThrow(id: string) {
  const port = PORTS.find((item) => item.id === id)
  if (!port) {
    throw new Error(`Expected port ${id} to exist in PORTS`)
  }
  return port
}

describe('PORTS and COMPARISON_PAIRS dataset integrity', () => {
  it('contains exact 21 unique ports ordered by port number (15 core + 6 extended)', () => {
    expect(PORTS).toHaveLength(21)

    const ids = PORTS.map((p) => p.id)
    const portNumbers = PORTS.map((p) => p.port)

    expect(new Set(ids).size).toBe(21)
    expect(new Set(portNumbers).size).toBe(21)

    const sortedNumbers = [...portNumbers].sort((a, b) => a - b)
    expect(portNumbers).toEqual(sortedNumbers)

    const core15 = PORTS.filter((p) => p.inCore15)
    const extended6 = PORTS.filter((p) => !p.inCore15)

    expect(core15).toHaveLength(15)
    expect(extended6).toHaveLength(6)

    expect(core15.map((p) => p.port)).toEqual([
      21, 22, 23, 25, 53, 80, 143, 443, 3000, 3306, 3389, 5432, 6379, 8080, 27017,
    ])
    expect(extended6.map((p) => p.port)).toEqual([67, 123, 445, 587, 993, 51820])
  })

  it('has complete handshakes, sniffer frames, quizzes, and matching category/accent metadata for every port', () => {
    for (const port of PORTS) {
      expect(port.categoryLabel).toBe(CATEGORY_LABELS[port.category])
      expect(port.tagline.trim().length).toBeGreaterThan(5)
      expect(port.realWorldExample.trim().length).toBeGreaterThan(5)
      expect(port.handshake.length).toBeGreaterThanOrEqual(4)
      expect(port.handshake.length).toBeLessThanOrEqual(6)

      const stepIds = new Set(port.handshake.map((s) => s.id))
      expect(stepIds.size).toBe(port.handshake.length)

      expect(port.sniffer.intro.trim().length).toBeGreaterThan(5)
      expect(port.sniffer.visibleMetadata.length).toBeGreaterThanOrEqual(2)
      expect(port.sniffer.frames.length).toBeGreaterThanOrEqual(2)
      expect(port.sniffer.frames.length).toBeLessThanOrEqual(4)
      expect(port.sniffer.defenseAdvice.trim().length).toBeGreaterThan(10)

      expect(port.quiz.options.length).toBeGreaterThanOrEqual(3)
      expect(port.quiz.options.length).toBeLessThanOrEqual(4)
      expect(port.quiz.correctIndex).toBeGreaterThanOrEqual(0)
      expect(port.quiz.correctIndex).toBeLessThan(port.quiz.options.length)
      expect(port.quiz.explanation.trim().length).toBeGreaterThan(10)
    }

    const telnet = getPortOrThrow('telnet-23')
    expect(telnet.accentToken).toBe('--danger')
    expect(telnet.dangerCallout).toBeTruthy()
  })

  it('has 7 valid comparison pairs referencing distinct existing port IDs', () => {
    expect(COMPARISON_PAIRS).toHaveLength(7)
    const validIds = new Set(PORTS.map((p) => p.id))
    const pairIds = new Set(COMPARISON_PAIRS.map((pair) => pair.id))
    expect(pairIds.size).toBe(7)

    for (const pair of COMPARISON_PAIRS) {
      expect(validIds.has(pair.leftPortId)).toBe(true)
      expect(validIds.has(pair.rightPortId)).toBe(true)
      expect(pair.leftPortId).not.toBe(pair.rightPortId)
    }
  })
})

describe('simulatePortTraffic physics & firewall behavior', () => {
  it('enforces closed (RST/ICMP) vs filtered (silent DROP) invariants', () => {
    const https = getPortOrThrow('https-443')

    const closed = simulatePortTraffic(https, {
      ...DEFAULT_PARAMS,
      firewall: 'closed',
      latencyMs: 25,
    })
    expect(closed.statusCode).toBe('CONNECTION_REFUSED')
    expect(closed.effectiveMbps).toBe(0)
    expect(closed.deliveryRatePct).toBe(0)
    expect(closed.retransmitRatePct).toBe(0)
    expect(closed.effectiveRttMs).toBe(50)
    expect(closed.handshakeTimeMs).toBe(50)
    expect(closed.transferTimeMs).toBeNull()

    const filtered = simulatePortTraffic(https, {
      ...DEFAULT_PARAMS,
      firewall: 'filtered',
      latencyMs: 25,
    })
    expect(filtered.statusCode).toBe('TIMEOUT_DROPPED')
    expect(filtered.effectiveMbps).toBe(0)
    expect(filtered.deliveryRatePct).toBe(0)
    expect(filtered.retransmitRatePct).toBe(0)
    expect(filtered.effectiveRttMs).toBe(0)
    expect(filtered.handshakeTimeMs).toBeGreaterThanOrEqual(3000)
    expect(filtered.transferTimeMs).toBeNull()
  })

  it('computes open link throughput, handshake RTT rounds, and transferTimeMs accurately', () => {
    const dns = getPortOrThrow('dns-53')
    const http = getPortOrThrow('http-80')
    const https = getPortOrThrow('https-443')
    const wireguard = getPortOrThrow('wireguard-51820')

    const dnsMetrics = simulatePortTraffic(dns, DEFAULT_PARAMS)
    const httpMetrics = simulatePortTraffic(http, DEFAULT_PARAMS)
    const httpsMetrics = simulatePortTraffic(https, DEFAULT_PARAMS)
    const wgMetrics = simulatePortTraffic(wireguard, DEFAULT_PARAMS)

    expect(dnsMetrics.statusCode).toBe('ESTABLISHED')
    expect(dnsMetrics.handshakeTimeMs).toBe(0)

    expect(httpMetrics.handshakeTimeMs).toBe(httpMetrics.effectiveRttMs)
    expect(httpsMetrics.handshakeTimeMs).toBe(httpsMetrics.effectiveRttMs * 2)
    expect(wgMetrics.handshakeTimeMs).toBe(wgMetrics.effectiveRttMs)

    for (const m of [dnsMetrics, httpMetrics, httpsMetrics, wgMetrics]) {
      expect(m.effectiveMbps).toBeGreaterThan(0)
      expect(m.transferTimeMs).not.toBeNull()
      expect(m.transferTimeMs!).toBeGreaterThanOrEqual(m.handshakeTimeMs)
    }

    const zeroBw = simulatePortTraffic(http, {
      ...DEFAULT_PARAMS,
      bandwidthMbps: 0,
    })
    expect(zeroBw.effectiveMbps).toBe(0)
    expect(zeroBw.transferTimeMs).toBeNull()
  })

  it('drops TCP throughput more sharply than UDP at 10% packet loss while keeping higher TCP delivery and retransmissions', () => {
    const tcpPort = getPortOrThrow('http-80')
    const udpPort = getPortOrThrow('wireguard-51820')

    const tcpBaseline = simulatePortTraffic(tcpPort, {
      ...DEFAULT_PARAMS,
      packetLossPct: 0,
    })
    const udpBaseline = simulatePortTraffic(udpPort, {
      ...DEFAULT_PARAMS,
      packetLossPct: 0,
    })

    const tcpLoss = simulatePortTraffic(tcpPort, {
      ...DEFAULT_PARAMS,
      packetLossPct: 10,
    })
    const udpLoss = simulatePortTraffic(udpPort, {
      ...DEFAULT_PARAMS,
      packetLossPct: 10,
    })

    const tcpRelativeRetention = tcpLoss.effectiveMbps / tcpBaseline.effectiveMbps
    const udpRelativeRetention = udpLoss.effectiveMbps / udpBaseline.effectiveMbps

    expect(tcpRelativeRetention).toBeLessThan(udpRelativeRetention)
    expect(tcpLoss.effectiveMbps).toBeLessThan(udpLoss.effectiveMbps)
    expect(tcpLoss.deliveryRatePct).toBeGreaterThan(udpLoss.deliveryRatePct)
    expect(tcpLoss.retransmitRatePct).toBeGreaterThan(0)
    expect(udpLoss.retransmitRatePct).toBe(0)
  })

  it('reduces TCP throughput under high latency (BDP attenuation)', () => {
    const ssh = getPortOrThrow('ssh-22')
    const lowLat = simulatePortTraffic(ssh, { ...DEFAULT_PARAMS, latencyMs: 10 })
    const highLat = simulatePortTraffic(ssh, { ...DEFAULT_PARAMS, latencyMs: 250 })

    expect(highLat.effectiveMbps).toBeLessThan(lowLat.effectiveMbps)
    expect(highLat.effectiveRttMs).toBeGreaterThan(lowLat.effectiveRttMs)
    expect(highLat.transferTimeMs!).toBeGreaterThan(lowLat.transferTimeMs!)
  })
})

describe('storage.ts sandbox safety and prototype/ID guards', () => {
  const originalWindow = globalThis.window

  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restoring undefined window in node test env
      delete globalThis.window
    } else {
      globalThis.window = originalWindow
    }
  })

  function installMockStorage(initialValue?: string) {
    const store = new Map<string, string>()
    if (initialValue !== undefined) {
      store.set('network-ports-lab:solved-ports:v1', initialValue)
    }

    const mockWindow = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val)
        },
        removeItem: (key: string) => {
          store.delete(key)
        },
      },
    }

    // @ts-expect-error minimal window mock for storage testing
    globalThis.window = mockWindow
    return store
  }

  it('returns empty array on load/reset and keeps valid in-memory array on save when window is unavailable or localStorage throws', () => {
    // @ts-expect-error testing SSR/non-DOM environment
    delete globalThis.window
    expect(loadSolvedPorts()).toEqual([])
    expect(saveSolvedPort('ftp-21')).toEqual(['ftp-21'])
    expect(saveSolvedPort('__proto__')).toEqual([])
    expect(resetSolvedPorts()).toEqual([])

    const throwingWindow = {}
    Object.defineProperty(throwingWindow, 'localStorage', {
      get() {
        throw new Error('SecurityError: sandboxed origin')
      },
    })
    // @ts-expect-error minimal window mock throwing on localStorage getter
    globalThis.window = throwingWindow
    expect(loadSolvedPorts()).toEqual([])
    expect(saveSolvedPort('ftp-21')).toEqual(['ftp-21'])
    expect(saveSolvedPort('constructor')).toEqual([])
    expect(resetSolvedPorts()).toEqual([])
  })

  it('rejects malformed JSON, non-arrays, unknown IDs, and prototype keys', () => {
    const validIds = new Set(PORTS.map((p) => p.id))

    installMockStorage('{not valid json')
    expect(loadSolvedPorts(validIds)).toEqual([])

    installMockStorage('{"ftp-21": true}')
    expect(loadSolvedPorts(validIds)).toEqual([])

    installMockStorage(
      JSON.stringify([
        'ftp-21',
        '__proto__',
        'constructor',
        'prototype',
        'toString',
        'unknown-999',
        42,
        null,
        'https-443',
      ]),
    )
    expect(loadSolvedPorts(validIds)).toEqual(['ftp-21', 'https-443'])
    // Even without validIds, prototype keys must be rejected
    expect(loadSolvedPorts()).toEqual(['ftp-21', 'unknown-999', 'https-443'])
  })

  it('saves, deduplicates, ignores forbidden keys, and resets solved ports', () => {
    const validIds = new Set(PORTS.map((p) => p.id))
    installMockStorage()

    expect(saveSolvedPort('ssh-22', validIds)).toEqual(['ssh-22'])
    expect(saveSolvedPort('ssh-22', validIds)).toEqual(['ssh-22'])
    expect(saveSolvedPort('__proto__', validIds)).toEqual(['ssh-22'])
    expect(saveSolvedPort('constructor', validIds)).toEqual(['ssh-22'])
    expect(saveSolvedPort('prototype', validIds)).toEqual(['ssh-22'])
    expect(saveSolvedPort('fake-port-9999', validIds)).toEqual(['ssh-22'])
    expect(saveSolvedPort('wireguard-51820', validIds)).toEqual([
      'ssh-22',
      'wireguard-51820',
    ])
    expect(loadSolvedPorts(validIds)).toEqual(['ssh-22', 'wireguard-51820'])

    expect(resetSolvedPorts()).toEqual([])
    expect(loadSolvedPorts(validIds)).toEqual([])
  })
})
