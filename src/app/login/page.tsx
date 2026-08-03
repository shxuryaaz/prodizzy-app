'use client'

import { FormEvent, useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const accessToken = hash.get('access_token')
    const refreshToken = hash.get('refresh_token')
    if (!accessToken || !refreshToken) return

    createClient().auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    }).then(({ error: sessionError }) => {
      if (sessionError) {
        setError('This sign-in link is no longer valid.')
        return
      }
      window.history.replaceState(null, '', '/login')
      router.replace('/dashboard')
      router.refresh()
    })
  }, [router])

  async function signIn(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setError('')

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })

    setSending(false)
    if (error) {
      setError(error.message)
      return
    }
    setSent(true)
  }

  return (
    <main style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div className="nav-outer">
        <div className="nav-inner">
          <Image
            src="/bgremovedlogo.png"
            alt="Prodizzy"
            width={130}
            height={36}
            style={{ objectFit: 'cover', objectPosition: 'center 48%' }}
          />
        </div>
      </div>

      <div className="login-canvas">
        <div className="login-eyebrow">
          <span className="eyebrow-dot" />
          Founder access
        </div>
        <h1 className="grad-head login-headline">Your priorities,<br />in one place.</h1>
        <p className="login-sub">
          Sign in with a secure email link. No password required.
        </p>

        <form className="login-module" onSubmit={signIn}>
          {sent ? (
            <div className="nudge" style={{ textAlign: 'left' }}>
              <div className="nudge-text">
                <strong>Check your inbox.</strong> We sent a sign-in link to {email}.
              </div>
            </div>
          ) : (
            <>
              <input
                className="input"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={event => setEmail(event.target.value)}
              />
              <button className="btn-red" style={{ justifyContent: 'center' }} disabled={sending}>
                {sending ? 'Sending…' : 'Continue with email'}
              </button>
              {error && <p style={{ color: 'var(--red)', fontSize: 13 }}>{error}</p>}
            </>
          )}
        </form>

        <p className="login-terms">
          By continuing, you agree to keep your account and company data secure.
        </p>
      </div>
    </main>
  )
}
