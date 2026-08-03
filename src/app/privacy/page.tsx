import Link from 'next/link'

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <Link href="/">Prodizzy</Link>
      <h1>Privacy</h1>
      <p>Last updated: August 3, 2026</p>

      <h2>Data Prodizzy stores</h2>
      <p>Prodizzy stores founder account details, company priorities, public-page settings, inbound submissions, private notes, ranking evidence, drafts, and product events needed to run the service.</p>

      <h2>How data is used</h2>
      <p>Data is used to operate the founder inbox, rank submissions, prepare editable replies, prevent abuse, diagnose failures, and improve ranking quality from explicit founder feedback.</p>

      <h2>AI processing</h2>
      <p>Deterministic ranking works without an AI provider. If AI enrichment is configured, Prodizzy sends the submission category, request text, relevance claim, active priorities, and deterministic score. Contact links and names are excluded from that model input.</p>

      <h2>Access and sharing</h2>
      <p>Private workspace data is restricted to company members. Public visitors can see the company public page and submit information, but they cannot read submissions.</p>

      <h2>Deletion</h2>
      <p>Founders can delete their account and company from the account page. This removes the company workspace and dependent product records.</p>

      <h2>Security</h2>
      <p>Prodizzy uses authenticated sessions, tenant-scoped database policies, server-side validation, and rate limits. No internet service can promise absolute security.</p>

      <p><Link href="/terms">Read the terms</Link></p>
    </main>
  )
}
