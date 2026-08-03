'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function AccountPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setEmail(data.user?.email || ''))
  }, [])

  async function signOut() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  async function deleteAccount() {
    setDeleting(true)
    setMessage('')
    const response = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation }),
    })
    if (!response.ok) {
      const result = await response.json().catch(() => null) as { error?: string } | null
      setMessage(result?.error || 'Account deletion failed.')
      setDeleting(false)
      return
    }
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <main className="account-shell">
      <nav className="account-nav">
        <Link href="/dashboard">
          <Image src="/bgremovedlogo.png" alt="Prodizzy" width={130} height={36} className="logo-img" />
        </Link>
        <Link href="/dashboard">Back to inbox</Link>
      </nav>
      <div className="account-page">
        <p className="desk-kicker">Account</p>
        <h1>Founder access</h1>
        <p className="account-intro">Manage the account that owns your Prodizzy workspace.</p>

        <section className="account-card">
          <span>Email</span>
          <strong>{email || 'Loading…'}</strong>
          <p>Sign-in links are sent to this address.</p>
          <button className="account-signout" onClick={signOut}>Sign out</button>
        </section>

        <section className="account-card danger">
          <span>Delete account and company</span>
          <h2>This cannot be undone.</h2>
          <p>Deletion removes your account, company, public page, submissions, notes, scores, and drafts.</p>
          <label>
            Type DELETE to confirm
            <input value={confirmation} onChange={event => setConfirmation(event.target.value)} />
          </label>
          <button onClick={deleteAccount} disabled={deleting || confirmation !== 'DELETE'}>
            {deleting ? 'Deleting…' : 'Delete everything'}
          </button>
          {message && <p role="alert">{message}</p>}
        </section>

        <div className="account-legal">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </div>
    </main>
  )
}
