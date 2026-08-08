import assert from 'node:assert/strict'
import test from 'node:test'
import { buildEnrichmentInput, validateEnrichment } from '../src/lib/ai/enrichment'

const valid = {
  summary: 'An investor asking about the current seed round.',
  relevanceReasons: ['Matches the active fundraising priority.'],
  riskFlags: [],
  suggestedAction: 'reply',
  confidence: 0.84,
}

test('accepts a bounded structured enrichment', () => {
  assert.deepEqual(validateEnrichment(valid), valid)
})

test('rejects unsupported actions and confidence', () => {
  assert.equal(validateEnrichment({ ...valid, suggestedAction: 'send_money' }), null)
  assert.equal(validateEnrichment({ ...valid, confidence: 2 }), null)
})

test('rejects malformed lists and oversized summaries', () => {
  assert.equal(validateEnrichment({ ...valid, relevanceReasons: 'because' }), null)
  assert.equal(validateEnrichment({ ...valid, summary: 'x'.repeat(1001) }), null)
})

test('builds a model input without contact links or names', () => {
  const input = buildEnrichmentInput({
    category: 'Investor',
    why: 'Discuss the seed round.',
    relevant: 'Invests in developer tools.',
    priorities: [{ type: 'raise', details: 'Seed investors' }],
    score: { total: 75, components: {}, reasons: ['Category match'] },
  })
  const serialized = JSON.stringify(input)
  assert.equal(serialized.includes('linkedin'), false)
  assert.equal(serialized.includes('website'), false)
  assert.equal(serialized.includes('name'), false)
})
