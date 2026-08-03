'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { getGreeting, formatDate } from '@/lib/utils'

interface Company { id: string; name: string; slug: string; stage: string; website: string | null }
interface Inbound {
  id: string
  name: string
  company: string
  category: string
  why: string
  relevant: string
  status: string
  created_at: string
}

export default function DashboardPage() {
  const router = useRouter()
  const [company, setCompany] = useState<Company | null>(null)
  const [inbound, setInbound] = useState<Inbound[]>([])
  const [loaded, setLoaded] = useState(false)
  const [expandedCard, setExpandedCard] = useState<string | null>(null)
  const [doneActions, setDoneActions] = useState<Record<string, string>>({})
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const [nudgeHidden, setNudgeHidden] = useState(false)
  const [copyLabel, setCopyLabel] = useState('Copy link')

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: companyData } = await supabase
        .from('companies')
        .select('id, name, slug, stage, website')
        .limit(1)
        .maybeSingle()

      if (!companyData) {
        router.replace('/onboarding')
        return
      }

      setCompany(companyData)
      const { data: inboundData } = await supabase
        .from('inbound')
        .select('id, name, company, category, why, relevant, status, created_at')
        .eq('company_id', companyData.id)
        .not('status', 'in', '("dismissed","archived")')
        .order('created_at', { ascending: false })

      setInbound(inboundData || [])
      setLoaded(true)
    }
    load()
  }, [router])

  function toggleCard(id: string) {
    setExpandedCard(prev => prev === id ? null : id)
  }

  async function actDone(cardId: string, action: string) {
    const supabase = createClient()
    const status = action === 'Review' ? 'reviewing' : 'actioned'
    const { error } = await supabase.from('inbound').update({ status }).eq('id', cardId)
    if (error) return
    setDoneActions(d => ({ ...d, [cardId + '_' + action]: action }))
    if (status === 'actioned') {
      setTimeout(() => setDismissed(s => { const n = new Set(s); n.add(cardId); return n }), 700)
    }
  }

  async function dismissCard(id: string) {
    const supabase = createClient()
    const { error } = await supabase.from('inbound').update({ status: 'dismissed' }).eq('id', id)
    if (error) return
    setDismissed(s => { const n = new Set(s); n.add(id); return n })
  }

  function copyLink() {
    const slug = company?.slug || ''
    navigator.clipboard?.writeText(`prodizzy.ai/${slug}`)
    setCopyLabel('Copied!')
    setTimeout(() => setCopyLabel('Copy link'), 2000)
  }

  async function signOut() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  if (!loaded) {
    return <div style={{ background: 'var(--bg)', minHeight: '100vh' }} />
  }

  const name = company?.name || 'Founder'
  const slug = company?.slug || ''
  const init = name.trim().split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2) || 'P'
  const greeting = getGreeting()
  const dateStr = formatDate()
  const visibleInbound = inbound.filter(item => !dismissed.has(item.id))

  return (
    <div style={{ background: 'var(--bg)' }}>
      {/* Nav */}
      <div className="nav-outer">
        <div className="nav-inner">
          <Image src="/bgremovedlogo.png" alt="Prodizzy" width={130} height={36}
            style={{ objectFit: 'cover', objectPosition: 'center 48%' }} />
          <div className="nav-dash-links">
            <span className="nav-dash-link active">Dashboard</span>
            <span className="nav-dash-link">
              Inbound <span style={{ marginLeft: 3, background: 'rgba(232,56,42,.1)', color: 'var(--red)', padding: '1px 6px', borderRadius: 100, fontSize: 10, fontWeight: 700 }}>3</span>
            </span>
            <span className="nav-dash-link">Contacts</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Link href={`/${slug}`}>
              <button className="btn-outline" style={{ fontSize: 13, padding: '8px 16px' }}>View your page</button>
            </Link>
            <button className="nav-avatar" onClick={signOut} title="Sign out">{init}</button>
          </div>
        </div>
      </div>

      <div className="dash-canvas">
        {/* Nudge */}
        {!nudgeHidden && (
          <div className="nudge">
            <div className="nudge-text">
              <strong>Share your Prodizzy page</strong> — let investors, candidates, and partners reach you in one place.
            </div>
            <div className="nudge-right">
              <button className="nudge-btn" onClick={copyLink}>{copyLabel}</button>
              <Link href={`/${slug}`}>
                <button className="nudge-btn-ghost">View page</button>
              </Link>
              <button className="nudge-close" onClick={() => setNudgeHidden(true)}>×</button>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="dash-header">
          <div className="dash-greeting">{greeting}, {name}</div>
          <h1 className="grad-head dash-title">Today&apos;s Priorities</h1>
          <div className="dash-meta">{dateStr} · {visibleInbound.length} items need your attention</div>
        </div>

        <div>
          <div className="section-head">
            <span className="section-label">Inbound</span>
            <span className="section-count">{visibleInbound.length}</span>
          </div>
          <div className="p-list">
            {visibleInbound.length === 0 ? (
              <div className="checklist-card">
                <div className="checklist-title">No inbound yet</div>
                <p style={{ color: 'var(--text-60)', fontSize: 14 }}>
                  Share your Prodizzy page. New submissions will appear here.
                </p>
              </div>
            ) : visibleInbound.map(card => (
              <div key={card.id}
                className={`p-card${expandedCard === card.id ? ' expanded' : ''}`}
                onClick={() => toggleCard(card.id)}>
                  <div className="p-stripe low" />
                  <div className="p-body">
                    <div className="p-top">
                      <div className="p-who">
                        <span className="p-name">{card.name}</span>
                        <span className="p-org">· {card.company}</span>
                      </div>
                      <div className="p-top-right">
                        <span className={`p-badge ${card.category.toLowerCase()}`}>{card.category}</span>
                        <span className="p-chevron">
                          <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
                            <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </div>
                    </div>
                    <p className="p-why"><strong>{card.why}</strong> — {card.relevant}</p>
                    <div className="p-expand">
                      <div className="p-expand-inner">
                        <div className="p-actions">
                          {['Mark actioned', 'Review'].map((action, i) => {
                            const key = card.id + '_' + action
                            const isDone = !!doneActions[key]
                            return (
                              <button key={action}
                                className={`p-act-btn ${isDone ? 'done-state' : i === 0 ? 'primary' : 'secondary'}`}
                                onClick={e => { e.stopPropagation(); if (!isDone) actDone(card.id, action) }}
                                disabled={isDone}>
                                {isDone ? `✓ ${doneActions[key]}` : action}
                              </button>
                            )
                          })}
                          <button className="p-act-btn ghost"
                            onClick={e => { e.stopPropagation(); dismissCard(card.id) }}>
                            Dismiss
                          </button>
                        </div>
                        <div className="p-meta">
                          <div className="p-prio">
                            <span className="p-dot low" />{card.status === 'reviewing' ? 'Reviewing' : 'New'}
                          </div>
                          <span>{new Date(card.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
            ))}
          </div>
        </div>

        {/* Checklist */}
        <div className="checklist-card">
          <div className="checklist-title">Setup checklist</div>
          <div className="check-items">
            <div className="check-item done">
              <div className="check-icon done">
                <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                  <path d="M2 5.5l2.5 2.5L9 3" stroke="#16A34A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              Company setup complete
            </div>
            <div className="check-item done">
              <div className="check-icon done">
                <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                  <path d="M2 5.5l2.5 2.5L9 3" stroke="#16A34A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              Priorities set
            </div>
            <Link href={`/${slug}`} style={{ textDecoration: 'none' }}>
              <div className="check-item todo">
                <div className="check-icon todo" />
                Share your Prodizzy page
              </div>
            </Link>
            <div className="check-item todo">
              <div className="check-icon todo" />
              Connect Gmail to surface more
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
