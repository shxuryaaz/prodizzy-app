import Link from 'next/link'

export default function TermsPage() {
  return (
    <main className="legal-page">
      <Link href="/">Prodizzy</Link>
      <h1>Terms</h1>
      <p>Last updated: August 3, 2026</p>

      <h2>Service</h2>
      <p>Prodizzy collects and organizes inbound requests for founders. Ranking, summaries, and reply drafts are decision support. Founders remain responsible for every decision and outbound message.</p>

      <h2>Acceptable use</h2>
      <p>Do not submit unlawful content, impersonate another person, probe private workspaces, bypass rate limits, or use Prodizzy to send spam.</p>

      <h2>Outbound actions</h2>
      <p>Prodizzy does not send email autonomously. Drafts must be reviewed by a founder. A visible approved state records intent but does not send a message.</p>

      <h2>Availability</h2>
      <p>The private beta may change or experience downtime. Features can be removed when they are unsafe, unreliable, or no longer useful.</p>

      <h2>Accounts</h2>
      <p>Founders are responsible for access to their sign-in email. Account deletion is permanent and removes the connected company workspace.</p>

      <h2>Submitted content</h2>
      <p>Submitters must have the right to provide their content. Founders control their workspace data and decide how to act on submissions.</p>

      <p><Link href="/privacy">Read the privacy notice</Link></p>
    </main>
  )
}
