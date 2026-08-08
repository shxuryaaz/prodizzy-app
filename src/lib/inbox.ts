export const INBOUND_STATUSES = ['new', 'reviewing', 'actioned', 'dismissed', 'archived'] as const
export const INBOUND_CATEGORIES = ['Investor', 'Candidate', 'Partner', 'Creator', 'Media', 'Other'] as const

export interface InboxCursor {
  createdAt: string
  id: string
  score: number | null
}

export function encodeInboxCursor(cursor: InboxCursor) {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url')
}

export function decodeInboxCursor(value: string | null): InboxCursor | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString()) as Partial<InboxCursor>
    if (
      typeof parsed.createdAt !== 'string'
      || Number.isNaN(Date.parse(parsed.createdAt))
      || typeof parsed.id !== 'string'
      || !/^[0-9a-f-]{36}$/i.test(parsed.id)
      || (parsed.score !== null && typeof parsed.score !== 'number')
    ) return null
    return { createdAt: parsed.createdAt, id: parsed.id, score: parsed.score ?? null }
  } catch {
    return null
  }
}

export function normalizePageSize(value: string | null) {
  const parsed = Number.parseInt(value || '20', 10)
  if (!Number.isFinite(parsed)) return 20
  return Math.min(Math.max(parsed, 1), 49)
}
