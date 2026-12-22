const DEFAULT_TTL_MS = 60 * 1000
const store = new Map()

export function getCached(key, ttlMs = DEFAULT_TTL_MS) {
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() - entry.timestamp > ttlMs) {
    store.delete(key)
    return null
  }
  return entry.data
}

export function setCached(key, data) {
  store.set(key, { data, timestamp: Date.now() })
}

export function clearCached(key) {
  if (key) {
    store.delete(key)
  } else {
    store.clear()
  }
}
