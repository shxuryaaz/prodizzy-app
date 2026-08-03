import assert from 'node:assert/strict'
import test from 'node:test'
import { validateSubmission } from '../src/lib/submissions'

const valid = {
  name: 'Alex Founder',
  company: 'Acme',
  linkedin: 'linkedin.com/in/alex',
  website: 'https://acme.example',
  category: 'Investor',
  why: 'I would like to discuss your current round.',
  relevant: 'I invest in companies at this exact stage.',
}

test('accepts and trims a valid submission', () => {
  const result = validateSubmission({ ...valid, name: '  Alex Founder  ' })
  assert.equal(result.ok, true)
  if (result.ok) assert.equal(result.value.name, 'Alex Founder')
})

test('rejects unknown categories', () => {
  const result = validateSubmission({ ...valid, category: 'Spam' })
  assert.deepEqual(result, { ok: false, error: 'Choose a valid category.' })
})

test('rejects short submission context', () => {
  const result = validateSubmission({ ...valid, why: 'hello' })
  assert.equal(result.ok, false)
})

test('accepts blank optional URLs and rejects invalid ones', () => {
  assert.equal(validateSubmission({ ...valid, linkedin: '', website: '' }).ok, true)
  assert.equal(validateSubmission({ ...valid, website: 'not a url' }).ok, false)
})

test('rejects non-object payloads', () => {
  assert.deepEqual(validateSubmission(null), { ok: false, error: 'Invalid submission.' })
})
