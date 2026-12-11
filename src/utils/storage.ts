const STORAGE_KEY = 'network-ports-lab:solved-ports:v1'

const FORBIDDEN_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
])

const SAFE_ID_PATTERN = /^[a-z0-9_-]{1,64}$/i

function isSafePortId(value: unknown, validIds?: ReadonlySet<string>): value is string {
  if (typeof value !== 'string') return false
  if (FORBIDDEN_KEYS.has(value)) return false
  if (!SAFE_ID_PATTERN.test(value)) return false
  if (validIds && !validIds.has(value)) return false
  return true
}

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    const storage = window.localStorage
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return null
    }
    return storage
  } catch {
    return null
  }
}

function filterIds(ids: unknown[], validIds?: ReadonlySet<string>): string[] {
  const result: string[] = []
  const seen = new Set<string>()
  for (const item of ids) {
    if (isSafePortId(item, validIds) && !seen.has(item)) {
      seen.add(item)
      result.push(item)
    }
  }
  return result
}

export function loadSolvedPorts(validIds?: ReadonlySet<string>): string[] {
  const storage = getSafeStorage()
  if (!storage) return []
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return filterIds(parsed, validIds)
  } catch {
    return []
  }
}

export function saveSolvedPort(portId: string, validIds?: ReadonlySet<string>): string[] {
  const current = loadSolvedPorts(validIds)
  if (!isSafePortId(portId, validIds)) {
    return current
  }
  const next = filterIds([...current, portId], validIds)
  const storage = getSafeStorage()
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage quota or sandbox privacy mode errors
    }
  }
  return next
}

export function resetSolvedPorts(): string[] {
  const storage = getSafeStorage()
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage access errors
    }
  }
  return []
}
