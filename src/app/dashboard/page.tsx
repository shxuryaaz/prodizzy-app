'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface Company {
  id: string
  name: string
  slug: string
}

interface InboxItem {
  id: string
  company_id: string
  name: string
  company: string
  linkedin: string
  website: string
  category: string
  why: string
  relevant: string
  status: string
  read_at: string | null
  created_at: string
  note_count: number
  score_total: number | null
  score_band: string | null
  score_reasons: string[] | null
  score_components: Record<string, number> | null
  overridden_total: number | null
}

interface SubmissionNote {
  id: string
  body: string
  created_at: string
}

interface SubmissionEvent {
  id: string
  event_type: string
  metadata: Record<string, unknown>
  created_at: string
}

interface DetailResponse {
  submission: InboxItem
  notes: SubmissionNote[]
  events: SubmissionEvent[]
  score: {
    total: number
    band: string
    components: Record<string, number>
    reasons: string[]
    overridden_total: number | null
    override_reason: string | null
    rubric_version: string
  } | null
  enrichment: {
    summary: string
    relevance_reasons: string[]
    risk_flags: string[]
    suggested_action: string
    confidence: number
    model: string
    prompt_version: string
  } | null
  enrichmentJob: {
    status: string
    attempts: number
    error_code: string | null
  } | null
  enrichmentFeedback: {
    rating: string
    comment: string | null
  } | null
  draft: {
    id: string
    subject: string
    body: string
    status: string
    source: string
    approved_at: string | null
    updated_at: string
  } | null
}

interface Priority {
  id: string
  type: string
  details: string
}

const PRIORITY_OPTIONS = [
  { type: 'raise', label: 'Fundraising', description: 'Investors, introductions, and capital' },
  { type: 'hire', label: 'Hiring', description: 'Candidates and recruiting help' },
  { type: 'partner', label: 'Partnerships', description: 'Strategic and product partnerships' },
  { type: 'distro', label: 'Distribution', description: 'Audience, press, and reach' },
  { type: 'cust', label: 'Customers', description: 'Users, pilots, and revenue' },
]

const STATUS_OPTIONS = [
  { value: '', label: 'Active' },
  { value: 'new', label: 'New' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'actioned', label: 'Actioned' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'archived', label: 'Archived' },
]

const CATEGORY_OPTIONS = ['Investor', 'Candidate', 'Partner', 'Creator', 'Media', 'Other']

function formatWhen(value: string) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function eventLabel(event: SubmissionEvent) {
  if (event.event_type === 'created') return 'Submission received'
  if (event.event_type === 'note_added') return 'Note added'
  if (event.event_type === 'status_changed') {
    return `Status changed to ${String(event.metadata.to || 'unknown')}`
  }
  return event.event_type.replaceAll('_', ' ')
}

export default function DashboardPage() {
  const router = useRouter()
  const [company, setCompany] = useState<Company | null>(null)
  const [view, setView] = useState<'inbox' | 'priorities'>('inbox')
  const [items, setItems] = useState<InboxItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<DetailResponse | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [mutating, setMutating] = useState(false)
  const [priorities, setPriorities] = useState<Priority[]>([])
  const [priorityDetails, setPriorityDetails] = useState<Record<string, string>>({})
  const [savingPriorities, setSavingPriorities] = useState(false)
  const [priorityMessage, setPriorityMessage] = useState('')
  const [copyLabel, setCopyLabel] = useState('Copy public link')
  const [overrideTotal, setOverrideTotal] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [draftSubject, setDraftSubject] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [draftMessage, setDraftMessage] = useState('')

  const loadInbox = useCallback(async (cursor?: string) => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ limit: '20' })
    if (cursor) params.set('cursor', cursor)
    if (search.trim()) params.set('search', search.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (categoryFilter) params.set('category', categoryFilter)

    const response = await fetch(`/api/inbox?${params}`)
    if (response.status === 401) {
      router.replace('/login')
      return
    }
    if (!response.ok) {
      setError('The inbox could not be loaded. Refresh to try again.')
      setLoading(false)
      return
    }

    const result = await response.json() as {
      items: InboxItem[]
      nextCursor: string | null
      unreadCount: number
    }
    if (!cursor && result.items.length === 0) {
      setSelectedId(null)
      setDetail(null)
    }
    setItems(previous => {
      const combined = cursor ? [...previous, ...result.items] : result.items
      setSelectedId(current =>
        current && combined.some(item => item.id === current) ? current : combined[0]?.id || null
      )
      return combined
    })
    setNextCursor(result.nextCursor)
    setUnreadCount(result.unreadCount)
    setLoading(false)
  }, [categoryFilter, router, search, statusFilter])

  useEffect(() => {
    async function loadAccount() {
      const supabase = createClient()
      const { data: companyData } = await supabase
        .from('companies')
        .select('id, name, slug')
        .limit(1)
        .maybeSingle()
      if (!companyData) {
        router.replace('/onboarding')
        return
      }
      setCompany(companyData)

      const response = await fetch('/api/priorities')
      if (response.ok) {
        const result = await response.json() as { priorities: Priority[] }
        setPriorities(result.priorities)
        setPriorityDetails(Object.fromEntries(
          result.priorities.map(priority => [priority.type, priority.details])
        ))
      }
    }
    loadAccount()
  }, [router])

  useEffect(() => {
    const timer = window.setTimeout(() => loadInbox(), 250)
    return () => window.clearTimeout(timer)
  }, [loadInbox])

  useEffect(() => {
    if (!selectedId) return
    fetch(`/api/inbox/${selectedId}`)
      .then(async response => {
        if (!response.ok) throw new Error()
        return response.json() as Promise<DetailResponse>
      })
      .then(result => {
        setDetail(result)
        setDraftSubject(result.draft?.subject || '')
        setDraftBody(result.draft?.body || '')
        setDraftMessage('')
      })
      .catch(() => setError('The submission detail could not be loaded.'))
  }, [selectedId])

  async function changeStatus(status: string) {
    if (!selectedId) return
    setMutating(true)
    setError('')
    const response = await fetch(`/api/inbox/${selectedId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!response.ok) {
      const result = await response.json().catch(() => null) as { error?: string } | null
      setError(result?.error || 'The status could not be changed.')
      setMutating(false)
      return
    }

    const result = await response.json() as { submission: InboxItem }
    setItems(current => current.map(item =>
      item.id === selectedId ? { ...item, status, read_at: result.submission.read_at } : item
    ))
    setDetail(current => current
      ? { ...current, submission: { ...current.submission, status, read_at: result.submission.read_at } }
      : current
    )
    setUnreadCount(current => Math.max(0, current - (detail?.submission.read_at ? 0 : 1)))
    setMutating(false)
  }

  async function addNote() {
    if (!selectedId || !note.trim()) return
    setMutating(true)
    const response = await fetch(`/api/inbox/${selectedId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: note }),
    })
    if (!response.ok) {
      setError('The note could not be saved.')
      setMutating(false)
      return
    }
    const result = await response.json() as { note: SubmissionNote }
    setDetail(current => current
      ? { ...current, notes: [...current.notes, result.note] }
      : current
    )
    setItems(current => current.map(item =>
      item.id === selectedId ? { ...item, note_count: item.note_count + 1 } : item
    ))
    setNote('')
    setMutating(false)
  }

  async function saveScoreOverride() {
    if (!selectedId) return
    const total = Number(overrideTotal)
    if (!Number.isFinite(total) || total < 0 || total > 100 || overrideReason.trim().length < 3) {
      setError('Enter a score from 0 to 100 and explain the override.')
      return
    }
    setMutating(true)
    const response = await fetch(`/api/inbox/${selectedId}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total, reason: overrideReason }),
    })
    if (!response.ok) {
      setError('The score override could not be saved.')
      setMutating(false)
      return
    }
    const result = await response.json() as {
      score: { overridden_total: number; override_reason: string }
    }
    setDetail(current => current?.score
      ? { ...current, score: { ...current.score, ...result.score } }
      : current
    )
    setItems(current => current.map(item =>
      item.id === selectedId ? { ...item, overridden_total: result.score.overridden_total } : item
    ))
    setOverrideTotal('')
    setOverrideReason('')
    setMutating(false)
  }

  async function saveEnrichmentFeedback(rating: 'useful' | 'wrong' | 'unsafe') {
    if (!selectedId) return
    const response = await fetch(`/api/inbox/${selectedId}/enrichment/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating }),
    })
    if (!response.ok) {
      setFeedbackMessage('Feedback could not be saved.')
      return
    }
    setDetail(current => current
      ? { ...current, enrichmentFeedback: { rating, comment: null } }
      : current
    )
    setFeedbackMessage('Feedback saved.')
  }

  async function createDraft() {
    if (!selectedId) return
    setMutating(true)
    setDraftMessage('')
    const response = await fetch(`/api/inbox/${selectedId}/draft`, { method: 'POST' })
    const result = await response.json().catch(() => null) as {
      error?: string
      draft?: NonNullable<DetailResponse['draft']>
    } | null
    if (!response.ok || !result?.draft) {
      setDraftMessage(result?.error || 'Draft could not be created.')
      setMutating(false)
      return
    }
    setDetail(current => current ? { ...current, draft: result.draft || null } : current)
    setDraftSubject(result.draft.subject)
    setDraftBody(result.draft.body)
    setDraftMessage('Draft created. Nothing has been sent.')
    setMutating(false)
  }

  async function saveDraft(action: 'save' | 'approve') {
    if (!selectedId || !detail?.draft) return
    setMutating(true)
    setDraftMessage('')
    const response = await fetch(`/api/inbox/${selectedId}/draft`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: draftSubject, body: draftBody, action }),
    })
    const result = await response.json().catch(() => null) as {
      error?: string
      draft?: NonNullable<DetailResponse['draft']>
    } | null
    if (!response.ok || !result?.draft) {
      setDraftMessage(result?.error || 'Draft could not be saved.')
      setMutating(false)
      return
    }
    setDetail(current => current ? { ...current, draft: result.draft || null } : current)
    setDraftMessage(action === 'approve'
      ? 'Draft approved. It has not been sent.'
      : 'Draft saved. It has not been sent.')
    setMutating(false)
  }

  function copyDraft() {
    navigator.clipboard.writeText(`Subject: ${draftSubject}\n\n${draftBody}`)
    setDraftMessage('Draft copied. It has not been sent.')
  }

  function togglePriority(type: string) {
    setPriorities(current => current.some(priority => priority.type === type)
      ? current.filter(priority => priority.type !== type)
      : [...current, { id: type, type, details: priorityDetails[type] || '' }]
    )
  }

  async function savePriorities() {
    setSavingPriorities(true)
    setPriorityMessage('')
    const response = await fetch('/api/priorities', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        types: priorities.map(priority => priority.type),
        details: priorityDetails,
      }),
    })
    const result = await response.json().catch(() => null) as {
      error?: string
      priorities?: Priority[]
    } | null
    if (!response.ok || !result?.priorities) {
      setPriorityMessage(result?.error || 'Priorities could not be saved.')
      setSavingPriorities(false)
      return
    }
    setPriorities(result.priorities)
    setPriorityMessage('Priorities saved.')
    setSavingPriorities(false)
  }

  function copyPublicLink() {
    if (!company) return
    navigator.clipboard.writeText(`${window.location.origin}/${company.slug}`)
    setCopyLabel('Copied')
    window.setTimeout(() => setCopyLabel('Copy public link'), 1800)
  }

  const initials = company?.name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'P'
  const detailPending = !!selectedId && detail?.submission.id !== selectedId

  return (
    <main className="desk-shell">
      <nav className="desk-nav" aria-label="Founder workspace">
        <Link href="/" aria-label="Prodizzy home">
          <Image
            src="/bgremovedlogo.png"
            alt="Prodizzy"
            width={130}
            height={36}
            className="logo-img"
          />
        </Link>
        <div className="desk-nav-tabs" role="tablist" aria-label="Workspace sections">
          <button
            role="tab"
            aria-selected={view === 'inbox'}
            className={view === 'inbox' ? 'active' : ''}
            onClick={() => setView('inbox')}
          >
            Inbox <span>{unreadCount}</span>
          </button>
          <button
            role="tab"
            aria-selected={view === 'priorities'}
            className={view === 'priorities' ? 'active' : ''}
            onClick={() => setView('priorities')}
          >
            Priorities
          </button>
        </div>
        <div className="desk-nav-actions">
          {company && <Link className="desk-public-link" href={`/${company.slug}`}>View public page</Link>}
          <Link className="nav-avatar" href="/account" title="Account">{initials}</Link>
        </div>
      </nav>

      {view === 'inbox' ? (
        <div className="desk-page">
          <header className="desk-page-header">
            <div>
              <p className="desk-kicker">Founder review desk</p>
              <h1>{company?.name || 'Your inbox'}</h1>
              <p>Decide what deserves attention. Leave the rest without guilt.</p>
            </div>
            <button className="desk-copy" onClick={copyPublicLink}>{copyLabel}</button>
          </header>

          <div className="desk-filters">
            <label className="desk-search">
              <span>Search</span>
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Person, company, or context"
              />
            </label>
            <label>
              <span>Status</span>
              <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                {STATUS_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Category</span>
              <select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>
                <option value="">All categories</option>
                {CATEGORY_OPTIONS.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
          </div>

          {error && <div className="desk-error" role="alert">{error}</div>}

          <div className="desk-workspace">
            <section className="desk-queue" aria-label="Inbound queue">
              <div className="desk-queue-head">
                <span>{items.length} loaded</span>
                {loading && <span>Updating…</span>}
              </div>
              {!loading && items.length === 0 ? (
                <div className="desk-empty">
                  <h2>Nothing in this lane.</h2>
                  <p>Change the filters or share your public page to collect the first submission.</p>
                </div>
              ) : (
                items.map(item => (
                  <button
                    key={item.id}
                    className={`desk-queue-item${selectedId === item.id ? ' active' : ''}`}
                    onClick={() => setSelectedId(item.id)}
                    aria-pressed={selectedId === item.id}
                  >
                    <span className={`desk-unread${item.read_at ? '' : ' active'}`} />
                    <span className="desk-queue-copy">
                      <strong>{item.name}</strong>
                      <span>{item.company}</span>
                      <small>{item.why}</small>
                    </span>
                    <span className="desk-queue-meta">
                      <em>{item.overridden_total ?? item.score_total ?? '—'}</em>
                      <small>{item.category}</small>
                      <small>{formatWhen(item.created_at)}</small>
                      {item.note_count > 0 && <small>{item.note_count} note{item.note_count === 1 ? '' : 's'}</small>}
                    </span>
                  </button>
                ))
              )}
              {nextCursor && (
                <button className="desk-load-more" onClick={() => loadInbox(nextCursor)} disabled={loading}>
                  {loading ? 'Loading…' : 'Load more'}
                </button>
              )}
            </section>

            <aside className="desk-detail" aria-label="Submission detail">
              {detailPending ? (
                <div className="desk-detail-placeholder">Loading submission…</div>
              ) : !detail ? (
                <div className="desk-detail-placeholder">Choose a submission to review it.</div>
              ) : (
                <>
                  <div className="desk-detail-head">
                    <div>
                      <span className="desk-category">{detail.submission.category}</span>
                      <h2>{detail.submission.name}</h2>
                      <p>{detail.submission.company}</p>
                    </div>
                    <span className={`desk-status status-${detail.submission.status}`}>
                      {detail.submission.status}
                    </span>
                  </div>

                  <div className="desk-action-row">
                    {detail.submission.status === 'new' && (
                      <button onClick={() => changeStatus('reviewing')} disabled={mutating}>Start review</button>
                    )}
                    {detail.submission.status === 'reviewing' && (
                      <button onClick={() => changeStatus('actioned')} disabled={mutating}>Mark actioned</button>
                    )}
                    {detail.submission.status !== 'dismissed' && detail.submission.status !== 'archived' && (
                      <button className="secondary" onClick={() => changeStatus('dismissed')} disabled={mutating}>Dismiss</button>
                    )}
                    {(detail.submission.status === 'dismissed' || detail.submission.status === 'archived') && (
                      <button onClick={() => changeStatus('new')} disabled={mutating}>Return to inbox</button>
                    )}
                  </div>

                  {detail.score && (
                    <section className="desk-score">
                      <div className="desk-score-head">
                        <div>
                          <span>Priority score</span>
                          <strong>{detail.score.overridden_total ?? detail.score.total}</strong>
                          <small>
                            / 100 · {(detail.score.overridden_total ?? detail.score.total) >= 70
                              ? 'high'
                              : (detail.score.overridden_total ?? detail.score.total) >= 40
                                ? 'medium'
                                : 'low'}
                          </small>
                        </div>
                        <small>{detail.score.rubric_version}</small>
                      </div>
                      <div className="desk-score-components">
                        {Object.entries(detail.score.components).map(([label, value]) => (
                          <div key={label}>
                            <span>{label.replace(/([A-Z])/g, ' $1')}</span>
                            <strong>{value}</strong>
                          </div>
                        ))}
                      </div>
                      <ul>
                        {detail.score.reasons.map(reason => <li key={reason}>{reason}</li>)}
                      </ul>
                      {detail.score.override_reason && (
                        <p className="desk-override-note">
                          Founder override: {detail.score.override_reason}
                        </p>
                      )}
                      <div className="desk-override">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={overrideTotal}
                          onChange={event => setOverrideTotal(event.target.value)}
                          placeholder="New score"
                          aria-label="Override score"
                        />
                        <input
                          value={overrideReason}
                          onChange={event => setOverrideReason(event.target.value)}
                          placeholder="Why is the rubric wrong?"
                          maxLength={500}
                          aria-label="Override reason"
                        />
                        <button onClick={saveScoreOverride} disabled={mutating}>Save override</button>
                      </div>
                    </section>
                  )}

                  <section className="desk-ai">
                    <div className="desk-ai-label">
                      <span>AI read</span>
                      {detail.enrichment && <small>{Math.round(detail.enrichment.confidence * 100)}% confidence</small>}
                    </div>
                    {detail.enrichment ? (
                      <>
                        <p className="desk-ai-summary">{detail.enrichment.summary}</p>
                        <div className="desk-ai-columns">
                          <div>
                            <strong>Why it may matter</strong>
                            <ul>{detail.enrichment.relevance_reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
                          </div>
                          <div>
                            <strong>Risk flags</strong>
                            {detail.enrichment.risk_flags.length
                              ? <ul>{detail.enrichment.risk_flags.map(flag => <li key={flag}>{flag}</li>)}</ul>
                              : <p>No risk flags returned.</p>}
                          </div>
                        </div>
                        <p className="desk-ai-action">Suggested next step: {detail.enrichment.suggested_action}</p>
                        <div className="desk-ai-feedback">
                          <span>Was this read useful?</span>
                          {(['useful', 'wrong', 'unsafe'] as const).map(rating => (
                            <button
                              key={rating}
                              className={detail.enrichmentFeedback?.rating === rating ? 'active' : ''}
                              onClick={() => saveEnrichmentFeedback(rating)}
                            >
                              {rating}
                            </button>
                          ))}
                          {feedbackMessage && <small>{feedbackMessage}</small>}
                        </div>
                      </>
                    ) : (
                      <p className="desk-ai-off">
                        {detail.enrichmentJob?.status === 'skipped'
                          ? 'AI enrichment is not configured. The deterministic score remains active.'
                          : detail.enrichmentJob?.status === 'failed'
                            ? 'AI enrichment failed. The deterministic score remains active.'
                            : detail.enrichmentJob
                              ? 'AI enrichment is queued.'
                              : 'AI enrichment has not been requested for this submission.'}
                      </p>
                    )}
                  </section>

                  <section className="desk-draft">
                    <div className="desk-draft-head">
                      <div>
                        <span>Reply draft</span>
                        <h3>{detail.draft ? 'Edit before you use it' : 'Prepare a response'}</h3>
                      </div>
                      {detail.draft && <em>{detail.draft.status}</em>}
                    </div>
                    {!detail.draft ? (
                      <>
                        <p>Prodizzy can prepare a starting point. Creating a draft never sends email.</p>
                        <button onClick={createDraft} disabled={mutating}>Create draft</button>
                      </>
                    ) : (
                      <>
                        <label>
                          Subject
                          <input
                            value={draftSubject}
                            onChange={event => setDraftSubject(event.target.value)}
                            maxLength={200}
                          />
                        </label>
                        <label>
                          Message
                          <textarea
                            value={draftBody}
                            onChange={event => setDraftBody(event.target.value)}
                            maxLength={5000}
                          />
                        </label>
                        <div className="desk-draft-actions">
                          <button onClick={() => saveDraft('save')} disabled={mutating}>Save draft</button>
                          <button onClick={() => saveDraft('approve')} disabled={mutating}>Approve draft</button>
                          <button className="secondary" onClick={copyDraft}>Copy</button>
                        </div>
                      </>
                    )}
                    {draftMessage && <p className="desk-draft-message" role="status">{draftMessage}</p>}
                  </section>

                  <section className="desk-context">
                    <div>
                      <span>Why they are reaching out</span>
                      <p>{detail.submission.why}</p>
                    </div>
                    <div>
                      <span>Why they think they are relevant</span>
                      <p>{detail.submission.relevant}</p>
                    </div>
                  </section>

                  {(detail.submission.linkedin || detail.submission.website) && (
                    <div className="desk-links">
                      {detail.submission.linkedin && (
                        <a href={detail.submission.linkedin.includes('://') ? detail.submission.linkedin : `https://${detail.submission.linkedin}`} target="_blank" rel="noreferrer">LinkedIn</a>
                      )}
                      {detail.submission.website && (
                        <a href={detail.submission.website.includes('://') ? detail.submission.website : `https://${detail.submission.website}`} target="_blank" rel="noreferrer">Website</a>
                      )}
                    </div>
                  )}

                  <section className="desk-notes">
                    <h3>Private notes</h3>
                    {detail.notes.length === 0 && <p className="desk-muted">No notes yet.</p>}
                    {detail.notes.map(savedNote => (
                      <div className="desk-note" key={savedNote.id}>
                        <p>{savedNote.body}</p>
                        <span>{formatWhen(savedNote.created_at)}</span>
                      </div>
                    ))}
                    <textarea
                      value={note}
                      onChange={event => setNote(event.target.value)}
                      placeholder="Add context for your future self"
                      maxLength={2000}
                    />
                    <button onClick={addNote} disabled={mutating || !note.trim()}>Save note</button>
                  </section>

                  <section className="desk-history">
                    <h3>History</h3>
                    {detail.events.map(event => (
                      <div key={event.id}>
                        <span />
                        <p>{eventLabel(event)}<small>{formatWhen(event.created_at)}</small></p>
                      </div>
                    ))}
                  </section>
                </>
              )}
            </aside>
          </div>
        </div>
      ) : (
        <div className="desk-settings">
          <header>
            <p className="desk-kicker">Ranking inputs</p>
            <h1>What matters now?</h1>
            <p>Prodizzy will use these priorities to explain why an opportunity belongs near the top.</p>
          </header>
          <div className="desk-priority-list">
            {PRIORITY_OPTIONS.map(option => {
              const active = priorities.some(priority => priority.type === option.type)
              return (
                <div className={`desk-priority${active ? ' active' : ''}`} key={option.type}>
                  <button
                    className="desk-priority-toggle"
                    onClick={() => togglePriority(option.type)}
                    aria-pressed={active}
                  >
                    <span className="desk-priority-check">{active ? '✓' : ''}</span>
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                  </button>
                  {active && (
                    <input
                      value={priorityDetails[option.type] || ''}
                      onChange={event => setPriorityDetails(current => ({
                        ...current,
                        [option.type]: event.target.value,
                      }))}
                      placeholder={`What specifically matters about ${option.label.toLowerCase()}?`}
                      maxLength={500}
                    />
                  )}
                </div>
              )
            })}
          </div>
          <div className="desk-settings-footer">
            <button className="btn-red" onClick={savePriorities} disabled={savingPriorities || priorities.length === 0}>
              {savingPriorities ? 'Saving…' : 'Save priorities'}
            </button>
            {priorityMessage && <span role="status">{priorityMessage}</span>}
          </div>
        </div>
      )}
    </main>
  )
}
