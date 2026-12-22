export function displayValue(value) {
  if (value === null || value === undefined) return 'Not available'
  const trimmed = String(value).trim()
  return trimmed ? trimmed : 'Not available'
}

export function isValidHttpUrl(value) {
  if (!value || value === 'Not available') return false
  try {
    const parsed = new URL(String(value).trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}
