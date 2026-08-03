import { scoreAndStoreSubmission } from '../src/lib/scoring'
import { createAdminClient } from '../src/lib/supabase/admin'

async function main() {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('inbound')
    .select('id, submission_scores(id)')

  if (error) throw error

  const unscored = (data || []).filter(row => !row.submission_scores)
  for (const row of unscored) {
    await scoreAndStoreSubmission(supabase, row.id)
  }

  console.log(`Scored ${unscored.length} submission${unscored.length === 1 ? '' : 's'}.`)
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
