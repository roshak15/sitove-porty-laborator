import { describe, expect, it } from 'vitest'
import { PORTS } from '../data/ports'
import { getPortDiagramProfile, type DiagramTopology } from './protocolDiagram'

describe('getPortDiagramProfile', () => {
  it('provides a complete unique profile for every one of the 21 ports', () => {
    const topologies = new Set<DiagramTopology>()

    for (const port of PORTS) {
      const profile = getPortDiagramProfile(port)
      topologies.add(profile.topology)

      expect(profile.modeBadge.trim().length).toBeGreaterThan(5)
      expect(profile.clientLabel.trim().length).toBeGreaterThan(1)
      expect(profile.networkLabel.trim().length).toBeGreaterThan(1)
      expect(profile.firewallLabel.trim().length).toBeGreaterThan(1)
      expect(profile.serverLabel.trim().length).toBeGreaterThan(1)
      expect(profile.outboundTags.length).toBeGreaterThanOrEqual(2)
      expect(profile.returnTags.length).toBeGreaterThanOrEqual(2)
    }

    expect(topologies).toEqual(
      new Set<DiagramTopology>([
        'dual-channel',
        'encrypted-tunnel',
        'plaintext-exposed',
        'starttls-upgrade',
        'udp-datagram',
        'internal-lan',
      ]),
    )
  })

  it('disables fake TCP ACKs on UDP-native protocols and marks special protocol cues', () => {
    const udpNativePorts = new Set([53, 67, 123, 51820])

    for (const port of PORTS) {
      const profile = getPortDiagramProfile(port)
      if (udpNativePorts.has(port.port)) {
        expect(profile.usesTcpAck).toBe(false)
      } else {
        expect(profile.usesTcpAck).toBe(true)
      }
    }

    const ftp = PORTS.find((p) => p.id === 'ftp-21')!
    const dhcp = PORTS.find((p) => p.id === 'dhcp-67')!
    const rdp = PORTS.find((p) => p.id === 'rdp-3389')!

    expect(getPortDiagramProfile(ftp).secondaryChannel?.outboundTags.length).toBeGreaterThanOrEqual(2)
    expect(getPortDiagramProfile(dhcp).broadcastRipple).toBe(true)
    expect(getPortDiagramProfile(rdp).wideReturnFrames).toBe(true)
  })
})
