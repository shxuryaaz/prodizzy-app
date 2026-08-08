import { processDueEnrichments } from '../src/lib/ai/enrichment'
import { createAdminClient } from '../src/lib/supabase/admin'

processDueEnrichments(createAdminClient(), 10)
  .then(result => console.log(`Processed ${result.processed}; completed ${result.completed}.`))
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
