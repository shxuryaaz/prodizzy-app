import { NextResponse } from 'next/server'
import { INBOUND_STATUSES } from '@/lib/inbox'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const body = await request.json().catch(() => null) as { status?: unknown } | null
  const status = typeof body?.status === 'string' ? body.status : ''
  if (!INBOUND_STATUSES.includes(status as (typeof INBOUND_STATUSES)[number])) {
    return NextResponse.json({ error: 'Invalid status.' }, { status: 400 })
  }

  const { data, error } = await supabase.rpc('update_submission_status', {
    submission_id: id,
    next_status: status,
  })
  if (error?.message.includes('submission_not_found')) {
    return NextResponse.json({ error: 'Submission not found.' }, { status: 404 })
  }
  if (error?.message.includes('invalid_status_transition')) {
    return NextResponse.json({ error: 'That status change is not allowed.' }, { status: 409 })
  }
  if (error || !data) {
    console.error('Status update failed', { code: error?.code })
    return NextResponse.json({ error: 'Could not update status.' }, { status: 500 })
  }

  return NextResponse.json({ submission: data })
}
