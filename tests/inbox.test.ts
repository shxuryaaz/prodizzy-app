import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeInboxCursor, encodeInboxCursor, normalizePageSize } from '../src/lib/inbox'

test('round-trips a valid inbox cursor', () => {
  const cursor = {
    createdAt: '2026-08-03T12:00:00.000Z',
    id: '1a3e4567-e89b-42d3-a456-426614174000',
    score: 72,
  }
  assert.deepEqual(decodeInboxCursor(encodeInboxCursor(cursor)), cursor)
})

test('rejects malformed cursors', () => {
  assert.equal(decodeInboxCursor('not-base64-json'), null)
  assert.equal(
    decodeInboxCursor(encodeInboxCursor({ createdAt: 'nope', id: 'also-nope', score: null })),
    null
  )
})

test('bounds inbox page size', () => {
  assert.equal(normalizePageSize(null), 20)
  assert.equal(normalizePageSize('0'), 1)
  assert.equal(normalizePageSize('1000'), 49)
  assert.equal(normalizePageSize('12'), 12)
})
