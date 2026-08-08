create table public.priority_versions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  version integer not null check (version > 0),
  snapshot jsonb not null,
  snapshot_hash text not null check (char_length(snapshot_hash) = 64),
  created_at timestamptz not null default now(),
  unique (company_id, version),
  unique (company_id, snapshot_hash)
);

create table public.submission_scores (
  id uuid primary key default gen_random_uuid(),
  inbound_id uuid unique not null references public.inbound(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  priority_version_id uuid not null references public.priority_versions(id) on delete restrict,
  rubric_version text not null,
  total integer not null check (total between 0 and 100),
  band text not null check (band in ('high', 'medium', 'low')),
  components jsonb not null,
  reasons text[] not null default '{}',
  overridden_total integer check (overridden_total between 0 and 100),
  override_reason text check (
    override_reason is null or char_length(override_reason) between 3 and 500
  ),
  overridden_by uuid references auth.users(id) on delete set null,
  overridden_at timestamptz,
  scored_at timestamptz not null default now()
);

create index submission_scores_company_total_idx
on public.submission_scores (company_id, total desc);

alter table public.priority_versions enable row level security;
alter table public.submission_scores enable row level security;

create policy priority_versions_member_read
on public.priority_versions for select to authenticated
using (public.is_company_member(company_id));

create policy submission_scores_member_read
on public.submission_scores for select to authenticated
using (public.is_company_member(company_id));

revoke all on public.priority_versions, public.submission_scores from anon, authenticated;
grant select on public.priority_versions, public.submission_scores to authenticated;

create function public.get_or_create_priority_version(
  target_company_id uuid,
  priority_snapshot jsonb,
  priority_snapshot_hash text
)
returns public.priority_versions
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.priority_versions;
  next_version integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service_role_required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_company_id::text, 0));

  select * into result
  from public.priority_versions
  where company_id = target_company_id
    and snapshot_hash = priority_snapshot_hash;

  if result.id is not null then
    return result;
  end if;

  select coalesce(max(version), 0) + 1 into next_version
  from public.priority_versions
  where company_id = target_company_id;

  insert into public.priority_versions (
    company_id, version, snapshot, snapshot_hash
  )
  values (
    target_company_id, next_version, priority_snapshot, priority_snapshot_hash
  )
  returning * into result;

  return result;
end;
$$;

create function public.override_submission_score(
  submission_id uuid,
  new_total integer,
  reason text
)
returns public.submission_scores
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.submission_scores;
begin
  if new_total < 0 or new_total > 100 or char_length(trim(reason)) < 3 then
    raise exception 'invalid_override';
  end if;

  update public.submission_scores
  set
    overridden_total = new_total,
    override_reason = left(trim(reason), 500),
    overridden_by = auth.uid(),
    overridden_at = now()
  where inbound_id = submission_id
    and public.is_company_member(company_id)
  returning * into result;

  if result.id is null then
    raise exception 'score_not_found';
  end if;

  return result;
end;
$$;

revoke all on function public.get_or_create_priority_version(uuid, jsonb, text)
from public, anon, authenticated;
grant execute on function public.get_or_create_priority_version(uuid, jsonb, text)
to service_role;

revoke all on function public.override_submission_score(uuid, integer, text)
from public, anon;
grant execute on function public.override_submission_score(uuid, integer, text)
to authenticated;

drop function public.list_inbound(integer, timestamptz, uuid, text, text, text);

create function public.list_inbound(
  page_size integer default 20,
  cursor_score integer default null,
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
  note_count bigint,
  score_total integer,
  score_band text,
  score_reasons text[],
  score_components jsonb,
  overridden_total integer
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
    (select count(*) from public.submission_notes n where n.inbound_id = i.id) as note_count,
    s.total,
    s.band,
    s.reasons,
    s.components,
    s.overridden_total
  from public.inbound i
  left join public.submission_scores s on s.inbound_id = i.id
  where public.is_company_member(i.company_id)
    and (
      cursor_created_at is null
      or cursor_id is null
      or (
        coalesce(s.overridden_total, s.total, -1),
        i.created_at,
        i.id
      ) < (
        coalesce(cursor_score, -1),
        cursor_created_at,
        cursor_id
      )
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
  order by
    coalesce(s.overridden_total, s.total) desc nulls last,
    i.created_at desc,
    i.id desc
  limit least(greatest(page_size, 1), 50);
$$;

revoke all on function public.list_inbound(integer, integer, timestamptz, uuid, text, text, text)
from public, anon;
grant execute on function public.list_inbound(integer, integer, timestamptz, uuid, text, text, text)
to authenticated;
