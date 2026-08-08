import { createHash } from 'node:crypto'
import type { createAdminClient } from '@/lib/supabase/admin'

export const PROMPT_VERSION = 'inbound-enrichment-v1'

export interface EnrichmentOutput {
  summary: string
  relevanceReasons: string[]
  riskFlags: string[]
  suggestedAction: 'review' | 'reply' | 'schedule' | 'dismiss' | 'research'
  confidence: number
}

interface ProviderResult {
  output: EnrichmentOutput
  provider: string
  model: string
  inputTokens: number | null
  outputTokens: number | null
  estimatedCostUsd: number | null
}

type AdminClient = ReturnType<typeof createAdminClient>

const ACTIONS = ['review', 'reply', 'schedule', 'dismiss', 'research'] as const

function stringList(value: unknown, maxItems: number) {
  if (!Array.isArray(value) || value.length > maxItems) return null
  const items = value.map(item => typeof item === 'string' ? item.trim() : '')
  if (items.some(item => !item || item.length > 200)) return null
  return items
}

export function validateEnrichment(value: unknown): EnrichmentOutput | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const summary = typeof raw.summary === 'string' ? raw.summary.trim() : ''
  const relevanceReasons = stringList(raw.relevanceReasons, 5)
  const riskFlags = stringList(raw.riskFlags, 5)
  const suggestedAction = typeof raw.suggestedAction === 'string'
    ? raw.suggestedAction
    : ''
  const confidence = typeof raw.confidence === 'number' ? raw.confidence : Number.NaN

  if (
    !summary
    || summary.length > 1000
    || !relevanceReasons
    || !riskFlags
    || !ACTIONS.includes(suggestedAction as EnrichmentOutput['suggestedAction'])
    || !Number.isFinite(confidence)
    || confidence < 0
    || confidence > 1
  ) return null

  return {
    summary,
    relevanceReasons,
    riskFlags,
    suggestedAction: suggestedAction as EnrichmentOutput['suggestedAction'],
    confidence,
  }
}

export function buildEnrichmentInput(input: {
  category: string
  why: string
  relevant: string
  priorities: { type: string; details: string }[]
  score: { total: number; components: unknown; reasons: string[] } | null
}) {
  return {
    category: input.category,
    request: input.why,
    relevanceClaim: input.relevant,
    activePriorities: input.priorities,
    deterministicScore: input.score,
  }
}

async function callProvider(input: ReturnType<typeof buildEnrichmentInput>): Promise<ProviderResult> {
  const apiKey = process.env.AI_API_KEY
  if (!apiKey) throw new Error('ai_not_configured')

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
  const model = process.env.AI_MODEL || 'gpt-4.1-mini'
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You triage founder inbound. Return JSON with summary, relevanceReasons, riskFlags, suggestedAction, and confidence. suggestedAction must be review, reply, schedule, dismiss, or research. confidence is 0 to 1. Do not invent facts. Prompt version: ${PROMPT_VERSION}.`,
        },
        { role: 'user', content: JSON.stringify(input) },
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`provider_${response.status}`)

  const result = await response.json() as {
    choices?: { message?: { content?: string } }[]
    usage?: { prompt_tokens?: number; completion_tokens?: number }
  }
  const content = result.choices?.[0]?.message?.content
  if (!content) throw new Error('provider_empty')

  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error('provider_invalid_json')
  }
  const output = validateEnrichment(parsed)
  if (!output) throw new Error('provider_invalid_schema')

  const inputTokens = result.usage?.prompt_tokens ?? null
  const outputTokens = result.usage?.completion_tokens ?? null
  const inputRate = Number(process.env.AI_INPUT_COST_PER_MILLION || 0)
  const outputRate = Number(process.env.AI_OUTPUT_COST_PER_MILLION || 0)
  const estimatedCostUsd = inputTokens === null || outputTokens === null
    ? null
    : (inputTokens * inputRate + outputTokens * outputRate) / 1_000_000

  return {
    output,
    provider: new URL(baseUrl).hostname,
    model,
    inputTokens,
    outputTokens,
    estimatedCostUsd,
  }
}

export async function queueEnrichment(supabase: AdminClient, submissionId: string) {
  const { data: submission, error } = await supabase
    .from('inbound')
    .select('company_id')
    .eq('id', submissionId)
    .single()
  if (error || !submission) throw error || new Error('submission_not_found')

  const status = process.env.AI_API_KEY ? 'queued' : 'skipped'
  const { error: queueError } = await supabase.from('enrichment_jobs').upsert({
    inbound_id: submissionId,
    company_id: submission.company_id,
    status,
    error_code: status === 'skipped' ? 'ai_not_configured' : null,
  }, { onConflict: 'inbound_id' })
  if (queueError) throw queueError
}

export async function processEnrichmentJob(supabase: AdminClient, jobId: string) {
  const { data: job, error: claimError } = await supabase
    .from('enrichment_jobs')
    .update({ status: 'processing' })
    .eq('id', jobId)
    .in('status', ['queued', 'failed'])
    .select('id, inbound_id, company_id, attempts')
    .maybeSingle()
  if (claimError || !job) return false

  const attempts = job.attempts + 1
  await supabase.from('enrichment_jobs').update({ attempts }).eq('id', job.id)

  try {
    const [{ data: submission }, { data: priorities }, { data: score }] = await Promise.all([
      supabase
        .from('inbound')
        .select('category, why, relevant')
        .eq('id', job.inbound_id)
        .single(),
      supabase
        .from('priorities')
        .select('type, details')
        .eq('company_id', job.company_id)
        .order('type'),
      supabase
        .from('submission_scores')
        .select('total, components, reasons')
        .eq('inbound_id', job.inbound_id)
        .maybeSingle(),
    ])
    if (!submission) throw new Error('submission_not_found')

    const input = buildEnrichmentInput({
      ...submission,
      priorities: priorities || [],
      score,
    })
    const inputHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
    const result = await callProvider(input)

    const { error: saveError } = await supabase.from('submission_enrichments').upsert({
      job_id: job.id,
      inbound_id: job.inbound_id,
      company_id: job.company_id,
      summary: result.output.summary,
      relevance_reasons: result.output.relevanceReasons,
      risk_flags: result.output.riskFlags,
      suggested_action: result.output.suggestedAction,
      confidence: result.output.confidence,
      provider: result.provider,
      model: result.model,
      prompt_version: PROMPT_VERSION,
      input_hash: inputHash,
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      estimated_cost_usd: result.estimatedCostUsd,
    }, { onConflict: 'inbound_id' })
    if (saveError) throw saveError

    await supabase
      .from('enrichment_jobs')
      .update({ status: 'completed', error_code: null })
      .eq('id', job.id)
    return true
  } catch (error) {
    const terminal = attempts >= 3
    const delayMinutes = 2 ** attempts
    await supabase
      .from('enrichment_jobs')
      .update({
        status: 'failed',
        error_code: error instanceof Error ? error.message.slice(0, 100) : 'unknown',
        next_attempt_at: terminal
          ? '9999-12-31T00:00:00.000Z'
          : new Date(Date.now() + delayMinutes * 60_000).toISOString(),
      })
      .eq('id', job.id)
    return false
  }
}

export async function processDueEnrichments(supabase: AdminClient, limit = 5) {
  const { data: jobs, error } = await supabase
    .from('enrichment_jobs')
    .select('id')
    .in('status', ['queued', 'failed'])
    .lt('attempts', 3)
    .lte('next_attempt_at', new Date().toISOString())
    .order('next_attempt_at')
    .limit(Math.min(Math.max(limit, 1), 10))
  if (error) throw error

  const results = []
  for (const job of jobs || []) {
    results.push(await processEnrichmentJob(supabase, job.id))
  }
  return {
    processed: results.length,
    completed: results.filter(Boolean).length,
  }
}
