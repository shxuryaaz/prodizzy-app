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

  const input = await request.json().catch(() => null) as { body?: unknown } | null
  const body = typeof input?.body === 'string' ? input.body.trim() : ''
  if (body.length < 1 || body.length > 2000) {
    return NextResponse.json(
      { error: 'Note must be between 1 and 2,000 characters.' },
      { status: 400 }
    )
  }

  const { data: submission } = await supabase
    .from('inbound')
    .select('company_id')
    .eq('id', id)
    .maybeSingle()
  if (!submission) {
    return NextResponse.json({ error: 'Submission not found.' }, { status: 404 })
  }

  const { data: note, error } = await supabase
    .from('submission_notes')
    .insert({
      company_id: submission.company_id,
      inbound_id: id,
      author_id: user.id,
      body,
    })
    .select('id, body, author_id, created_at, updated_at')
    .single()

  if (error || !note) {
    console.error('Note insert failed', { code: error?.code })
    return NextResponse.json({ error: 'Could not save note.' }, { status: 500 })
  }

  return NextResponse.json({ note }, { status: 201 })
}
