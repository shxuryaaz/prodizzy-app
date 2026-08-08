import assert from 'node:assert/strict'
import test from 'node:test'
import { scoreSubmission } from '../src/lib/scoring'
import { CONTEXT_MAX, CONTEXT_PARTS, FIT_MAX, FIT_PARTS } from '../src/components/score-bar'

// The bar draws segment widths from its own copy of the rubric weights. If
// scoring.ts ever changes a weight, the bar silently lies about the model.
// This is the check that stops that.

const priorities = [{ type: 'raise', details: 'seed investors backing developer tools and workflow software' }]

const maximal = {
  category: 'Investor',
  why: 'I want to lead the seed round for your developer tools workflow company and can move quickly on diligence once we have spoken about the roadmap in detail.',
  // contextDepth needs 80 words across why and relevant before it maxes out.
  relevant: 'I back developer tools and workflow software at seed stage, I have supported technical founders through later rounds, and I can introduce you to design partners who buy software like this today without much trouble. My last three investments were in the same category and two of them have since raised strong follow on rounds from larger funds, so I know the buyers, the pricing objections, and the hiring problems you are about to run into.',
  linkedin: 'https://linkedin.com/in/investor',
  website: 'https://fund.example',
}

test('bar weights still match what scoring.ts can actually award', () => {
  const score = scoreSubmission(maximal, priorities)

  for (const part of [...FIT_PARTS, ...CONTEXT_PARTS]) {
    const awarded = score.components[part.key as keyof typeof score.components]
    assert.equal(awarded, part.max, `${part.key} maxes at ${awarded}, bar draws it as ${part.max}`)
  }
})

test('the two groups add up to the whole score', () => {
  assert.equal(FIT_MAX, FIT_PARTS.reduce((sum, part) => sum + part.max, 0))
  assert.equal(CONTEXT_MAX, CONTEXT_PARTS.reduce((sum, part) => sum + part.max, 0))
  assert.equal(FIT_MAX + CONTEXT_MAX, 100)
})

test('fit outranks context, which is the whole reason they are split', () => {
  // A blunt message from exactly the right person.
  const rightPerson = scoreSubmission(
    { category: 'Investor', why: 'Leading your seed.', relevant: 'Developer tools investor.', linkedin: '', website: '' },
    priorities
  )
  // A thorough message from someone whose category matches no active priority.
  const wrongPerson = scoreSubmission(
    { ...maximal, category: 'Media' },
    priorities
  )

  assert.ok(
    rightPerson.components.categoryMatch > wrongPerson.components.categoryMatch,
    'category fit must survive being out-written'
  )
})
