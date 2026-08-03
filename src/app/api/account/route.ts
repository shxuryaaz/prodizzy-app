import { NextResponse } from 'next/server'
import { logEvent } from '@/lib/observability'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export async function DELETE(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const input = await request.json().catch(() => null) as { confirmation?: unknown } | null
  if (input?.confirmation !== 'DELETE') {
    return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 })
  }

  const { error } = await createAdminClient().auth.admin.deleteUser(user.id)
  if (error) {
    logEvent('account_delete_failed', { userId: user.id })
    return NextResponse.json({ error: 'Account deletion failed.' }, { status: 500 })
  }

  logEvent('account_deleted', { userId: user.id })
  return NextResponse.json({ deleted: true })
}
