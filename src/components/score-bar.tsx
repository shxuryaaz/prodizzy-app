// Renders what src/lib/scoring.ts already computed.
//
// The four parts are not four of the same thing, so the bar does not draw them
// as four equal stripes. FIT is whether the request matches a priority you set.
// CONTEXT is how much the sender bothered to explain themselves. They are
// separated by a real gap, because a blunt message from exactly the right
// person should never read as worse than a well-written one you do not care
// about. Segment widths are the rubric weights, so the shape of the bar is the
// shape of the model.
//
// Weights mirror scoreSubmission() in src/lib/scoring.ts. tests/score-bar.test.ts
// fails if they drift apart.

export const FIT_PARTS = [
  { key: 'categoryMatch', max: 45, label: 'Priority' },
  { key: 'priorityDetailMatch', max: 24, label: 'Signals' },
] as const

export const CONTEXT_PARTS = [
  { key: 'profileCompleteness', max: 15, label: 'Profile' },
  { key: 'contextDepth', max: 16, label: 'Detail' },
] as const

export const FIT_MAX = 69
export const CONTEXT_MAX = 31

export type ScoreComponents = Record<string, number>

function earned(components: ScoreComponents, parts: readonly { key: string }[]) {
  return parts.reduce((sum, part) => sum + (components[part.key] ?? 0), 0)
}

export function ScoreBar({
  components,
  total,
  size = 'row',
}: {
  components: ScoreComponents | null
  total: number | null
  size?: 'row' | 'detail'
}) {
  if (!components || total === null) {
    return <span className="scorebar scorebar-empty" aria-label="Not ranked yet" />
  }

  const fit = earned(components, FIT_PARTS)
  const context = earned(components, CONTEXT_PARTS)
  const groups = [
    { name: 'Fit', parts: FIT_PARTS, max: FIT_MAX, got: fit },
    { name: 'Context', parts: CONTEXT_PARTS, max: CONTEXT_MAX, got: context },
  ]

  return (
    <div
      className={`scorebar scorebar-${size}`}
      role="img"
      aria-label={`Score ${total} of 100. Fit ${fit} of ${FIT_MAX}. Context ${context} of ${CONTEXT_MAX}.`}
    >
      {groups.map(group => (
        <div className="scorebar-group" key={group.name} style={{ flexGrow: group.max }}>
          <div className="scorebar-track">
            {group.parts.map(part => {
              const got = components[part.key] ?? 0
              return (
                <div className="scorebar-seg" key={part.key} style={{ flexGrow: part.max }}>
                  <span
                    className="scorebar-fill"
                    style={{ width: `${Math.min(100, (got / part.max) * 100)}%` }}
                  />
                </div>
              )
            })}
          </div>
          {size === 'detail' && (
            <div className="scorebar-legend">
              <span>{group.name}</span>
              <span className="scorebar-count">
                {group.got}/{group.max}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
