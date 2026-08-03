import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const RATINGS = ['useful', 'wrong', 'unsafe'] as const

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
    rating?: unknown
    comment?: unknown
  } | null
  const rating = typeof input?.rating === 'string' ? input.rating : ''
  const comment = typeof input?.comment === 'string' ? input.comment.trim().slice(0, 500) : ''
  if (!RATINGS.includes(rating as (typeof RATINGS)[number])) {
    return NextResponse.json({ error: 'Invalid feedback rating.' }, { status: 400 })
  }

  const { data: submission } = await supabase
    .from('inbound')
    .select('company_id')
    .eq('id', id)
    .maybeSingle()
  if (!submission) {
    return NextResponse.json({ error: 'Submission not found.' }, { status: 404 })
  }

  const { error } = await supabase.from('enrichment_feedback').upsert({
    inbound_id: id,
    company_id: submission.company_id,
    user_id: user.id,
    rating,
    comment: comment || null,
  }, { onConflict: 'inbound_id,user_id' })
  if (error) {
    return NextResponse.json({ error: 'Could not save feedback.' }, { status: 500 })
  }
  return NextResponse.json({ saved: true })
}
