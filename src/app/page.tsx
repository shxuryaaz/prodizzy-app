import Link from 'next/link'
import Image from 'next/image'
import { ScoreBar } from '@/components/score-bar'
import { RUBRIC_VERSION } from '@/lib/scoring'

export const metadata = {
  title: 'Prodizzy — founder inbound, ranked',
}

// Real shapes from the rubric, not decoration. Each of these is what
// scoreSubmission() would actually return for that request.
const HERO = {
  name: 'Maya Chen',
  org: 'SignalFire',
  category: 'Investor',
  age: '1h',
  quote:
    'Sam from Relay passed me your deck. Could we find 30 minutes next week? I want to lead the seed, especially after seeing how much time founders lose sorting through inbound.',
  components: { categoryMatch: 45, priorityDetailMatch: 16, profileCompleteness: 15, contextDepth: 12 },
  total: 88,
  reasons: ['Matches the active fundraising priority.', 'Shares 2 specific signals with the fundraising details.'],
}

const QUEUE = [
  { name: 'Jon Bell', org: 'Orbit Systems', category: 'Partner', age: '3h',
    components: { categoryMatch: 45, priorityDetailMatch: 8, profileCompleteness: 10, contextDepth: 16 }, total: 79 },
  { name: 'Elena García', org: 'SaaS Weekly', category: 'Media', age: '1d',
    components: { categoryMatch: 0, priorityDetailMatch: 24, profileCompleteness: 15, contextDepth: 16 }, total: 55 },
  { name: 'Marcus Liu', org: 'First 100', category: 'Creator', age: '2d',
    components: { categoryMatch: 0, priorityDetailMatch: 8, profileCompleteness: 9, contextDepth: 11 }, total: 28 },
]

const RUBRIC = [
  { part: 'Priority', weight: 45, note: 'The category maps to a priority you have switched on.' },
  { part: 'Signals', weight: 24, note: 'Their wording overlaps with the detail you wrote for that priority.' },
  { part: 'Profile', weight: 15, note: 'They left a way to check who they are.' },
  { part: 'Detail', weight: 16, note: 'They wrote enough for you to decide without a reply.' },
]

const STEPS = [
  { do: 'Set what matters this month', got: 'Fundraising, hiring, partnerships, distribution, customers. Switch on the ones that are true today.' },
  { do: 'Share one link', got: 'It replaces the eight different ways people currently reach you.' },
  { do: 'Work the queue', got: 'Every request carries its score and the reasons behind it. Disagree and the order changes.' },
]

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <Link href="/" className="lp-mark" aria-label="Prodizzy home">
          <Image src="/logo.png" alt="" width={114} height={34} priority />
        </Link>
        <nav aria-label="Sections">
          <a href="#queue">The queue</a>
          <a href="#rubric">The score</a>
          <a href="#steps">Setup</a>
        </nav>
        <Link href="/login" className="lp-signin">Sign in</Link>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <h1>Every request arrives with its reasons attached.</h1>
            <p className="lp-lede">
              Share one link with investors, candidates, partners, and customers. Prodizzy scores
              what comes back against the priorities you actually set, and shows you the arithmetic.
            </p>
            <div className="lp-actions">
              <Link href="/onboarding" className="lp-cta">Create your inbox</Link>
              <span className="lp-note">Private beta. Nothing is sent on your behalf.</span>
            </div>
          </div>

          <article className="lp-card" aria-label="Example ranked request">
            <div className="lp-card-head">
              <span className="lp-tag">{HERO.category}</span>
              <span className="lp-age">{HERO.age}</span>
            </div>
            <h2 className="lp-card-name">
              {HERO.name} <span>{HERO.org}</span>
            </h2>
            <p className="lp-card-quote">{HERO.quote}</p>
            <div className="lp-card-score">
              <div className="lp-card-total">
                <span>{HERO.total}</span>
                <small>of 100</small>
              </div>
              <ScoreBar components={HERO.components} total={HERO.total} size="detail" />
            </div>
            <ul className="lp-card-reasons">
              {HERO.reasons.map(reason => <li key={reason}>{reason}</li>)}
            </ul>
          </article>
        </section>

        <section className="lp-section" id="queue">
          <div className="lp-section-head">
            <h2>Two strong requests should not look identical.</h2>
            <p>
              A band alone tells you nothing. The shape of the bar tells you whether something
              scored because it fits what you are working on, or because the sender wrote a lot.
            </p>
          </div>
          <ol className="lp-queue">
            {QUEUE.map(item => (
              <li key={item.name}>
                <span className="lp-queue-who">
                  <strong>{item.name}</strong>
                  <span>{item.category} · {item.org}</span>
                </span>
                <span className="lp-queue-score">
                  <span className="lp-queue-age">{item.age}</span>
                  <span className="lp-queue-total">{item.total}</span>
                  <ScoreBar components={item.components} total={item.total} />
                </span>
              </li>
            ))}
          </ol>
          <p className="lp-caption">
            Elena and Jon land close together. Jon matches a priority you set. Elena wrote a
            thorough note about something you are not working on. You can see which is which
            before you open either one.
          </p>
        </section>

        <section className="lp-section" id="rubric">
          <div className="lp-section-head">
            <h2>The score is arithmetic, not a guess.</h2>
            <p>
              One hundred points, split four ways, the same way every time. Sixty nine of them
              ask whether the request fits your priorities. Thirty one ask how much the sender
              explained themselves.
            </p>
          </div>
          <dl className="lp-rubric">
            {RUBRIC.map(row => (
              <div key={row.part}>
                <dt>
                  <span className="lp-rubric-part">{row.part}</span>
                  <span className="lp-rubric-weight">{row.weight}</span>
                </dt>
                <dd>{row.note}</dd>
              </div>
            ))}
          </dl>
          <p className="lp-caption">
            Rubric <code>{RUBRIC_VERSION}</code>. Overrule any score and your version is the one
            that sticks, with the original kept beside it.
          </p>
        </section>

        <section className="lp-section" id="steps">
          <div className="lp-section-head">
            <h2>Three steps to a working inbox.</h2>
          </div>
          <ol className="lp-steps">
            {STEPS.map((step, index) => (
              <li key={step.do}>
                <span className="lp-step-n">{index + 1}</span>
                <h3>{step.do}</h3>
                <p>{step.got}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-close">
          <h2>Give inbound one door.</h2>
          <Link href="/onboarding" className="lp-cta">Create your inbox</Link>
        </section>
      </main>

      <footer className="lp-foot">
        <span>Prodizzy</span>
        <nav aria-label="Footer">
          <Link href="/login">Sign in</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </footer>
    </div>
  )
}
