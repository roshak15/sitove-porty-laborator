import type { PortDefinition } from '../types/port'

export type DiagramTopology =
  | 'dual-channel'
  | 'encrypted-tunnel'
  | 'plaintext-exposed'
  | 'starttls-upgrade'
  | 'udp-datagram'
  | 'internal-lan'

export interface PortDiagramProfile {
  topology: DiagramTopology
  modeBadge: string
  clientLabel: string
  clientSub: string
  networkLabel: string
  networkSubOverride?: string
  firewallLabel: string
  serverLabel: string
  serverSub: string
  outboundTags: string[]
  returnTags: string[]
  secondaryChannel?: {
    label: string
    outboundTags: string[]
    returnTags: string[]
  }
  tunnelLabel?: string
  tapLabel?: string
  zoneLabel?: string
  usesTcpAck: boolean
  broadcastRipple?: boolean
  wideReturnFrames?: boolean
}

function buildFallbackProfile(port: PortDefinition): PortDiagramProfile {
  if (port.transport === 'UDP') {
    return {
      topology: 'udp-datagram',
      modeBadge: 'BEZSTAVOVÝ UDP · DATAGRAMY',
      clientLabel: 'Klient',
      clientSub: 'UDP soket',
      networkLabel: 'Síť',
      firewallLabel: 'Firewall',
      serverLabel: `Server :${port.port}`,
      serverSub: port.name,
      outboundTags: ['DOTAZ', 'DATAGRAM'],
      returnTags: ['ODPOVĚĎ', 'OK'],
      usesTcpAck: false,
    }
  }

  if (port.security === 'encrypted') {
    return {
      topology: 'encrypted-tunnel',
      modeBadge: 'ŠIFROVANÝ TUNEL · TLS',
      clientLabel: 'Klient',
      clientSub: 'TLS klient',
      networkLabel: 'Síť',
      firewallLabel: 'Firewall',
      serverLabel: `Server :${port.port}`,
      serverSub: port.name,
      outboundTags: ['TLS DATA', 'ŠIFR.'],
      returnTags: ['TLS ACK', 'ODPOVĚĎ'],
      tunnelLabel: 'TLS TUNEL',
      usesTcpAck: true,
    }
  }

  if (port.security === 'starttls') {
    return {
      topology: 'starttls-upgrade',
      modeBadge: 'PŘECHOD NA TLS · STARTTLS',
      clientLabel: 'Klient',
      clientSub: 'Pošta / App',
      networkLabel: 'STARTTLS',
      networkSubOverride: 'Přepnutí na TLS',
      firewallLabel: 'Firewall',
      serverLabel: `Server :${port.port}`,
      serverSub: port.name,
      outboundTags: ['EHLO', 'STARTTLS', 'TLS DATA'],
      returnTags: ['250 OK', '220 TLS', 'ACK'],
      tunnelLabel: 'STARTTLS -> TLS',
      usesTcpAck: true,
    }
  }

  if (port.security === 'internal') {
    return {
      topology: 'internal-lan',
      modeBadge: 'INTERNÍ ZÓNA · PRIVÁTNÍ SÍŤ',
      clientLabel: 'Aplikace',
      clientSub: 'Klient v LAN',
      networkLabel: 'Switch / LAN',
      firewallLabel: 'ACL / FW',
      serverLabel: `Server :${port.port}`,
      serverSub: port.name,
      outboundTags: ['DOTAZ', 'PŘÍKAZ'],
      returnTags: ['VÝSLEDEK', 'ACK'],
      zoneLabel: 'INTERNÍ LAN',
      usesTcpAck: true,
    }
  }

  return {
    topology: 'plaintext-exposed',
    modeBadge: 'NEŠIFROVANÝ PROVOZ · ODPOSLECH',
    clientLabel: 'Klient',
    clientSub: 'Otevřený text',
    networkLabel: 'Wi-Fi / LAN',
    firewallLabel: 'Firewall',
    serverLabel: `Server :${port.port}`,
    serverSub: port.name,
    outboundTags: ['PLAIN', 'DATA'],
    returnTags: ['OK', 'ACK'],
    tapLabel: 'ODPOSLECH: čitelné!',
    usesTcpAck: true,
  }
}

export function getPortDiagramProfile(port: PortDefinition): PortDiagramProfile {
  switch (port.id) {
    case 'ftp-21':
      return {
        topology: 'dual-channel',
        modeBadge: 'DVA KANÁLY · ŘÍDICÍ :21 + DATOVÝ :49152',
        clientLabel: 'FTP klient',
        clientSub: 'Řídí + stahuje',
        networkLabel: 'Síť',
        firewallLabel: 'Firewall',
        serverLabel: 'FTP :21',
        serverSub: 'Řídicí + PASV',
        outboundTags: ['USER', 'PASS', 'PASV'],
        returnTags: ['220 OK', '230 OK', '227 PASV'],
        secondaryChannel: {
          label: 'Datový kanál :49152 (PASV)',
          outboundTags: ['RETR', 'STOR'],
          returnTags: ['SOUBOR', 'DATA'],
        },
        usesTcpAck: true,
      }

    case 'ssh-22':
      return {
        topology: 'encrypted-tunnel',
        modeBadge: 'ŠIFROVANÝ TUNEL · SSHv2',
        clientLabel: 'SSH klient',
        clientSub: 'Klíč Ed25519',
        networkLabel: 'Internet',
        firewallLabel: 'Firewall',
        serverLabel: 'SSH :22',
        serverSub: 'Shell + SFTP',
        outboundTags: ['SSH-KEX', 'ŠIFR. CMD', 'SFTP'],
        returnTags: ['HOST-KEY', 'ŠIFR. OUT', 'ACK'],
        tunnelLabel: 'SSHv2 TUNEL',
        usesTcpAck: true,
      }

    case 'telnet-23':
      return {
        topology: 'plaintext-exposed',
        modeBadge: 'NEŠIFROVANÝ TERMINÁL · KRITICKÝ ODPOSLECH',
        clientLabel: 'Terminál',
        clientSub: 'Znak po znaku',
        networkLabel: 'Wi-Fi / LAN',
        firewallLabel: 'Firewall',
        serverLabel: 'Telnet :23',
        serverSub: 'Plain text',
        outboundTags: ['admin', 'pw:1234', 'show cfg'],
        returnTags: ['ECHO', 'PROMPT', 'CFG'],
        tapLabel: 'ODPOSLECH: pw:1234!',
        usesTcpAck: true,
      }

    case 'smtp-25':
      return {
        topology: 'starttls-upgrade',
        modeBadge: 'PŘENOS POŠTY · STARTTLS POVÝŠENÍ',
        clientLabel: 'Odes. MTA',
        clientSub: 'Poštovní server',
        networkLabel: 'STARTTLS',
        networkSubOverride: 'Domluva TLS',
        firewallLabel: 'Firewall',
        serverLabel: 'SMTP :25',
        serverSub: 'Cílový MTA',
        outboundTags: ['EHLO', 'STARTTLS', 'TLS MAIL'],
        returnTags: ['250 OK', '220 TLS', '250 QUEUED'],
        tunnelLabel: 'STARTTLS -> TLS',
        usesTcpAck: true,
      }

    case 'dns-53':
      return {
        topology: 'udp-datagram',
        modeBadge: 'BEZSTAVOVÝ UDP · RYCHLÝ DOTAZ/ODPOVĚĎ',
        clientLabel: 'Resolver',
        clientSub: 'Dotaz klienta',
        networkLabel: 'Síť',
        firewallLabel: 'Firewall',
        serverLabel: 'DNS :53',
        serverSub: 'Překlad jmen',
        outboundTags: ['A? shop', 'AAAA?'],
        returnTags: ['93.184.x', 'IPv6'],
        usesTcpAck: false,
      }

    case 'dhcp-67':
      return {
        topology: 'udp-datagram',
        modeBadge: 'BEZSTAVOVÝ UDP · DORA BROADCAST',
        clientLabel: 'Nové PC',
        clientSub: '0.0.0.0',
        networkLabel: 'Broadcast',
        networkSubOverride: '255.255.255.255',
        firewallLabel: 'Switch / FW',
        serverLabel: 'DHCP :67',
        serverSub: 'Přidělí IP',
        outboundTags: ['DISCOVER', 'REQUEST'],
        returnTags: ['OFFER', 'DHCP ACK'],
        usesTcpAck: false,
        broadcastRipple: true,
      }

    case 'http-80':
      return {
        topology: 'plaintext-exposed',
        modeBadge: 'NEŠIFROVANÝ WEB · ČITELNÁ DATA',
        clientLabel: 'Prohlížeč',
        clientSub: 'HTTP/1.1',
        networkLabel: 'Veřejná Wi-Fi',
        firewallLabel: 'Firewall',
        serverLabel: 'HTTP :80',
        serverSub: 'Plain text',
        outboundTags: ['GET /', 'POST', 'Cookie'],
        returnTags: ['200 OK', 'HTML', '301 HTTPS'],
        tapLabel: 'ODPOSLECH: čitelné!',
        usesTcpAck: true,
      }

    case 'ntp-123':
      return {
        topology: 'udp-datagram',
        modeBadge: 'BEZSTAVOVÝ UDP · PŘESNÝ ČAS T1–T4',
        clientLabel: 'NTP klient',
        clientSub: 'Hodiny OS',
        networkLabel: 'Síť',
        firewallLabel: 'Firewall',
        serverLabel: 'NTP :123',
        serverSub: 'Stratum 1/2',
        outboundTags: ['T1 dotaz', 'SYNC'],
        returnTags: ['T2/T3 čas', 'OFFSET'],
        usesTcpAck: false,
      }

    case 'imap-143':
      return {
        topology: 'starttls-upgrade',
        modeBadge: 'ČTENÍ POŠTY · POVÝŠENÍ NA TLS',
        clientLabel: 'Poštovní app',
        clientSub: 'Thunderbird',
        networkLabel: 'STARTTLS',
        networkSubOverride: 'Povýšení kanálu',
        firewallLabel: 'Firewall',
        serverLabel: 'IMAP :143',
        serverSub: 'Schránka',
        outboundTags: ['CAPA', 'STARTTLS', 'TLS FETCH'],
        returnTags: ['OK IMAP', 'BEGIN TLS', 'E-MAIL'],
        tunnelLabel: 'STARTTLS -> TLS',
        usesTcpAck: true,
      }

    case 'https-443':
      return {
        topology: 'encrypted-tunnel',
        modeBadge: 'ŠIFROVANÝ WEB · TLS 1.3 TUNEL',
        clientLabel: 'Prohlížeč',
        clientSub: 'Ověří certifikát',
        networkLabel: 'Internet',
        firewallLabel: 'Firewall',
        serverLabel: 'HTTPS :443',
        serverSub: 'TLS 1.3',
        outboundTags: ['TLS 1.3', 'GET šifr.', 'POST šifr.'],
        returnTags: ['CERT+OK', '200 šifr.', 'TLS ACK'],
        tunnelLabel: 'TLS 1.3 ŠIFRA',
        usesTcpAck: true,
      }

    case 'smb-445':
      return {
        topology: 'internal-lan',
        modeBadge: 'INTERNÍ LAN · SDÍLENÍ SOUBORŮ SMBv3',
        clientLabel: 'Stanice Win',
        clientSub: 'Síťový disk',
        networkLabel: 'Firemní LAN',
        firewallLabel: 'WAN Blok!',
        serverLabel: 'SMB :445',
        serverSub: 'File Server',
        outboundTags: ['NEGOTIATE', 'TREE', 'READ'],
        returnTags: ['SMBv3 OK', 'SOUBORY', 'ACK'],
        zoneLabel: 'INTERNÍ LAN · NE DO WAN',
        usesTcpAck: true,
      }

    case 'smtp-submission-587':
      return {
        topology: 'starttls-upgrade',
        modeBadge: 'ODESÍLÁNÍ POŠTY · STARTTLS + AUTH',
        clientLabel: 'Poštovní app',
        clientSub: 'Klient s heslem',
        networkLabel: 'STARTTLS',
        networkSubOverride: 'Povinné TLS',
        firewallLabel: 'Firewall',
        serverLabel: 'SMTP :587',
        serverSub: 'Submission',
        outboundTags: ['EHLO', 'STARTTLS', 'TLS AUTH'],
        returnTags: ['250 TLS', '220 GO', '235 AUTH'],
        tunnelLabel: 'STARTTLS + AUTH',
        usesTcpAck: true,
      }

    case 'imaps-993':
      return {
        topology: 'encrypted-tunnel',
        modeBadge: 'ŠIFROVANÁ POŠTA · PŘÍMÉ TLS OD 1. PAKETU',
        clientLabel: 'Poštovní app',
        clientSub: 'Mobil / PC',
        networkLabel: 'Internet',
        firewallLabel: 'Firewall',
        serverLabel: 'IMAPS :993',
        serverSub: 'Implicitní TLS',
        outboundTags: ['TLS HELLO', 'TLS LOGIN', 'TLS FETCH'],
        returnTags: ['CERT', 'INBOX', 'TLS ACK'],
        tunnelLabel: 'IMAPS TLS',
        usesTcpAck: true,
      }

    case 'dev-3000':
      return {
        topology: 'internal-lan',
        modeBadge: 'LOKÁLNÍ VÝVOJ · LOOPBACK 127.0.0.1',
        clientLabel: 'Prohlížeč',
        clientSub: 'localhost',
        networkLabel: 'Loopback',
        firewallLabel: 'Dev Guard',
        serverLabel: 'Dev :3000',
        serverSub: 'Vite / Node',
        outboundTags: ['GET /app', 'HMR WS'],
        returnTags: ['JS BUNDLE', 'HOT RELOAD'],
        zoneLabel: 'LOCALHOST · JEN PRO VÝVOJ',
        usesTcpAck: true,
      }

    case 'mysql-3306':
      return {
        topology: 'internal-lan',
        modeBadge: 'INTERNÍ SÍŤ · DATABÁZOVÝ PROVOZ',
        clientLabel: 'Backend API',
        clientSub: 'Aplikační uzel',
        networkLabel: 'Privátní VLAN',
        firewallLabel: 'DB Firewall',
        serverLabel: 'MySQL :3306',
        serverSub: 'Relační DB',
        outboundTags: ['SELECT', 'INSERT'],
        returnTags: ['ŘÁDKY', 'OK'],
        zoneLabel: 'INTERNÍ DB ZÓNA',
        usesTcpAck: true,
      }

    case 'rdp-3389':
      return {
        topology: 'internal-lan',
        modeBadge: 'VZDÁLENÁ PLOCHA · JEN PŘES VPN / BRÁNU',
        clientLabel: 'RDP klient',
        clientSub: 'Vstupy myši',
        networkLabel: 'VPN Tunel',
        firewallLabel: 'RD Gateway',
        serverLabel: 'RDP :3389',
        serverSub: 'Windows plocha',
        outboundTags: ['KLÁVESY', 'MYŠ'],
        returnTags: ['OBRAZ', 'FRAME'],
        zoneLabel: 'CHRÁNĚNÁ ZÓNA · VPN',
        usesTcpAck: true,
        wideReturnFrames: true,
      }

    case 'postgres-5432':
      return {
        topology: 'internal-lan',
        modeBadge: 'INTERNÍ SÍŤ · POSTGRESQL PROTOKOL',
        clientLabel: 'Backend API',
        clientSub: 'Pool spojení',
        networkLabel: 'Privátní VLAN',
        firewallLabel: 'DB Firewall',
        serverLabel: 'PG :5432',
        serverSub: 'PostgreSQL',
        outboundTags: ['PARSE', 'SELECT'],
        returnTags: ['DATA ROW', 'READY'],
        zoneLabel: 'INTERNÍ DB ZÓNA',
        usesTcpAck: true,
      }

    case 'redis-6379':
      return {
        topology: 'internal-lan',
        modeBadge: 'INTERNÍ CACHE · ULTRA NÍZKÁ LATENCE',
        clientLabel: 'Backend API',
        clientSub: 'Mikrosekundy',
        networkLabel: 'Interní LAN',
        firewallLabel: 'ACL / FW',
        serverLabel: 'Redis :6379',
        serverSub: 'RAM Cache',
        outboundTags: ['GET klíč', 'SET klíč'],
        returnTags: ['HIT', 'PONG'],
        zoneLabel: 'LOCALHOST / PRIVÁTNÍ LAN',
        usesTcpAck: true,
      }

    case 'http-alt-8080':
      return {
        topology: 'internal-lan',
        modeBadge: 'BOČNÍ DVEŘE · REVERSE PROXY ZA NGINX',
        clientLabel: 'Proxy :443',
        clientSub: 'Nginx vstup',
        networkLabel: 'Interní síť',
        firewallLabel: 'Proxy FW',
        serverLabel: 'App :8080',
        serverSub: 'HTTP-alt',
        outboundTags: ['PROXY GET', 'X-FWD'],
        returnTags: ['JSON', '200 OK'],
        zoneLabel: 'REVERSE PROXY -> BACKEND',
        usesTcpAck: true,
      }

    case 'mongodb-27017':
      return {
        topology: 'internal-lan',
        modeBadge: 'INTERNÍ SÍŤ · DOKUMENTOVÁ DB BSON',
        clientLabel: 'Backend API',
        clientSub: 'Mongoose / SDK',
        networkLabel: 'Privátní VLAN',
        firewallLabel: 'DB Firewall',
        serverLabel: 'Mongo :27017',
        serverSub: 'Dokumenty BSON',
        outboundTags: ['FIND {}', 'INSERT'],
        returnTags: ['BSON DOCS', 'OK'],
        zoneLabel: 'INTERNÍ DB ZÓNA',
        usesTcpAck: true,
      }

    case 'wireguard-51820':
      return {
        topology: 'encrypted-tunnel',
        modeBadge: 'MODERNÍ VPN · UDP ŠIFROVANÝ TUNEL',
        clientLabel: 'WG klient',
        clientSub: 'Noise_IK klíč',
        networkLabel: 'Internet',
        firewallLabel: 'Firewall',
        serverLabel: 'WG :51820',
        serverSub: 'ChaCha20 VPN',
        outboundTags: ['WG-INIT', 'CHACHA20'],
        returnTags: ['WG-RESP', 'TUNEL OK'],
        tunnelLabel: 'WireGuard UDP',
        usesTcpAck: false,
      }

    default:
      return buildFallbackProfile(port)
  }
}
