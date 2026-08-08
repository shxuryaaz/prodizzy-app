import assert from 'node:assert/strict'
import test from 'node:test'
import { RUBRIC_VERSION, scoreSubmission } from '../src/lib/scoring'

const priorities = [
  { type: 'raise', details: 'Seed investors focused on developer tools' },
  { type: 'cust', details: 'Design partners with technical engineering teams' },
]

test('scores a detailed category match as high priority', () => {
  const score = scoreSubmission({
    category: 'Investor',
    why: 'I want to discuss the seed round for your developer tools company and learn about the roadmap.',
    relevant: 'I invest in developer tools at seed stage and have supported technical founders through later rounds.',
    linkedin: 'https://linkedin.com/in/investor',
    website: 'https://fund.example',
  }, priorities)

  assert.equal(score.band, 'high')
  assert.ok(score.total >= 70)
  assert.equal(score.components.categoryMatch, 45)
  assert.equal(score.rubricVersion, RUBRIC_VERSION)
})

test('keeps an unmatched sparse submission low', () => {
  const score = scoreSubmission({
    category: 'Other',
    why: 'I have a general question.',
    relevant: 'There may be some relevance here.',
    linkedin: '',
    website: '',
  }, priorities)

  assert.equal(score.band, 'low')
  assert.equal(score.components.categoryMatch, 0)
  assert.ok(score.total < 40)
})

test('is deterministic for identical inputs and rubric', () => {
  const input = {
    category: 'Partner',
    why: 'We want a technical product integration.',
    relevant: 'Our engineering teams use adjacent tools.',
    linkedin: '',
    website: 'https://partner.example',
  }
  assert.deepEqual(scoreSubmission(input, priorities), scoreSubmission(input, priorities))
})
