create table public.reply_drafts (
  id uuid primary key default gen_random_uuid(),
  inbound_id uuid unique not null references public.inbound(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 5000),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  source text not null default 'template' check (source in ('template', 'ai')),
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger reply_drafts_set_updated_at
before update on public.reply_drafts
for each row execute function public.set_updated_at();

create function public.record_draft_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.submission_events (
      company_id, inbound_id, actor_id, event_type, metadata
    )
    values (
      new.company_id,
      new.inbound_id,
      new.created_by,
      'draft_created',
      jsonb_build_object('draft_id', new.id, 'source', new.source)
    );
  elsif old.status = 'draft' and new.status = 'approved' then
    insert into public.submission_events (
      company_id, inbound_id, actor_id, event_type, metadata
    )
    values (
      new.company_id,
      new.inbound_id,
      new.approved_by,
      'draft_approved',
      jsonb_build_object('draft_id', new.id)
    );
  end if;
  return new;
end;
$$;

create trigger reply_drafts_record_event
after insert or update of status on public.reply_drafts
for each row execute function public.record_draft_event();

alter table public.reply_drafts enable row level security;

create policy reply_drafts_member_read
on public.reply_drafts for select to authenticated
using (public.is_company_member(company_id));

create policy reply_drafts_member_insert
on public.reply_drafts for insert to authenticated
with check (
  created_by = auth.uid()
  and public.is_company_member(company_id)
);

create policy reply_drafts_member_update
on public.reply_drafts for update to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

revoke all on public.reply_drafts from anon, authenticated;
grant select, insert, update on public.reply_drafts to authenticated;
