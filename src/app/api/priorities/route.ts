import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const TYPES = ['raise', 'hire', 'partner', 'distro', 'cust'] as const

async function getCompanyId() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, companyId: null }

  const { data: company } = await supabase
    .from('companies')
    .select('id')
    .limit(1)
    .maybeSingle()
  return { supabase, companyId: company?.id || null }
}

export async function GET() {
  const { supabase, companyId } = await getCompanyId()
  if (!companyId) {
    return NextResponse.json({ error: 'Company not found.' }, { status: 404 })
  }
  const { data, error } = await supabase
    .from('priorities')
    .select('id, type, details')
    .eq('company_id', companyId)
    .order('created_at')
  if (error) return NextResponse.json({ error: 'Could not load priorities.' }, { status: 500 })
  return NextResponse.json({ priorities: data || [] })
}

export async function PUT(request: Request) {
  const { supabase, companyId } = await getCompanyId()
  if (!companyId) {
    return NextResponse.json({ error: 'Company not found.' }, { status: 404 })
  }

  const body = await request.json().catch(() => null) as {
    types?: unknown
    details?: unknown
  } | null
  const types = Array.isArray(body?.types)
    ? [...new Set(body.types.filter((value): value is string => typeof value === 'string'))]
    : []
  if (
    types.length < 1
    || types.length > TYPES.length
    || types.some(type => !TYPES.includes(type as (typeof TYPES)[number]))
  ) {
    return NextResponse.json({ error: 'Choose at least one valid priority.' }, { status: 400 })
  }

  const rawDetails = body?.details && typeof body.details === 'object'
    ? body.details as Record<string, unknown>
    : {}
  const details = Object.fromEntries(
    types.map(type => [
      type,
      typeof rawDetails[type] === 'string' ? rawDetails[type].trim().slice(0, 500) : '',
    ])
  )

  const { data, error } = await supabase.rpc('replace_priorities', {
    target_company_id: companyId,
    priority_types: types,
    priority_details: details,
  })
  if (error) {
    console.error('Priority update failed', { code: error.code })
    return NextResponse.json({ error: 'Could not save priorities.' }, { status: 500 })
  }
  return NextResponse.json({ priorities: data })
}
