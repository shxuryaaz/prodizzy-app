'use client'

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ScoreBar } from '@/components/score-bar'
import { useRouter, useSearchParams } from 'next/navigation'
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

interface UndoState {
  id: string
  previousStatus: string
  nextStatus: string
  name: string
}

const PRIORITY_OPTIONS = [
  { type: 'raise', label: 'Fundraising', description: 'Investors, introductions, and capital' },
  { type: 'hire', label: 'Hiring', description: 'Candidates and recruiting help' },
  { type: 'partner', label: 'Partnerships', description: 'Strategic and product partnerships' },
  { type: 'distro', label: 'Distribution', description: 'Audience, press, and reach' },
  { type: 'cust', label: 'Customers', description: 'Users, pilots, and revenue' },
]

const CATEGORY_OPTIONS = ['Investor', 'Candidate', 'Partner', 'Creator', 'Media', 'Other']

const CATEGORY_PRIORITY: Record<string, string> = {
  Investor: 'Fundraising',
  Candidate: 'Hiring',
  Partner: 'Partnerships',
  Creator: 'Distribution',
  Media: 'Distribution',
}

function useMobile() {
  return useSyncExternalStore(
    listener => {
      const media = window.matchMedia('(max-width: 767px)')
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    () => window.matchMedia('(max-width: 767px)').matches,
    () => false
  )
}

function matchTier(total: number | null) {
  if (total === null) return ''
  if (total >= 70) return 'Strong match'
  if (total >= 40) return 'Possible match'
  return ''
}

function matchTone(total: number | null) {
  if (total === null) return 'unranked'
  if (total >= 70) return 'strong'
  if (total >= 40) return 'possible'
  return 'low'
}

function relativeTime(value: string) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  return `${days}d`
}

function formatExact(value: string) {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function eventLabel(event: SubmissionEvent) {
  if (event.event_type === 'created') return 'Submission received'
  if (event.event_type === 'note_added') return 'Note added'
  if (event.event_type === 'draft_created') return 'Reply draft created'
  if (event.event_type === 'draft_approved') return 'Reply draft marked ready'
  if (event.event_type === 'status_changed') {
    return `Status changed to ${String(event.metadata.to || 'unknown')}`
  }
  return event.event_type.replaceAll('_', ' ')
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="review-boot">Loading workspace…</div>}>
      <Dashboard />
    </Suspense>
  )
}

function Dashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isMobile = useMobile()

  const [company, setCompany] = useState<Company | null>(null)
  const [screen, setScreen] = useState<'review' | 'priorities'>(
    searchParams.get('screen') === 'priorities' ? 'priorities' : 'review'
  )
  const [lane, setLane] = useState<'new' | 'reviewing'>(
    searchParams.get('lane') === 'reviewing' ? 'reviewing' : 'new'
  )
  const [items, setItems] = useState<InboxItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('submission'))
  const [detail, setDetail] = useState<DetailResponse | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)

  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [searchOpen, setSearchOpen] = useState(!!searchParams.get('q'))
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [filterOpen, setFilterOpen] = useState(false)

  const [inboxLoading, setInboxLoading] = useState(true)
  const [inboxError, setInboxError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [actionError, setActionError] = useState('')
  const [statusPendingId, setStatusPendingId] = useState<string | null>(null)
  const [undo, setUndo] = useState<UndoState | null>(null)

  const [rankOpen, setRankOpen] = useState(false)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [overrideTotal, setOverrideTotal] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [scoreSaving, setScoreSaving] = useState(false)

  const [assistOpen, setAssistOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [note, setNote] = useState('')
  const [noteSaving, setNoteSaving] = useState(false)

  const [draftOpen, setDraftOpen] = useState(false)
  const [draftSubject, setDraftSubject] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [draftState, setDraftState] = useState('')
  const [draftSaving, setDraftSaving] = useState(false)

  const [priorities, setPriorities] = useState<Priority[]>([])
  const [priorityDetails, setPriorityDetails] = useState<Record<string, string>>({})
  const [prioritySaving, setPrioritySaving] = useState(false)
  const [priorityMessage, setPriorityMessage] = useState('')

  const inboxAbort = useRef<AbortController | null>(null)
  const detailAbort = useRef<AbortController | null>(null)
  const inboxRequest = useRef(0)
  const detailRequest = useRef(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const undoTimer = useRef<number | null>(null)

  const detailPending = !!selectedId && detail?.submission.id !== selectedId && !detailError

  const writeUrl = useCallback(() => {
    const params = new URLSearchParams()
    if (screen === 'priorities') params.set('screen', 'priorities')
    if (lane === 'reviewing') params.set('lane', 'reviewing')
    if (search.trim()) params.set('q', search.trim())
    if (category) params.set('category', category)
    if (selectedId) params.set('submission', selectedId)
    const query = params.toString()
    window.history.replaceState(null, '', `/dashboard${query ? `?${query}` : ''}`)
  }, [category, lane, screen, search, selectedId])

  useEffect(() => {
    writeUrl()
  }, [writeUrl])

  useEffect(() => {
    let cancelled = false
    async function loadAccount() {
      const supabase = createClient()
      const { data: companyData } = await supabase
        .from('companies')
        .select('id, name, slug')
        .limit(1)
        .maybeSingle()
      if (cancelled) return
      if (!companyData) {
        router.replace('/onboarding')
        return
      }
      setCompany(companyData)

      const response = await fetch('/api/priorities')
      if (cancelled) return
      if (!response.ok) {
        setPriorityMessage('Priorities could not be loaded.')
        return
      }
      const result = await response.json() as { priorities: Priority[] }
      setPriorities(result.priorities)
      setPriorityDetails(Object.fromEntries(
        result.priorities.map(priority => [priority.type, priority.details])
      ))
    }
    loadAccount()
    return () => { cancelled = true }
  }, [router])

  const loadInbox = useCallback(async (cursor?: string) => {
    const request = ++inboxRequest.current
    if (!cursor) {
      inboxAbort.current?.abort()
      inboxAbort.current = new AbortController()
    }
    const controller = cursor ? new AbortController() : inboxAbort.current
    setInboxLoading(true)
    setInboxError('')

    const params = new URLSearchParams({ limit: '20', status: lane })
    if (cursor) params.set('cursor', cursor)
    if (search.trim()) params.set('search', search.trim())
    if (category) params.set('category', category)

    try {
      const response = await fetch(`/api/inbox?${params}`, { signal: controller?.signal })
      if (response.status === 401) {
        router.replace('/login?next=/dashboard')
        return
      }
      if (!response.ok) throw new Error('load_failed')
      const result = await response.json() as {
        items: InboxItem[]
        nextCursor: string | null
        unreadCount: number
      }
      if (request !== inboxRequest.current) return

      setItems(previous => {
        const source = cursor ? [...previous, ...result.items] : result.items
        return [...new Map(source.map(item => [item.id, item])).values()]
      })
      setSelectedId(current => {
        if (cursor) return current || (isMobile ? null : result.items[0]?.id || null)
        if (current && result.items.some(item => item.id === current)) return current
        if (isMobile) return null
        return result.items[0]?.id || null
      })
      if (!cursor && result.items.length === 0) setDetail(null)
      setNextCursor(result.nextCursor)
      setUnreadCount(result.unreadCount)
    } catch (error) {
      if ((error as Error).name !== 'AbortError' && request === inboxRequest.current) {
        setInboxError('The queue could not be loaded.')
      }
    } finally {
      if (request === inboxRequest.current) setInboxLoading(false)
    }
  }, [category, isMobile, lane, router, search])

  useEffect(() => {
    const timer = window.setTimeout(() => loadInbox(), 220)
    return () => window.clearTimeout(timer)
  }, [loadInbox])

  const loadDetail = useCallback(async (id: string) => {
    detailAbort.current?.abort()
    const controller = new AbortController()
    detailAbort.current = controller
    const request = ++detailRequest.current
    setDetailError('')
    setActionError('')
    try {
      const response = await fetch(`/api/inbox/${id}`, { signal: controller.signal })
      if (!response.ok) throw new Error('detail_failed')
      const result = await response.json() as DetailResponse
      if (request !== detailRequest.current || id !== result.submission.id) return
      setDetail(result)
      setDraftSubject(result.draft?.subject || '')
      setDraftBody(result.draft?.body || '')
      setDraftState('')
    } catch (error) {
      if ((error as Error).name !== 'AbortError' && request === detailRequest.current) {
        setDetailError('This request could not be loaded.')
      }
    }
  }, [])

  useEffect(() => {
    if (!selectedId) return
    const id = selectedId
    detailAbort.current?.abort()
    const controller = new AbortController()
    detailAbort.current = controller
    const request = ++detailRequest.current
    fetch(`/api/inbox/${id}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('detail_failed')
        return response.json() as Promise<DetailResponse>
      })
      .then(result => {
        if (request !== detailRequest.current || id !== result.submission.id) return
        setDetail(result)
        setDraftSubject(result.draft?.subject || '')
        setDraftBody(result.draft?.body || '')
        setDraftState('')
      })
      .catch(error => {
        if ((error as Error).name !== 'AbortError' && request === detailRequest.current) {
          setDetailError('This request could not be loaded.')
        }
      })
    return () => controller.abort()
  }, [selectedId])

  function selectItem(id: string) {
    setSelectedId(id)
    setDetail(null)
    setDetailError('')
    setRankOpen(false)
    setAdjustOpen(false)
    setAssistOpen(false)
    setMoreOpen(false)
    setDraftOpen(false)
    if (isMobile) window.scrollTo({ top: 0 })
  }

  function selectAdjacent(direction: 1 | -1) {
    if (!items.length) return
    const index = Math.max(0, items.findIndex(item => item.id === selectedId))
    const next = items[Math.min(items.length - 1, Math.max(0, index + direction))]
    if (next) selectItem(next.id)
  }

  function showUndo(state: UndoState) {
    if (undoTimer.current) window.clearTimeout(undoTimer.current)
    setUndo(state)
    undoTimer.current = window.setTimeout(() => setUndo(null), 8000)
  }

  async function setStatus(id: string, nextStatus: string, previousStatus: string) {
    setStatusPendingId(id)
    setActionError('')
    const response = await fetch(`/api/inbox/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    })
    if (!response.ok) {
      const result = await response.json().catch(() => null) as { error?: string } | null
      setActionError(result?.error || 'The decision could not be saved.')
      setStatusPendingId(null)
      return false
    }
    const item = items.find(current => current.id === id)
    const remaining = items.filter(current => current.id !== id)
    setItems(remaining)
    setUnreadCount(current => Math.max(0, current - (item?.read_at ? 0 : 1)))
    const next = remaining[0] || null
    setSelectedId(isMobile ? null : next?.id || null)
    setDetail(null)
    showUndo({
      id,
      previousStatus,
      nextStatus,
      name: item?.name || 'Request',
    })
    setStatusPendingId(null)
    return true
  }

  async function undoDecision() {
    if (!undo) return
    const restoring = undo
    setUndo(null)
    const response = await fetch(`/api/inbox/${restoring.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: restoring.previousStatus }),
    })
    if (!response.ok) {
      setActionError('Undo failed. Refresh the queue to see the saved state.')
      return
    }
    await loadInbox()
    setSelectedId(restoring.id)
  }

  async function saveScoreOverride() {
    if (!selectedId) return
    const id = selectedId
    const total = Number(overrideTotal)
    if (!Number.isFinite(total) || total < 0 || total > 100 || overrideReason.trim().length < 3) {
      setActionError('Enter a value from 0 to 100 and a short reason.')
      return
    }
    setScoreSaving(true)
    const response = await fetch(`/api/inbox/${id}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total, reason: overrideReason }),
    })
    if (!response.ok) {
      setActionError('The ranking adjustment could not be saved.')
      setScoreSaving(false)
      return
    }
    const result = await response.json() as {
      score: { overridden_total: number; override_reason: string }
    }
    if (selectedId === id) {
      setDetail(current => current?.score
        ? { ...current, score: { ...current.score, ...result.score } }
        : current)
      setItems(current => current.map(item =>
        item.id === id ? { ...item, overridden_total: result.score.overridden_total } : item))
      setOverrideTotal('')
      setOverrideReason('')
      setAdjustOpen(false)
    }
    setScoreSaving(false)
  }

  async function addNote() {
    if (!selectedId || !note.trim()) return
    const id = selectedId
    const body = note.trim()
    setNoteSaving(true)
    const response = await fetch(`/api/inbox/${id}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    })
    if (!response.ok) {
      setActionError('The note could not be saved. Your text is still here.')
      setNoteSaving(false)
      return
    }
    const result = await response.json() as { note: SubmissionNote }
    if (selectedId === id) {
      setDetail(current => current ? { ...current, notes: [...current.notes, result.note] } : current)
      setItems(current => current.map(item =>
        item.id === id ? { ...item, note_count: item.note_count + 1 } : item))
      setNote('')
    }
    setNoteSaving(false)
  }

  async function openDraft() {
    if (!selectedId) return
    const id = selectedId
    setDraftOpen(true)
    if (detail?.draft) return
    setDraftSaving(true)
    setDraftState('Preparing…')
    const response = await fetch(`/api/inbox/${id}/draft`, { method: 'POST' })
    const result = await response.json().catch(() => null) as {
      error?: string
      draft?: NonNullable<DetailResponse['draft']>
    } | null
    if (!response.ok || !result?.draft) {
      setDraftState(result?.error || 'Draft could not be prepared.')
      setDraftSaving(false)
      return
    }
    if (selectedId === id) {
      setDetail(current => current ? { ...current, draft: result.draft || null } : current)
      setDraftSubject(result.draft.subject)
      setDraftBody(result.draft.body)
      setDraftState('Saved')
    }
    setDraftSaving(false)
  }

  async function saveDraft() {
    if (!selectedId || !detail?.draft) return
    const id = selectedId
    setDraftSaving(true)
    setDraftState('Saving…')
    const response = await fetch(`/api/inbox/${id}/draft`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: draftSubject, body: draftBody, action: 'save' }),
    })
    const result = await response.json().catch(() => null) as {
      error?: string
      draft?: NonNullable<DetailResponse['draft']>
    } | null
    if (!response.ok || !result?.draft) {
      setDraftState(result?.error || 'Save failed. Your text is still here.')
      setDraftSaving(false)
      return
    }
    if (selectedId === id) {
      setDetail(current => current ? { ...current, draft: result.draft || null } : current)
      setDraftState(`Saved ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`)
    }
    setDraftSaving(false)
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(`Subject: ${draftSubject}\n\n${draftBody}`)
      setDraftState('Copied. Nothing was sent.')
    } catch {
      setDraftState('Copy failed. Select the text and copy it manually.')
    }
  }

  function togglePriority(type: string) {
    setPriorities(current => current.some(priority => priority.type === type)
      ? current.filter(priority => priority.type !== type)
      : [...current, { id: type, type, details: priorityDetails[type] || '' }])
  }

  async function savePriorities() {
    setPrioritySaving(true)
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
      setPrioritySaving(false)
      return
    }
    setPriorities(result.priorities)
    setPriorityMessage('Priorities saved. Existing rankings may need to be refreshed.')
    setPrioritySaving(false)
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return
      if (screen !== 'review') return
      if (event.key === 'j' || event.key === 'ArrowDown') {
        event.preventDefault()
        selectAdjacent(1)
      } else if (event.key === 'k' || event.key === 'ArrowUp') {
        event.preventDefault()
        selectAdjacent(-1)
      } else if (event.key === '/') {
        event.preventDefault()
        setSearchOpen(true)
        window.setTimeout(() => searchRef.current?.focus())
      } else if (event.key === '1' && detail?.submission.status === 'new') {
        setStatus(detail.submission.id, 'reviewing', 'new')
      } else if (event.key === '3' && detail?.submission.status === 'new') {
        setStatus(detail.submission.id, 'dismissed', 'new')
      } else if (event.key.toLowerCase() === 'n') {
        setMoreOpen(true)
        window.setTimeout(() => noteRef.current?.focus())
      } else if (event.key.toLowerCase() === 'd' && detail?.submission.status === 'reviewing') {
        openDraft()
      } else if (event.key === 'Escape') {
        if (draftOpen) setDraftOpen(false)
        else if (isMobile && selectedId) setSelectedId(null)
        else if (searchOpen) setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const initials = company?.name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'P'

  // The list already arrives ranked, so the first unread row is the highest
  // ranked thing still waiting on you. It is the only row allowed to go red.
  const nextUpId = items.find(item => !item.read_at)?.id

  return (
    <main className={`review-shell${isMobile && selectedId ? ' mobile-detail' : ''}`}>
      <header className="review-appbar">
        <Link href="/" className="review-brand" aria-label="Prodizzy home">
          <Image src="/logo.png" alt="" width={107} height={32} />
        </Link>
        <nav className="review-primary-nav" aria-label="Workspace">
          <button
            className={screen === 'review' ? 'active' : ''}
            onClick={() => setScreen('review')}
            aria-current={screen === 'review' ? 'page' : undefined}
          >
            Review <span>{unreadCount}</span>
          </button>
          <button
            className={screen === 'priorities' ? 'active' : ''}
            onClick={() => setScreen('priorities')}
            aria-current={screen === 'priorities' ? 'page' : undefined}
          >
            Priorities
          </button>
        </nav>
        <div className="review-app-actions">
          {screen === 'review' && (
            <button
              className="review-icon-button"
              onClick={() => {
                setSearchOpen(current => !current)
                window.setTimeout(() => searchRef.current?.focus())
              }}
              aria-label="Search requests"
            >
              <SearchIcon />
            </button>
          )}
          {company && <Link href={`/${company.slug}`} className="review-public-link">Public page</Link>}
          <Link href="/account" className="review-avatar" aria-label="Account settings">{initials}</Link>
        </div>
      </header>

      {screen === 'priorities' ? (
        <PriorityScreen
          priorities={priorities}
          details={priorityDetails}
          message={priorityMessage}
          saving={prioritySaving}
          onToggle={togglePriority}
          onDetails={setPriorityDetails}
          onSave={savePriorities}
        />
      ) : (
        <div className="review-workspace">
          <section className="review-queue" aria-label="Review queue" aria-busy={inboxLoading}>
            <div className="review-toolbar">
              <div className="review-lanes" aria-label="Queue state">
                <button className={lane === 'new' ? 'active' : ''} onClick={() => setLane('new')}>
                  To decide
                </button>
                <button className={lane === 'reviewing' ? 'active' : ''} onClick={() => setLane('reviewing')}>
                  In progress
                </button>
              </div>
              <button
                className={`review-filter-button${category ? ' active' : ''}`}
                onClick={() => setFilterOpen(current => !current)}
                aria-expanded={filterOpen}
              >
                Filter
              </button>
              {filterOpen && (
                <div className="review-filter-popover">
                  <label htmlFor="review-category">Category</label>
                  <select id="review-category" value={category} onChange={event => setCategory(event.target.value)}>
                    <option value="">All categories</option>
                    {CATEGORY_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
                  </select>
                  {category && <button onClick={() => setCategory('')}>Clear filter</button>}
                </div>
              )}
            </div>

            {searchOpen && (
              <div className="review-search">
                <SearchIcon />
                <input
                  ref={searchRef}
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search name, company, or request"
                  aria-label="Search requests"
                />
                {(search || searchOpen) && (
                  <button
                    onClick={() => {
                      setSearch('')
                      setSearchOpen(false)
                    }}
                    aria-label="Close search"
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            {inboxError && (
              <div className="review-inline-error" role="alert">
                <span>{inboxError}</span>
                <button onClick={() => loadInbox()}>Retry</button>
              </div>
            )}

            <div className="review-list">
              {inboxLoading && items.length === 0 && <QueueSkeleton />}
              {!inboxLoading && !inboxError && items.length === 0 && (
                <div className="review-empty">
                  <h2>{search || category ? 'No requests match' : lane === 'new' ? 'You’re caught up' : 'Nothing in progress'}</h2>
                  <p>
                    {search || category
                      ? 'Clear search or filters to see the full queue.'
                      : lane === 'new'
                        ? 'New requests will appear here when they arrive.'
                        : 'Pursued requests will stay here until they are handled.'}
                  </p>
                  {(search || category) && <button onClick={() => { setSearch(''); setCategory('') }}>Clear filters</button>}
                </div>
              )}
              {items.map(item => {
                const total = item.overridden_total ?? item.score_total
                return (
                  <button
                    key={item.id}
                    className={`review-row${selectedId === item.id ? ' selected' : ''}`}
                    onClick={() => selectItem(item.id)}
                    aria-current={selectedId === item.id ? 'true' : undefined}
                  >
                    <span
                      className={`review-unread${item.read_at ? '' : ' active'}${item.id === nextUpId ? ' next' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="review-row-main">
                      <span className="review-row-title">
                        <strong>{item.name}</strong>
                        <span>· {item.company}</span>
                      </span>
                      <span className="review-row-request">{item.category} · {item.why}</span>
                    </span>
                    <span className="review-row-side">
                      <span className="review-row-meta">
                        {item.note_count > 0 && <small>{item.note_count} note{item.note_count === 1 ? '' : 's'}</small>}
                        <time dateTime={item.created_at} title={formatExact(item.created_at)}>{relativeTime(item.created_at)}</time>
                        <span className={`review-row-total${total === null ? ' unranked' : ''}`}>
                          {total === null ? '--' : total}
                        </span>
                      </span>
                      <ScoreBar components={item.score_components} total={total} />
                    </span>
                    <span className="sr-only">
                      {item.read_at ? 'Read' : 'Unread'}, {item.status}
                    </span>
                  </button>
                )
              })}
              {nextCursor && (
                <button className="review-load-more" onClick={() => loadInbox(nextCursor)} disabled={inboxLoading}>
                  {inboxLoading ? 'Loading…' : 'Load more'}
                </button>
              )}
            </div>
          </section>

          <section className="review-detail" aria-label="Request detail" aria-busy={detailPending}>
            {isMobile && selectedId && (
              <button className="review-mobile-back" onClick={() => setSelectedId(null)}>
                <span aria-hidden="true">←</span> Back to review
              </button>
            )}
            {detailError ? (
              <div className="review-detail-state" role="alert">
                <h2>Request unavailable</h2>
                <p>{detailError}</p>
                {selectedId && <button onClick={() => loadDetail(selectedId)}>Retry</button>}
              </div>
            ) : detailPending ? (
              <DetailSkeleton />
            ) : !detail ? (
              <div className="review-detail-state">
                <h2>Select a request</h2>
                <p>Read the original message, then decide whether to pursue it.</p>
              </div>
            ) : (
              <article className="review-dossier">
                <header className="review-identity">
                  <div>
                    <p>{detail.submission.category} · received <time dateTime={detail.submission.created_at}>{relativeTime(detail.submission.created_at)} ago</time></p>
                    <h1>{detail.submission.name}</h1>
                    <span>{detail.submission.company}</span>
                  </div>
                  <span className={`review-state ${detail.submission.status}`}>
                    {detail.submission.status === 'new' ? 'New' : detail.submission.status === 'reviewing' ? 'In progress' : detail.submission.status}
                  </span>
                </header>

                {(detail.submission.linkedin || detail.submission.website) && (
                  <div className="review-contact-links">
                    {detail.submission.linkedin && (
                      <a href={detail.submission.linkedin.includes('://') ? detail.submission.linkedin : `https://${detail.submission.linkedin}`} target="_blank" rel="noreferrer">
                        <LinkedInIcon /> LinkedIn
                      </a>
                    )}
                    {detail.submission.website && (
                      <a href={detail.submission.website.includes('://') ? detail.submission.website : `https://${detail.submission.website}`} target="_blank" rel="noreferrer">
                        <GlobeIcon /> Website
                      </a>
                    )}
                  </div>
                )}

                <section className="review-source" aria-labelledby="request-title">
                  <div>
                    <h2 id="request-title">What they want</h2>
                    <p>{detail.submission.why}</p>
                  </div>
                  <div>
                    <h2>Why they believe it fits</h2>
                    <p>{detail.submission.relevant}</p>
                  </div>
                  <div className="review-priority-context">
                    <span>Matched priority</span>
                    <strong>{CATEGORY_PRIORITY[detail.submission.category] || 'Manual review'}</strong>
                    <p>{detail.score?.reasons[0] || 'No direct priority match was found.'}</p>
                  </div>
                </section>

                {actionError && <div className="review-action-error" role="alert">{actionError}</div>}

                <div className="review-disclosures">
                  {detail.score && (
                    <details open={rankOpen} onToggle={event => setRankOpen(event.currentTarget.open)}>
                      <summary>
                        <span>
                          <strong className={`review-match review-match-${matchTone(detail.score.overridden_total ?? detail.score.total)}`}>
                            {matchTier(detail.score.overridden_total ?? detail.score.total) || 'Low match'}
                          </strong>
                          <small>{CATEGORY_PRIORITY[detail.submission.category] || 'No mapped priority'} · {detail.score.reasons.length} reasons</small>
                        </span>
                        <span>Why ranked here</span>
                      </summary>
                      <div className="review-disclosure-body">
                        <div className="review-score-line">
                          <span>Rule estimate</span>
                          <strong>{detail.score.total} / 100</strong>
                        </div>
                        {detail.score.overridden_total !== null && (
                          <div className="review-score-line">
                            <span>Founder adjustment</span>
                            <strong>{detail.score.overridden_total} / 100</strong>
                          </div>
                        )}
                        <ScoreBar
                          components={detail.score.components}
                          total={detail.score.overridden_total ?? detail.score.total}
                          size="detail"
                        />
                        <ul>{detail.score.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
                        {detail.score.override_reason && <p>Founder note: {detail.score.override_reason}</p>}
                        <button className="review-text-action" onClick={() => setAdjustOpen(current => !current)}>
                          {adjustOpen ? 'Cancel adjustment' : 'Adjust ranking'}
                        </button>
                        {adjustOpen && (
                          <div className="review-adjust-form">
                            <label>
                              New value
                              <input type="number" min="0" max="100" value={overrideTotal} onChange={event => setOverrideTotal(event.target.value)} />
                            </label>
                            <label>
                              Reason
                              <input value={overrideReason} onChange={event => setOverrideReason(event.target.value)} maxLength={500} />
                            </label>
                            <button onClick={saveScoreOverride} disabled={scoreSaving}>
                              {scoreSaving ? 'Saving…' : 'Save adjustment'}
                            </button>
                          </div>
                        )}
                      </div>
                    </details>
                  )}

                  {detail.enrichment && (
                    <details open={assistOpen} onToggle={event => setAssistOpen(event.currentTarget.open)}>
                      <summary>
                        <span>
                          <strong>Optional summary</strong>
                          <small>Generated assistance · does not change rank</small>
                        </span>
                        <span>{assistOpen ? 'Hide' : 'Summarize request'}</span>
                      </summary>
                      <div className="review-disclosure-body">
                        <p>{detail.enrichment.summary}</p>
                        <ul>{detail.enrichment.relevance_reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
                        <p className="review-boundary">Check every claim against the original request.</p>
                      </div>
                    </details>
                  )}

                  <details open={moreOpen} onToggle={event => setMoreOpen(event.currentTarget.open)}>
                    <summary>
                      <span>
                        <strong>Notes and history</strong>
                        <small>{detail.notes.length} note{detail.notes.length === 1 ? '' : 's'} · {detail.events.length} events</small>
                      </span>
                      <span>More</span>
                    </summary>
                    <div className="review-disclosure-body">
                      <section className="review-notes" aria-labelledby="notes-title">
                        <h2 id="notes-title">Private notes</h2>
                        {detail.notes.map(savedNote => (
                          <div key={savedNote.id}>
                            <p>{savedNote.body}</p>
                            <time dateTime={savedNote.created_at}>{formatExact(savedNote.created_at)}</time>
                          </div>
                        ))}
                        <label htmlFor="review-note">Add a note</label>
                        <textarea
                          id="review-note"
                          ref={noteRef}
                          value={note}
                          onChange={event => setNote(event.target.value)}
                          maxLength={2000}
                        />
                        <button onClick={addNote} disabled={noteSaving || !note.trim()}>
                          {noteSaving ? 'Saving…' : 'Save note'}
                        </button>
                      </section>
                      <section className="review-history" aria-labelledby="history-title">
                        <h2 id="history-title">History</h2>
                        {detail.events.map(event => (
                          <div key={event.id}>
                            <span>{eventLabel(event)}</span>
                            <time dateTime={event.created_at}>{formatExact(event.created_at)}</time>
                          </div>
                        ))}
                      </section>
                    </div>
                  </details>
                </div>

                {detail.submission.status === 'reviewing' && (
                  <button className="review-prepare-reply" onClick={openDraft}>
                    Prepare reply
                  </button>
                )}

                <footer className="review-decision-bar">
                  {detail.submission.status === 'new' ? (
                    <>
                      <button
                        className="review-pass"
                        onClick={() => setStatus(detail.submission.id, 'dismissed', 'new')}
                        disabled={statusPendingId === detail.submission.id}
                      >
                        Pass <kbd>3</kbd>
                      </button>
                      <button
                        className="review-pursue"
                        onClick={() => setStatus(detail.submission.id, 'reviewing', 'new')}
                        disabled={statusPendingId === detail.submission.id}
                      >
                        Pursue <kbd>1</kbd>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="review-pass"
                        onClick={() => setStatus(detail.submission.id, 'new', 'reviewing')}
                        disabled={statusPendingId === detail.submission.id}
                      >
                        Return to review
                      </button>
                      <button
                        className="review-pursue"
                        onClick={() => setStatus(detail.submission.id, 'actioned', 'reviewing')}
                        disabled={statusPendingId === detail.submission.id}
                      >
                        Mark handled
                      </button>
                    </>
                  )}
                </footer>
              </article>
            )}
          </section>
        </div>
      )}

      {draftOpen && detail && (
        <div className="review-sheet-backdrop" onMouseDown={event => {
          if (event.currentTarget === event.target) setDraftOpen(false)
        }}>
          <aside className="review-draft-sheet" aria-label="Reply draft">
            <header>
              <div>
                <span>Reply to {detail.submission.name}</span>
                <h2>Prepare reply</h2>
              </div>
              <button onClick={() => setDraftOpen(false)} aria-label="Close reply draft">×</button>
            </header>
            <p className="review-draft-boundary">
              {detail.draft?.source === 'ai' ? 'Assisted draft' : 'Template draft'} · Copying does not send.
            </p>
            {detail.draft ? (
              <>
                <label>
                  Subject
                  <input value={draftSubject} onChange={event => { setDraftSubject(event.target.value); setDraftState('Unsaved') }} maxLength={200} />
                </label>
                <label>
                  Message
                  <textarea value={draftBody} onChange={event => { setDraftBody(event.target.value); setDraftState('Unsaved') }} maxLength={5000} />
                </label>
                <div className="review-draft-footer">
                  <span role="status">{draftState}</span>
                  <div>
                    <button onClick={saveDraft} disabled={draftSaving}>Save</button>
                    <button className="primary" onClick={copyDraft}>Copy reply</button>
                  </div>
                </div>
              </>
            ) : (
              <div className="review-sheet-loading">{draftState || 'Preparing draft…'}</div>
            )}
          </aside>
        </div>
      )}

      {undo && (
        <div className="review-undo" role="status">
          <span>{undo.name} moved out of this queue.</span>
          <button onClick={undoDecision}>Undo</button>
        </div>
      )}
    </main>
  )
}

function PriorityScreen({
  priorities,
  details,
  message,
  saving,
  onToggle,
  onDetails,
  onSave,
}: {
  priorities: Priority[]
  details: Record<string, string>
  message: string
  saving: boolean
  onToggle: (type: string) => void
  onDetails: React.Dispatch<React.SetStateAction<Record<string, string>>>
  onSave: () => void
}) {
  return (
    <section className="review-priorities">
      <header>
        <p>Ranking inputs</p>
        <h1>What matters now?</h1>
        <span>Choose the priorities that should shape the review queue.</span>
      </header>
      <div>
        {PRIORITY_OPTIONS.map(option => {
          const active = priorities.some(priority => priority.type === option.type)
          return (
            <article key={option.type} className={active ? 'active' : ''}>
              <button onClick={() => onToggle(option.type)} aria-pressed={active}>
                <span aria-hidden="true">{active ? '✓' : ''}</span>
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.description}</small>
                </span>
              </button>
              {active && (
                <label>
                  What specifically matters?
                  <input
                    value={details[option.type] || ''}
                    onChange={event => onDetails(current => ({
                      ...current,
                      [option.type]: event.target.value,
                    }))}
                    maxLength={500}
                  />
                </label>
              )}
            </article>
          )
        })}
      </div>
      <footer>
        <button onClick={onSave} disabled={saving || priorities.length === 0}>
          {saving ? 'Saving…' : 'Save priorities'}
        </button>
        {message && <span role="status">{message}</span>}
      </footer>
    </section>
  )
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
      <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 10L13.2 13.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function LinkedInIcon() {
  return (
    <svg className="review-linkedin-icon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M6.5 8.25H3V21h3.5V8.25ZM4.75 3A2.03 2.03 0 1 0 4.75 7.06 2.03 2.03 0 0 0 4.75 3ZM21 13.7c0-3.84-2.05-5.63-4.78-5.63a4.13 4.13 0 0 0-3.72 2.04V8.25H9V21h3.5v-6.32c0-1.67.32-3.29 2.39-3.29 2.04 0 2.06 1.91 2.06 3.4V21H21v-7.3Z" />
    </svg>
  )
}

function GlobeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.8 12h16.4M12 3.5c2.1 2.32 3.2 5.15 3.2 8.5s-1.1 6.18-3.2 8.5c-2.1-2.32-3.2-5.15-3.2-8.5S9.9 5.82 12 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function QueueSkeleton() {
  return (
    <div className="review-skeleton-list" aria-label="Loading requests">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index}><span /><span /><span /></div>
      ))}
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="review-detail-skeleton" aria-label="Loading request">
      <span /><span /><span /><span /><span />
    </div>
  )
}
