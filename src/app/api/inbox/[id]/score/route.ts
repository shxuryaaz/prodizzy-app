import { NextResponse } from 'next/server'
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

  const input = await request.json().catch(() => null) as {
    total?: unknown
    reason?: unknown
  } | null
  const total = typeof input?.total === 'number' ? Math.round(input.total) : -1
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
  if (total < 0 || total > 100 || reason.length < 3 || reason.length > 500) {
    return NextResponse.json(
      { error: 'Provide a score from 0 to 100 and a short reason.' },
      { status: 400 }
    )
  }

  const { data, error } = await supabase.rpc('override_submission_score', {
    submission_id: id,
    new_total: total,
    reason,
  })
  if (error?.message.includes('score_not_found')) {
    return NextResponse.json({ error: 'Score not found.' }, { status: 404 })
  }
  if (error || !data) {
    console.error('Score override failed', { code: error?.code })
    return NextResponse.json({ error: 'Could not override score.' }, { status: 500 })
  }
  return NextResponse.json({ score: data })
}
