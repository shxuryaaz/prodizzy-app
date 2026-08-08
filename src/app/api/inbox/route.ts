import { NextResponse, type NextRequest } from 'next/server'
import {
  decodeInboxCursor,
  encodeInboxCursor,
  INBOUND_CATEGORIES,
  INBOUND_STATUSES,
  normalizePageSize,
} from '@/lib/inbox'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const params = request.nextUrl.searchParams
  const limit = normalizePageSize(params.get('limit'))
  const cursorValue = params.get('cursor')
  const cursor = decodeInboxCursor(cursorValue)
  if (cursorValue && !cursor) {
    return NextResponse.json({ error: 'Invalid cursor.' }, { status: 400 })
  }

  const status = params.get('status')
  if (status && !INBOUND_STATUSES.includes(status as (typeof INBOUND_STATUSES)[number])) {
    return NextResponse.json({ error: 'Invalid status filter.' }, { status: 400 })
  }
  const category = params.get('category')
  if (category && !INBOUND_CATEGORIES.includes(category as (typeof INBOUND_CATEGORIES)[number])) {
    return NextResponse.json({ error: 'Invalid category filter.' }, { status: 400 })
  }

  const { data, error } = await supabase.rpc('list_inbound', {
    page_size: limit + 1,
    cursor_score: cursor?.score ?? undefined,
    cursor_created_at: cursor?.createdAt,
    cursor_id: cursor?.id,
    search_text: params.get('search')?.slice(0, 100) || undefined,
    filter_status: status || undefined,
    filter_category: category || undefined,
  })
  if (error) {
    console.error('Inbox query failed', { code: error.code })
    return NextResponse.json({ error: 'Could not load inbox.' }, { status: 500 })
  }

  const hasMore = data.length > limit
  const items = data.slice(0, limit)
  const last = items.at(-1)
  const nextCursor = hasMore && last
    ? encodeInboxCursor({
        createdAt: last.created_at,
        id: last.id,
        score: last.overridden_total ?? last.score_total,
      })
    : null

  const { data: unreadCount } = await supabase.rpc('inbox_unread_count')
  return NextResponse.json({
    items,
    nextCursor,
    unreadCount: unreadCount || 0,
  })
}
