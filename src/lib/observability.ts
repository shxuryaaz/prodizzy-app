type SafeValue = string | number | boolean | null | undefined

export function logEvent(event: string, fields: Record<string, SafeValue> = {}) {
  console.info(JSON.stringify({
    event,
    at: new Date().toISOString(),
    ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
  }))
}
