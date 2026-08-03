create table public.enrichment_jobs (
  id uuid primary key default gen_random_uuid(),
  inbound_id uuid unique not null references public.inbound(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  status text not null default 'queued' check (
    status in ('queued', 'processing', 'completed', 'failed', 'skipped')
  ),
  attempts integer not null default 0 check (attempts between 0 and 10),
  next_attempt_at timestamptz not null default now(),
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index enrichment_jobs_due_idx
on public.enrichment_jobs (status, next_attempt_at)
where status in ('queued', 'failed');

create table public.submission_enrichments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid unique not null references public.enrichment_jobs(id) on delete cascade,
  inbound_id uuid unique not null references public.inbound(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  summary text not null check (char_length(summary) between 1 and 1000),
  relevance_reasons text[] not null default '{}',
  risk_flags text[] not null default '{}',
  suggested_action text not null check (
    suggested_action in ('review', 'reply', 'schedule', 'dismiss', 'research')
  ),
  confidence numeric(4,3) not null check (confidence between 0 and 1),
  provider text not null,
  model text not null,
  prompt_version text not null,
  input_hash text not null check (char_length(input_hash) = 64),
  input_tokens integer,
  output_tokens integer,
  estimated_cost_usd numeric(12,6),
  created_at timestamptz not null default now()
);

create table public.enrichment_feedback (
  id uuid primary key default gen_random_uuid(),
  inbound_id uuid not null references public.inbound(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating text not null check (rating in ('useful', 'wrong', 'unsafe')),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (inbound_id, user_id)
);

create trigger enrichment_jobs_set_updated_at
before update on public.enrichment_jobs
for each row execute function public.set_updated_at();

alter table public.enrichment_jobs enable row level security;
alter table public.submission_enrichments enable row level security;
alter table public.enrichment_feedback enable row level security;

create policy enrichment_jobs_member_read
on public.enrichment_jobs for select to authenticated
using (public.is_company_member(company_id));

create policy submission_enrichments_member_read
on public.submission_enrichments for select to authenticated
using (public.is_company_member(company_id));

create policy enrichment_feedback_member_read
on public.enrichment_feedback for select to authenticated
using (public.is_company_member(company_id));

create policy enrichment_feedback_member_insert
on public.enrichment_feedback for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_company_member(company_id)
);

create policy enrichment_feedback_member_update
on public.enrichment_feedback for update to authenticated
using (
  user_id = auth.uid()
  and public.is_company_member(company_id)
)
with check (
  user_id = auth.uid()
  and public.is_company_member(company_id)
);

revoke all on public.enrichment_jobs, public.submission_enrichments, public.enrichment_feedback
from anon, authenticated;
grant select on public.enrichment_jobs, public.submission_enrichments to authenticated;
grant select, insert, update on public.enrichment_feedback to authenticated;
