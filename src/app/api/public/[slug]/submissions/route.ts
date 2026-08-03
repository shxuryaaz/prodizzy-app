import { createHash, randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { queueEnrichment } from '@/lib/ai/enrichment'
import { logEvent } from '@/lib/observability'
import { scoreAndStoreSubmission } from '@/lib/scoring'
import { validateSubmission } from '@/lib/submissions'
import { createAdminClient } from '@/lib/supabase/admin'

async function verifyTurnstile(token: string | undefined, ip: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true
  if (!token) return false

  const body = new URLSearchParams({
    secret,
    response: token,
    remoteip: ip,
  })
  const response = await fetch(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    { method: 'POST', body, cache: 'no-store' }
  )
  if (!response.ok) return false
  const result = await response.json() as { success?: boolean }
  return result.success === true
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const requestId = randomUUID()
  const { slug } = await params
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return NextResponse.json({ error: 'Company not found.' }, { status: 404 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const validation = validateSubmission(body)
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 })
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || 'unknown'
  const allowed = await verifyTurnstile(validation.value.turnstileToken, ip)
  if (!allowed) {
    return NextResponse.json({ error: 'Bot verification failed.' }, { status: 403 })
  }

  const fingerprint = createHash('sha256')
    .update(`${process.env.RATE_LIMIT_SALT || 'prodizzy'}:${ip}`)
    .digest('hex')

  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase.rpc('submit_inbound', {
      company_slug: slug,
      submitter_name: validation.value.name,
      submitter_company: validation.value.company,
      submitter_linkedin: validation.value.linkedin,
      submitter_website: validation.value.website,
      submission_category: validation.value.category,
      submission_why: validation.value.why,
      submission_relevant: validation.value.relevant,
      request_fingerprint: fingerprint,
    })

    if (error?.message.includes('rate_limit_exceeded')) {
      logEvent('submission_rate_limited', { requestId, slug })
      return NextResponse.json(
        { error: 'Too many submissions. Try again in 10 minutes.' },
        { status: 429, headers: { 'Retry-After': '600' } }
      )
    }
    if (error?.message.includes('company_not_found')) {
      return NextResponse.json({ error: 'Company not found.' }, { status: 404 })
    }
    if (error || !data) {
      console.error('Submission RPC failed', { code: error?.code })
      return NextResponse.json({ error: 'Could not save the submission.' }, { status: 500 })
    }

    try {
      await scoreAndStoreSubmission(supabase, data)
    } catch (scoreError) {
      console.error('Submission scoring failed', {
        message: scoreError instanceof Error ? scoreError.message : 'unknown',
      })
    }
    try {
      await queueEnrichment(supabase, data)
    } catch (queueError) {
      console.error('Enrichment queue failed', {
        message: queueError instanceof Error ? queueError.message : 'unknown',
      })
    }

    logEvent('submission_created', { requestId, slug, submissionId: data })
    return NextResponse.json({ id: data }, { status: 201 })
  } catch (error) {
    console.error('Submission service unavailable', {
      message: error instanceof Error ? error.message : 'unknown',
    })
    return NextResponse.json({ error: 'Submission service is not configured.' }, { status: 503 })
  }
}
