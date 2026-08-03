alter table public.inbound
add column read_at timestamptz;

create table public.submission_notes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  inbound_id uuid not null references public.inbound(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index submission_notes_inbound_created_idx
on public.submission_notes (inbound_id, created_at);

create table public.submission_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  inbound_id uuid not null references public.inbound(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (
    event_type in ('created', 'status_changed', 'note_added', 'draft_created', 'draft_approved')
  ),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index submission_events_inbound_created_idx
on public.submission_events (inbound_id, created_at);

create trigger submission_notes_set_updated_at
before update on public.submission_notes
for each row execute function public.set_updated_at();

create function public.record_submission_event()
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
    values (new.company_id, new.id, auth.uid(), 'created', '{}'::jsonb);
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    insert into public.submission_events (
      company_id, inbound_id, actor_id, event_type, metadata
    )
    values (
      new.company_id,
      new.id,
      auth.uid(),
      'status_changed',
      jsonb_build_object('from', old.status, 'to', new.status)
    );
  end if;
  return new;
end;
$$;

create trigger inbound_record_event
after insert or update of status on public.inbound
for each row execute function public.record_submission_event();

create function public.record_note_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.submission_events (
    company_id, inbound_id, actor_id, event_type, metadata
  )
  values (
    new.company_id,
    new.inbound_id,
    new.author_id,
    'note_added',
    jsonb_build_object('note_id', new.id)
  );
  return new;
end;
$$;

create trigger submission_notes_record_event
after insert on public.submission_notes
for each row execute function public.record_note_event();

alter table public.submission_notes enable row level security;
alter table public.submission_events enable row level security;

create policy submission_notes_member_read
on public.submission_notes for select to authenticated
using (public.is_company_member(company_id));

create policy submission_notes_member_insert
on public.submission_notes for insert to authenticated
with check (
  author_id = auth.uid()
  and public.is_company_member(company_id)
);

create policy submission_notes_author_update
on public.submission_notes for update to authenticated
using (
  author_id = auth.uid()
  and public.is_company_member(company_id)
)
with check (
  author_id = auth.uid()
  and public.is_company_member(company_id)
);

create policy submission_notes_author_delete
on public.submission_notes for delete to authenticated
using (
  author_id = auth.uid()
  and public.is_company_member(company_id)
);

create policy submission_events_member_read
on public.submission_events for select to authenticated
using (public.is_company_member(company_id));

revoke all on public.submission_notes, public.submission_events from anon, authenticated;
grant select, insert, update, delete on public.submission_notes to authenticated;
grant select on public.submission_events to authenticated;

create function public.list_inbound(
  page_size integer default 20,
  cursor_created_at timestamptz default null,
  cursor_id uuid default null,
  search_text text default null,
  filter_status text default null,
  filter_category text default null
)
returns table (
  id uuid,
  company_id uuid,
  name text,
  company text,
  linkedin text,
  website text,
  category text,
  why text,
  relevant text,
  status text,
  read_at timestamptz,
  created_at timestamptz,
  note_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    i.id,
    i.company_id,
    i.name,
    i.company,
    i.linkedin,
    i.website,
    i.category,
    i.why,
    i.relevant,
    i.status,
    i.read_at,
    i.created_at,
    (select count(*) from public.submission_notes n where n.inbound_id = i.id) as note_count
  from public.inbound i
  where public.is_company_member(i.company_id)
    and (
      cursor_created_at is null
      or cursor_id is null
      or (i.created_at, i.id) < (cursor_created_at, cursor_id)
    )
    and (
      nullif(trim(search_text), '') is null
      or i.name ilike '%' || trim(search_text) || '%'
      or i.company ilike '%' || trim(search_text) || '%'
      or i.why ilike '%' || trim(search_text) || '%'
      or i.relevant ilike '%' || trim(search_text) || '%'
    )
    and (filter_status is null or i.status = filter_status)
    and (filter_category is null or i.category = filter_category)
  order by i.created_at desc, i.id desc
  limit least(greatest(page_size, 1), 50);
$$;

create function public.inbox_unread_count()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)
  from public.inbound
  where read_at is null
    and status not in ('dismissed', 'archived')
    and public.is_company_member(company_id);
$$;

create function public.update_submission_status(
  submission_id uuid,
  next_status text
)
returns public.inbound
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_submission public.inbound;
  updated_submission public.inbound;
begin
  select * into current_submission
  from public.inbound
  where id = submission_id
    and public.is_company_member(company_id);

  if current_submission.id is null then
    raise exception 'submission_not_found';
  end if;

  if not (
    (current_submission.status = 'new' and next_status in ('reviewing', 'dismissed', 'archived'))
    or (current_submission.status = 'reviewing' and next_status in ('new', 'actioned', 'dismissed', 'archived'))
    or (current_submission.status = 'actioned' and next_status in ('reviewing', 'archived'))
    or (current_submission.status = 'dismissed' and next_status in ('new', 'archived'))
    or (current_submission.status = 'archived' and next_status = 'new')
  ) then
    raise exception 'invalid_status_transition';
  end if;

  update public.inbound
  set
    status = next_status,
    read_at = case
      when next_status = 'new' then null
      else coalesce(read_at, now())
    end
  where id = submission_id
  returning * into updated_submission;

  return updated_submission;
end;
$$;

revoke all on function public.list_inbound(integer, timestamptz, uuid, text, text, text)
from public, anon;
grant execute on function public.list_inbound(integer, timestamptz, uuid, text, text, text)
to authenticated;

revoke all on function public.inbox_unread_count() from public, anon;
grant execute on function public.inbox_unread_count() to authenticated;

revoke all on function public.update_submission_status(uuid, text)
from public, anon;
grant execute on function public.update_submission_status(uuid, text)
to authenticated;
