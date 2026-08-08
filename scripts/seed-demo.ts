import { scoreAndStoreSubmission } from '../src/lib/scoring'
import { createAdminClient } from '../src/lib/supabase/admin'

const HOUR = 60 * 60 * 1000
const DEMO_OWNER = 'Oliver Bennett'

const submissions = [
  {
    name: 'Maya Chen',
    company: 'SignalFire',
    linkedin: 'linkedin.com/in/maya-chen',
    website: 'signalfire.com',
    category: 'Investor',
    why: 'Sam from Relay passed me your deck. Could we find 30 minutes next week? I am interested in leading the seed, especially after seeing how much time founders lose sorting through inbound.',
    relevant: 'I invest at seed and Series A, mostly in developer tools and workflow software. I have backed three products sold to technical startup teams and can introduce you to a few possible design partners.',
    status: 'new',
    hoursAgo: 1,
  },
  {
    name: 'Jon Bell',
    company: 'Orbit Systems',
    linkedin: 'linkedin.com/in/jonbell',
    website: 'orbitsystems.io',
    category: 'Partner',
    why: 'A few of our founders are already forwarding important intros into Orbit by hand. I think there is a useful integration here. Are you open to comparing notes?',
    relevant: 'We work with 240 early-stage startups. I can recruit 25 of them for a small test and have our partnerships engineer help with the first version.',
    status: 'new',
    hoursAgo: 3,
  },
  {
    name: 'Priya Raman',
    company: 'Notion',
    linkedin: 'linkedin.com/in/priyaraman',
    website: 'notion.so',
    category: 'Partner',
    why: 'Founders keep building makeshift intro trackers in Notion. I would like to see if a Prodizzy template or lightweight integration would be useful to them.',
    relevant: 'I run partnerships for the startup program. If the idea holds up, I can help get it into the template gallery and in front of our founder community.',
    status: 'new',
    hoursAgo: 6,
  },
  {
    name: 'Rina Shah',
    company: 'Independent',
    linkedin: 'linkedin.com/in/rinashah',
    website: 'rinashah.design',
    category: 'Candidate',
    why: 'The founding role caught my eye. The review queue looks like a hard, interesting problem, and I would like to hear what you are planning next.',
    relevant: 'I have spent six years at small B2B companies. At my last two jobs I joined before launch and stayed through the first paid release.',
    status: 'new',
    hoursAgo: 10,
  },
  {
    name: 'Alex Morgan',
    company: 'Vector Works',
    linkedin: 'linkedin.com/in/alexmorgan',
    website: 'vectorworks.dev',
    category: 'Candidate',
    why: 'I saw the founding engineer opening through Nina. Before I apply, I would love to understand what is already built and what you expect this person to own.',
    relevant: 'My usual stack is TypeScript and Postgres. I previously owned an inbox product that handled about two million requests a month.',
    status: 'new',
    hoursAgo: 19,
  },
  {
    name: 'Elena García',
    company: 'SaaS Weekly',
    linkedin: '',
    website: 'saasweekly.com',
    category: 'Media',
    why: 'I am writing about the strange amount of time founders spend deciding who gets a reply. Prodizzy came up twice in my research. Would you be up for a short interview?',
    relevant: 'SaaS Weekly has 48,000 readers, mostly founders and operators. I can send questions in advance and give you a chance to check any product details before we publish.',
    status: 'new',
    hoursAgo: 27,
  },
  {
    name: 'Marcus Liu',
    company: 'First 100',
    linkedin: 'linkedin.com/in/marcusliu',
    website: 'first100.club',
    category: 'Creator',
    why: 'Could I use Prodizzy in a live teardown for our members? I want to show a real founder inbox setup rather than another generic productivity system.',
    relevant: 'First 100 is a community of 12,000 SaaS founders. The session would be practical, about 40 minutes, with the recording shared only with members.',
    status: 'new',
    hoursAgo: 32,
  },
  {
    name: 'Sophie Laurent',
    company: 'Northstar Labs',
    linkedin: 'linkedin.com/in/sophielaurent',
    website: 'northstarlabs.co',
    category: 'Other',
    why: 'One of our portfolio founders mentioned Prodizzy, and I am curious where you are taking it. Do you have time for a quick introduction sometime this month?',
    relevant: 'Our studio helps early-stage teams with operations and product work. We have built a couple of internal tools around founder inboxes, so I may have useful feedback.',
    status: 'new',
    hoursAgo: 45,
  },
  {
    name: 'David Okafor',
    company: 'Founders Fund',
    linkedin: 'linkedin.com/in/davidokafor',
    website: 'foundersfund.com',
    category: 'Investor',
    why: 'Good meeting you at the SaaS Founders dinner. I would like to keep talking about the seed round. Could we look at retention and pricing next week?',
    relevant: 'I invest at seed and Series A in developer tools and workflow software. Several founders in our portfolio deal with this exact problem, and I can make introductions if it is useful.',
    status: 'reviewing',
    hoursAgo: 52,
  },
  {
    name: 'Nadia Patel',
    company: 'Arcade',
    linkedin: 'linkedin.com/in/nadiapatel',
    website: 'arcade.software',
    category: 'Candidate',
    why: 'Thanks again for the call. I put together a rough first-month plan for the growth role, mostly around founder communities and the public request page.',
    relevant: 'I was the first growth hire at two B2B SaaS startups. Both started with founder-led sales, and I helped each one reach its first 500 customers.',
    status: 'reviewing',
    hoursAgo: 70,
  },
] as const

async function main() {
  const slug = process.argv[2] || process.env.DEMO_COMPANY_SLUG
  if (!slug) throw new Error('Pass a company slug: npm run seed:demo -- <slug>')

  const db = createAdminClient()
  const { data: company, error: companyError } = await db
    .from('companies')
    .select('id, owner_id, name')
    .eq('slug', slug)
    .single()
  if (companyError || !company) throw companyError || new Error(`Company "${slug}" not found`)

  const { error: companyUpdateError } = await db
    .from('companies')
    .update({ name: DEMO_OWNER })
    .eq('id', company.id)
  if (companyUpdateError) throw companyUpdateError

  const { error: priorityError } = await db.from('priorities').upsert([
    {
      company_id: company.id,
      type: 'raise',
      details: 'Seed and Series A investors who know developer tools, workflow software, or founder-led SaaS.',
    },
    {
      company_id: company.id,
      type: 'hire',
      details: 'Early hires in product, design, engineering, or growth who have worked at a young SaaS company.',
    },
    {
      company_id: company.id,
      type: 'partner',
      details: 'Useful integrations and partnerships that can put the product in front of startup founders.',
    },
    {
      company_id: company.id,
      type: 'distro',
      details: 'Founder communities, publications, or creators read by people who run SaaS companies.',
    },
  ], { onConflict: 'company_id,type' })
  if (priorityError) throw priorityError

  const names = submissions.map(submission => submission.name)
  const { error: deleteError } = await db
    .from('inbound')
    .delete()
    .eq('company_id', company.id)
    .in('name', names)
  if (deleteError) throw deleteError

  const now = Date.now()
  const { data: inserted, error: insertError } = await db
    .from('inbound')
    .insert(submissions.map(({ hoursAgo, ...submission }) => ({
      ...submission,
      company_id: company.id,
      read_at: submission.status === 'reviewing'
        ? new Date(now - (hoursAgo - 1) * HOUR).toISOString()
        : null,
      created_at: new Date(now - hoursAgo * HOUR).toISOString(),
    })))
    .select('id, name, status')
  if (insertError) throw insertError

  for (const submission of inserted) {
    await scoreAndStoreSubmission(db, submission.id)
  }

  const byName = new Map(inserted.map(submission => [submission.name, submission]))
  const notes = [
    {
      company_id: company.id,
      inbound_id: byName.get('Maya Chen')!.id,
      author_id: company.owner_id,
      body: 'Sam knows her well. Ask about check size and reserves on the first call.',
    },
    {
      company_id: company.id,
      inbound_id: byName.get('David Okafor')!.id,
      author_id: company.owner_id,
      body: 'Met at the SaaS Founders dinner. Send the new retention cohort before Tuesday.',
    },
  ]
  const { error: noteError } = await db.from('submission_notes').insert(notes)
  if (noteError) throw noteError

  const { error: draftError } = await db.from('reply_drafts').insert({
    inbound_id: byName.get('David Okafor')!.id,
    company_id: company.id,
    created_by: company.owner_id,
    subject: 'Prodizzy follow-up',
    body: `Hi David,\n\nGood meeting you too. Next week works for me. I will send over the latest retention cohort before the call so we can spend the time on your questions.\n\nBest,\nOliver`,
    status: 'draft',
    source: 'template',
  })
  if (draftError) throw draftError

  console.log(`Seeded ${inserted.length} realistic requests for ${DEMO_OWNER} (${slug}).`)
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
