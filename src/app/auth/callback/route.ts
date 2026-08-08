import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=missing_code', url.origin))
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    return NextResponse.redirect(new URL('/login?error=invalid_link', url.origin))
  }

  const { data: membership } = await supabase
    .from('company_members')
    .select('company_id')
    .limit(1)
    .maybeSingle()

  return NextResponse.redirect(
    new URL(membership ? '/dashboard' : '/onboarding', url.origin)
  )
}
