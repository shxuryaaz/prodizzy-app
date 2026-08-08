import { NextResponse } from 'next/server'
import { processDueEnrichments } from '@/lib/ai/enrichment'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return NextResponse.json({ error: 'Enrichment worker is not configured.' }, { status: 503 })
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  try {
    const result = await processDueEnrichments(createAdminClient())
    return NextResponse.json(result)
  } catch (error) {
    console.error('Enrichment worker failed', {
      message: error instanceof Error ? error.message : 'unknown',
    })
    return NextResponse.json({ error: 'Worker failed.' }, { status: 500 })
  }
}
