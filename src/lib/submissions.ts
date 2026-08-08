export const SUBMISSION_CATEGORIES = [
  'Investor',
  'Candidate',
  'Partner',
  'Creator',
  'Media',
  'Other',
] as const

export interface SubmissionInput {
  name: string
  company: string
  linkedin: string
  website: string
  category: string
  why: string
  relevant: string
  turnstileToken?: string
}

type ValidSubmission = Omit<SubmissionInput, 'category'> & {
  category: (typeof SUBMISSION_CATEGORIES)[number]
}

type ValidationResult =
  | { ok: true; value: ValidSubmission }
  | { ok: false; error: string }

function isValidOptionalUrl(value: string) {
  if (!value) return true
  try {
    const parsed = new URL(value.includes('://') ? value : `https://${value}`)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function validateSubmission(input: unknown): ValidationResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid submission.' }
  }

  const raw = input as Record<string, unknown>
  const read = (key: string) => typeof raw[key] === 'string' ? raw[key].trim() : ''
  const value = {
    name: read('name'),
    company: read('company'),
    linkedin: read('linkedin'),
    website: read('website'),
    category: read('category'),
    why: read('why'),
    relevant: read('relevant'),
    turnstileToken: read('turnstileToken') || undefined,
  }

  if (value.name.length < 2 || value.name.length > 100) {
    return { ok: false, error: 'Name must be between 2 and 100 characters.' }
  }
  if (value.company.length < 1 || value.company.length > 100) {
    return { ok: false, error: 'Company must be between 1 and 100 characters.' }
  }
  if (!SUBMISSION_CATEGORIES.includes(value.category as ValidSubmission['category'])) {
    return { ok: false, error: 'Choose a valid category.' }
  }
  if (value.why.length < 10 || value.why.length > 2000) {
    return { ok: false, error: 'Reason must be between 10 and 2,000 characters.' }
  }
  if (value.relevant.length < 10 || value.relevant.length > 2000) {
    return { ok: false, error: 'Relevance must be between 10 and 2,000 characters.' }
  }
  if (value.linkedin.length > 500 || !isValidOptionalUrl(value.linkedin)) {
    return { ok: false, error: 'Enter a valid LinkedIn URL.' }
  }
  if (value.website.length > 500 || !isValidOptionalUrl(value.website)) {
    return { ok: false, error: 'Enter a valid website URL.' }
  }

  return { ok: true, value: value as ValidSubmission }
}
