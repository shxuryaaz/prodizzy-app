import assert from 'node:assert/strict'
import test from 'node:test'
import { buildReplyDraft } from '../src/lib/drafts'

test('builds a safe template draft without AI', () => {
  const draft = buildReplyDraft({
    recipientName: 'Maya Chen',
    recipientCompany: 'Signal Ventures',
    category: 'Investor',
    founderCompany: 'Northstar Labs',
  })

  assert.equal(draft.subject, 'Re: Your note to Northstar Labs')
  assert.match(draft.body, /^Hi Maya,/)
  assert.equal(draft.body.includes('has been sent'), false)
  assert.equal(draft.source, 'template')
})

test('uses enrichment evidence without claiming to send', () => {
  const draft = buildReplyDraft({
    recipientName: 'Jon Bell',
    recipientCompany: 'Orbit',
    category: 'Partner',
    founderCompany: 'Northstar Labs',
    enrichment: {
      summary: 'A possible integration.',
      relevanceReasons: ['Matches the partnerships priority.'],
    },
  })

  assert.equal(draft.source, 'ai')
  assert.match(draft.body, /matches the partnerships priority/i)
  assert.equal(/sent|scheduled/i.test(draft.body), false)
})
