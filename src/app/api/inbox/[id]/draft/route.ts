import { NextResponse } from 'next/server'
import { buildReplyDraft } from '@/lib/drafts'
import { createClient } from '@/lib/supabase/server'

async function getSession() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getSession()
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })

  const { data } = await supabase.from('reply_drafts').select('*').eq('inbound_id', id).maybeSingle()
  return NextResponse.json({ draft: data })
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getSession()
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })

  const { data: existing } = await supabase
    .from('reply_drafts')
    .select('*')
    .eq('inbound_id', id)
    .maybeSingle()
  if (existing) return NextResponse.json({ draft: existing })

  const { data: submission } = await supabase
    .from('inbound')
    .select('company_id, name, company, category')
    .eq('id', id)
    .maybeSingle()
  if (!submission) {
    return NextResponse.json({ error: 'Submission not found.' }, { status: 404 })
  }

  const [{ data: company }, { data: enrichment }] = await Promise.all([
    supabase.from('companies').select('name').eq('id', submission.company_id).single(),
    supabase
      .from('submission_enrichments')
      .select('summary, relevance_reasons')
      .eq('inbound_id', id)
      .maybeSingle(),
  ])
  const generated = buildReplyDraft({
    recipientName: submission.name,
    recipientCompany: submission.company,
    category: submission.category,
    founderCompany: company?.name || 'our team',
    enrichment: enrichment ? {
      summary: enrichment.summary,
      relevanceReasons: enrichment.relevance_reasons,
    } : null,
  })

  const { data: draft, error } = await supabase
    .from('reply_drafts')
    .insert({
      inbound_id: id,
      company_id: submission.company_id,
      created_by: user.id,
      ...generated,
    })
    .select('*')
    .single()
  if (error || !draft) {
    return NextResponse.json({ error: 'Could not create draft.' }, { status: 500 })
  }
  return NextResponse.json({ draft }, { status: 201 })
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getSession()
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })

  const input = await request.json().catch(() => null) as {
    subject?: unknown
    body?: unknown
    action?: unknown
  } | null
  const subject = typeof input?.subject === 'string' ? input.subject.trim() : ''
  const body = typeof input?.body === 'string' ? input.body.trim() : ''
  const action = input?.action === 'approve' ? 'approve' : 'save'
  if (!subject || subject.length > 200 || !body || body.length > 5000) {
    return NextResponse.json({ error: 'Draft subject or body is invalid.' }, { status: 400 })
  }

  const update = action === 'approve'
    ? {
        subject,
        body,
        status: 'approved',
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      }
    : {
        subject,
        body,
        status: 'draft',
        approved_by: null,
        approved_at: null,
      }
  const { data: draft, error } = await supabase
    .from('reply_drafts')
    .update(update)
    .eq('inbound_id', id)
    .select('*')
    .maybeSingle()
  if (error || !draft) {
    return NextResponse.json({ error: 'Could not save draft.' }, { status: 500 })
  }
  return NextResponse.json({ draft })
}
