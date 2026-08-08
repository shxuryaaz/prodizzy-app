import { createHash } from 'node:crypto'
import type { createAdminClient } from './supabase/admin'

export const RUBRIC_VERSION = 'deterministic-v1'

export interface ScoringSubmission {
  category: string
  why: string
  relevant: string
  linkedin: string
  website: string
}

export interface ScoringPriority {
  type: string
  details: string
}

export interface ScoreResult {
  total: number
  band: 'high' | 'medium' | 'low'
  components: {
    categoryMatch: number
    priorityDetailMatch: number
    profileCompleteness: number
    contextDepth: number
  }
  reasons: string[]
  rubricVersion: typeof RUBRIC_VERSION
}

const CATEGORY_PRIORITY: Record<string, string | undefined> = {
  Investor: 'raise',
  Candidate: 'hire',
  Partner: 'partner',
  Creator: 'distro',
  Media: 'distro',
}

const PRIORITY_LABELS: Record<string, string> = {
  raise: 'fundraising',
  hire: 'hiring',
  partner: 'partnerships',
  distro: 'distribution',
  cust: 'customers',
}

const STOP_WORDS = new Set([
  'about', 'after', 'also', 'been', 'being', 'company', 'could', 'from', 'have',
  'into', 'more', 'that', 'their', 'there', 'these', 'they', 'this', 'want',
  'with', 'would', 'your',
])

function tokens(value: string) {
  return new Set(
    (value.toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter(token => token.length >= 4 && !STOP_WORDS.has(token))
  )
}

export function scoreSubmission(
  submission: ScoringSubmission,
  priorities: ScoringPriority[]
): ScoreResult {
  const reasons: string[] = []
  const expectedPriority = CATEGORY_PRIORITY[submission.category]
  const categoryMatched = !!expectedPriority
    && priorities.some(priority => priority.type === expectedPriority)
  const categoryMatch = categoryMatched ? 45 : 0

  if (categoryMatched && expectedPriority) {
    reasons.push(`Matches the active ${PRIORITY_LABELS[expectedPriority]} priority.`)
  } else if (expectedPriority) {
    reasons.push(`Category does not match an active ${PRIORITY_LABELS[expectedPriority]} priority.`)
  } else {
    reasons.push('Category has no direct priority mapping.')
  }

  const submissionTokens = tokens(`${submission.why} ${submission.relevant}`)
  let bestOverlap = 0
  let bestPriority = ''
  for (const priority of priorities) {
    const detailTokens = tokens(priority.details)
    const overlap = [...detailTokens].filter(token => submissionTokens.has(token)).length
    if (overlap > bestOverlap) {
      bestOverlap = overlap
      bestPriority = priority.type
    }
  }
  const priorityDetailMatch = Math.min(bestOverlap, 3) * 8
  if (bestOverlap > 0) {
    reasons.push(`Shares ${bestOverlap} specific signal${bestOverlap === 1 ? '' : 's'} with the ${PRIORITY_LABELS[bestPriority] || bestPriority} details.`)
  } else {
    reasons.push('No specific wording overlaps with the current priority details.')
  }

  const profileCompleteness =
    (submission.linkedin ? 6 : 0)
    + (submission.website ? 4 : 0)
    + (submission.why.length >= 60 ? 2 : 0)
    + (submission.relevant.length >= 60 ? 3 : 0)
  if (profileCompleteness >= 12) reasons.push('Submission includes strong contact and context detail.')
  else if (profileCompleteness <= 5) reasons.push('Submission profile is missing useful context or contact links.')

  const contextWords = `${submission.why} ${submission.relevant}`.trim().split(/\s+/).filter(Boolean).length
  const contextDepth = Math.min(16, Math.round((contextWords / 80) * 16))
  if (contextDepth >= 12) reasons.push('The request gives enough context for a quick decision.')

  const total = Math.min(
    100,
    categoryMatch + priorityDetailMatch + profileCompleteness + contextDepth
  )
  const band = total >= 70 ? 'high' : total >= 40 ? 'medium' : 'low'

  return {
    total,
    band,
    components: {
      categoryMatch,
      priorityDetailMatch,
      profileCompleteness,
      contextDepth,
    },
    reasons,
    rubricVersion: RUBRIC_VERSION,
  }
}

type AdminClient = ReturnType<typeof createAdminClient>

export async function scoreAndStoreSubmission(
  supabase: AdminClient,
  submissionId: string
) {
  const { data: submission, error: submissionError } = await supabase
    .from('inbound')
    .select('id, company_id, category, why, relevant, linkedin, website')
    .eq('id', submissionId)
    .single()
  if (submissionError || !submission) throw submissionError || new Error('Submission not found')

  const { data: priorities, error: priorityError } = await supabase
    .from('priorities')
    .select('type, details')
    .eq('company_id', submission.company_id)
    .order('type')
  if (priorityError) throw priorityError

  const snapshot = priorities || []
  const snapshotJson = JSON.stringify(snapshot)
  const snapshotHash = createHash('sha256').update(snapshotJson).digest('hex')
  const { data: version, error: versionError } = await supabase.rpc(
    'get_or_create_priority_version',
    {
      target_company_id: submission.company_id,
      priority_snapshot: snapshot,
      priority_snapshot_hash: snapshotHash,
    }
  )
  if (versionError || !version) throw versionError || new Error('Priority version unavailable')

  const score = scoreSubmission(submission, snapshot)
  const { error: scoreError } = await supabase
    .from('submission_scores')
    .upsert({
      inbound_id: submission.id,
      company_id: submission.company_id,
      priority_version_id: version.id,
      rubric_version: score.rubricVersion,
      total: score.total,
      band: score.band,
      components: score.components,
      reasons: score.reasons,
    }, { onConflict: 'inbound_id' })
  if (scoreError) throw scoreError

  return score
}
