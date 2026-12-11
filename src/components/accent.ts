import type { PortCategory, PortDefinition, SecurityLevel } from '../types/port'

const CATEGORY_TOKEN_MAP: Record<PortCategory, string> = {
  files: '--cat-files',
  remote: '--cat-remote',
  mail: '--cat-mail',
  network: '--cat-network',
  web: '--cat-web',
  dev: '--cat-dev',
  database: '--cat-database',
  cache: '--cat-cache',
  vpn: '--cat-vpn',
}

const VALID_CSS_TOKENS = new Set([
  '--cat-files',
  '--cat-remote',
  '--cat-mail',
  '--cat-network',
  '--cat-web',
  '--cat-dev',
  '--cat-database',
  '--cat-cache',
  '--cat-vpn',
  '--danger',
  '--sec-encrypted',
  '--sec-starttls',
  '--sec-internal',
  '--sec-plaintext',
])

const TOKEN_HEX_FALLBACK: Record<string, string> = {
  '--cat-files': '#38bdf8',
  '--cat-remote': '#38bdf8',
  '--cat-mail': '#f59e42',
  '--cat-network': '#60a5fa',
  '--cat-web': '#a3e635',
  '--cat-dev': '#a3e635',
  '--cat-database': '#a5b4fc',
  '--cat-cache': '#a5b4fc',
  '--cat-vpn': '#34d399',
  '--danger': '#fb617a',
  '--sec-encrypted': '#34d399',
  '--sec-starttls': '#fbbf24',
  '--sec-internal': '#a5b4fc',
  '--sec-plaintext': '#fb617a',
}

export function resolvePortAccentToken(port: PortDefinition): string {
  const token = port.accentToken?.trim()
  if (token && VALID_CSS_TOKENS.has(token)) {
    return token
  }
  return CATEGORY_TOKEN_MAP[port.category] ?? '--cat-network'
}

export function resolvePortAccentCss(port: PortDefinition): string {
  return `var(${resolvePortAccentToken(port)})`
}

export function resolvePortAccentHex(port: PortDefinition): string {
  const token = resolvePortAccentToken(port)
  return TOKEN_HEX_FALLBACK[token] ?? '#38bdf8'
}

export const SECURITY_SHORT_LABELS: Record<SecurityLevel, string> = {
  encrypted: 'Šifrované',
  plaintext: 'Plain text',
  starttls: 'STARTTLS',
  internal: 'Interní',
}
