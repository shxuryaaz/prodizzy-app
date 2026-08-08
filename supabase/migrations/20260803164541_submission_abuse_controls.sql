create table public.submission_rate_limits (
  company_id uuid not null references public.companies(id) on delete cascade,
  fingerprint text not null check (char_length(fingerprint) = 64),
  window_start timestamptz not null,
  request_count integer not null default 1 check (request_count > 0),
  primary key (company_id, fingerprint, window_start)
);

alter table public.submission_rate_limits enable row level security;
revoke all on public.submission_rate_limits from anon, authenticated;

drop function public.submit_inbound(text, text, text, text, text, text, text, text);

create function public.submit_inbound(
  company_slug text,
  submitter_name text,
  submitter_company text,
  submitter_linkedin text,
  submitter_website text,
  submission_category text,
  submission_why text,
  submission_relevant text,
  request_fingerprint text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_company_id uuid;
  submission_id uuid;
  current_window timestamptz;
  current_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service_role_required';
  end if;

  select id into target_company_id
  from public.companies
  where slug = company_slug;

  if target_company_id is null then
    raise exception 'company_not_found';
  end if;

  current_window := date_bin('10 minutes', now(), timestamptz '2001-01-01');

  insert into public.submission_rate_limits (
    company_id, fingerprint, window_start, request_count
  )
  values (target_company_id, request_fingerprint, current_window, 1)
  on conflict (company_id, fingerprint, window_start)
  do update set request_count = public.submission_rate_limits.request_count + 1
  returning request_count into current_count;

  if current_count > 5 then
    raise exception 'rate_limit_exceeded';
  end if;

  insert into public.inbound (
    company_id, name, company, linkedin, website, category, why, relevant
  )
  values (
    target_company_id,
    trim(submitter_name),
    trim(submitter_company),
    coalesce(trim(submitter_linkedin), ''),
    coalesce(trim(submitter_website), ''),
    submission_category,
    trim(submission_why),
    trim(submission_relevant)
  )
  returning id into submission_id;

  if random() < 0.02 then
    delete from public.submission_rate_limits
    where window_start < now() - interval '1 day';
  end if;

  return submission_id;
end;
$$;

revoke all on function public.submit_inbound(text, text, text, text, text, text, text, text, text)
from public, anon, authenticated;
grant execute on function public.submit_inbound(text, text, text, text, text, text, text, text, text)
to service_role;
