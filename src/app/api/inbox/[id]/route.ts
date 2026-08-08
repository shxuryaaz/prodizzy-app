import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Submission not found.' }, { status: 404 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const [
    { data: submission },
    { data: notes },
    { data: events },
    { data: score },
    { data: enrichment },
    { data: enrichmentJob },
    { data: enrichmentFeedback },
    { data: draft },
  ] = await Promise.all([
    supabase.from('inbound').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('submission_notes')
      .select('id, body, author_id, created_at, updated_at')
      .eq('inbound_id', id)
      .order('created_at'),
    supabase
      .from('submission_events')
      .select('id, actor_id, event_type, metadata, created_at')
      .eq('inbound_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('submission_scores')
      .select('total, band, components, reasons, overridden_total, override_reason, rubric_version')
      .eq('inbound_id', id)
      .maybeSingle(),
    supabase
      .from('submission_enrichments')
      .select('summary, relevance_reasons, risk_flags, suggested_action, confidence, model, prompt_version')
      .eq('inbound_id', id)
      .maybeSingle(),
    supabase
      .from('enrichment_jobs')
      .select('status, attempts, error_code')
      .eq('inbound_id', id)
      .maybeSingle(),
    supabase
      .from('enrichment_feedback')
      .select('rating, comment')
      .eq('inbound_id', id)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('reply_drafts')
      .select('id, subject, body, status, source, approved_at, updated_at')
      .eq('inbound_id', id)
      .maybeSingle(),
  ])

  if (!submission) {
    return NextResponse.json({ error: 'Submission not found.' }, { status: 404 })
  }

  return NextResponse.json({
    submission,
    notes: notes || [],
    events: events || [],
    score,
    enrichment,
    enrichmentJob,
    enrichmentFeedback,
    draft,
  })
}
