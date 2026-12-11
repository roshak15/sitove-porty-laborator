const STORAGE_KEY = 'network-ports-lab:solved-ports:v1'
const MISSIONS_STORAGE_KEY = 'network-ports-lab:missions:v1'
const CASES_STORAGE_KEY = 'network-ports-lab:detective-cases:v1'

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

function loadIdList(storageKey: string, validIds?: ReadonlySet<string>): string[] {
  const storage = getSafeStorage()
  if (!storage) return []
  try {
    const raw = storage.getItem(storageKey)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return filterIds(parsed, validIds)
  } catch {
    return []
  }
}

function saveIdToList(
  storageKey: string,
  itemId: string,
  validIds?: ReadonlySet<string>,
): string[] {
  const current = loadIdList(storageKey, validIds)
  if (!isSafePortId(itemId, validIds)) {
    return current
  }
  const next = filterIds([...current, itemId], validIds)
  const storage = getSafeStorage()
  if (storage) {
    try {
      storage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Ignore storage quota or sandbox privacy mode errors
    }
  }
  return next
}

export function loadSolvedPorts(validIds?: ReadonlySet<string>): string[] {
  return loadIdList(STORAGE_KEY, validIds)
}

export function saveSolvedPort(portId: string, validIds?: ReadonlySet<string>): string[] {
  return saveIdToList(STORAGE_KEY, portId, validIds)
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

export function loadCompletedMissions(validIds?: ReadonlySet<string>): string[] {
  return loadIdList(MISSIONS_STORAGE_KEY, validIds)
}

export function saveCompletedMission(
  missionId: string,
  validIds?: ReadonlySet<string>,
): string[] {
  return saveIdToList(MISSIONS_STORAGE_KEY, missionId, validIds)
}

export function loadSolvedCases(validIds?: ReadonlySet<string>): string[] {
  return loadIdList(CASES_STORAGE_KEY, validIds)
}

export function saveSolvedCase(caseId: string, validIds?: ReadonlySet<string>): string[] {
  return saveIdToList(CASES_STORAGE_KEY, caseId, validIds)
}

export function resetAllLabProgress(): void {
  const storage = getSafeStorage()
  if (storage) {
    for (const key of [STORAGE_KEY, MISSIONS_STORAGE_KEY, CASES_STORAGE_KEY]) {
      try {
        storage.removeItem(key)
      } catch {
        // Ignore storage access errors
      }
    }
  }
}
