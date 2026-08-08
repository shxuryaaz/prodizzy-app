import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()
    const { error } = await supabase.from('companies').select('id').limit(1)
    if (error) throw error
    return NextResponse.json({
      status: 'ok',
      release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local',
      checkedAt: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({
      status: 'unavailable',
      checkedAt: new Date().toISOString(),
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
