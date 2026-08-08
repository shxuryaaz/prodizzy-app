import assert from 'node:assert/strict'
import { createServerClient } from '@supabase/ssr'
import { createAdminClient } from '../src/lib/supabase/admin'

async function main() {
  const baseUrl = process.env.E2E_BASE_URL || 'http://localhost:3000'
  const admin = createAdminClient()
  const email = `titan-e2e-${Date.now()}@example.com`
  const password = `Aa!${Date.now()}long`
  let userId = ''

  try {
    const { data: user, error: userError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (userError) throw userError
    userId = user.user.id

    const slug = `titan-e2e-${Date.now()}`
    const { data: company, error: companyError } = await admin
      .from('companies')
      .insert({ owner_id: userId, name: 'Titan E2E', stage: 'Seed', slug })
      .select('id')
      .single()
    if (companyError) throw companyError
    await admin.from('priorities').insert({
      company_id: company.id,
      type: 'raise',
      details: 'Seed investors focused on developer tools',
    })

    const submissionResponse = await fetch(`${baseUrl}/api/public/${slug}/submissions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '192.0.2.55',
      },
      body: JSON.stringify({
        name: 'Maya Chen',
        company: 'Signal Ventures',
        linkedin: 'linkedin.com/in/maya',
        website: 'signal.example',
        category: 'Investor',
        why: 'I want to discuss the seed round and learn more about the product roadmap.',
        relevant: 'I invest in developer tools and support technical founders through later rounds.',
      }),
    })
    assert.equal(submissionResponse.status, 201)
    const submission = await submissionResponse.json() as { id: string }

    const cookies: Record<string, string> = {}
    const auth = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll: () => Object.entries(cookies).map(([name, value]) => ({ name, value })),
          setAll: values => values.forEach(value => { cookies[value.name] = value.value }),
        },
      }
    )
    const { error: signInError } = await auth.auth.signInWithPassword({ email, password })
    if (signInError) throw signInError
    const headers = {
      'Content-Type': 'application/json',
      Cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join('; '),
    }

    const inboxResponse = await fetch(`${baseUrl}/api/inbox`, { headers })
    const inbox = await inboxResponse.json() as { items: { id: string; score_total: number }[] }
    assert.equal(inboxResponse.status, 200)
    assert.equal(inbox.items[0].id, submission.id)
    assert.ok(inbox.items[0].score_total >= 40)

    const createDraftResponse = await fetch(
      `${baseUrl}/api/inbox/${submission.id}/draft`,
      { method: 'POST', headers }
    )
    const createdDraft = await createDraftResponse.json() as {
      draft: { subject: string; body: string }
    }
    assert.equal(createDraftResponse.status, 201)

    const approveResponse = await fetch(`${baseUrl}/api/inbox/${submission.id}/draft`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        subject: createdDraft.draft.subject,
        body: `${createdDraft.draft.body}\n\nTitan QA`,
        action: 'approve',
      }),
    })
    assert.equal(approveResponse.status, 200)

    const detailResponse = await fetch(`${baseUrl}/api/inbox/${submission.id}`, { headers })
    const detail = await detailResponse.json() as {
      draft: { status: string }
      events: { event_type: string }[]
    }
    assert.equal(detail.draft.status, 'approved')
    assert.ok(detail.events.some(event => event.event_type === 'draft_approved'))

    const deleteResponse = await fetch(`${baseUrl}/api/account`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ confirmation: 'DELETE' }),
    })
    assert.equal(deleteResponse.status, 200)
    userId = ''

    console.log('E2E smoke passed: intake, score, inbox, draft approval, account deletion.')
  } finally {
    if (userId) await admin.auth.admin.deleteUser(userId)
  }
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
