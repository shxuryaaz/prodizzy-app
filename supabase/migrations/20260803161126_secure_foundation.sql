create table public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  website text check (website is null or char_length(website) <= 500),
  stage text not null check (stage in ('Idea', 'Pre-seed', 'Seed', 'Series A', 'Growth')),
  slug text unique not null check (
    char_length(slug) between 2 and 80
    and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table public.priorities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  type text not null check (type in ('raise', 'hire', 'partner', 'distro', 'cust')),
  details text not null default '' check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  unique (company_id, type)
);

create table public.inbound (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  company text not null check (char_length(company) between 1 and 100),
  linkedin text not null default '' check (char_length(linkedin) <= 500),
  website text not null default '' check (char_length(website) <= 500),
  category text not null check (category in ('Investor', 'Candidate', 'Partner', 'Creator', 'Media', 'Other')),
  why text not null check (char_length(why) between 10 and 2000),
  relevant text not null check (char_length(relevant) between 10 and 2000),
  status text not null default 'new' check (status in ('new', 'reviewing', 'actioned', 'dismissed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index inbound_company_created_idx on public.inbound (company_id, created_at desc);
create index priorities_company_idx on public.priorities (company_id);
create index company_members_user_idx on public.company_members (user_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger companies_set_updated_at
before update on public.companies
for each row execute function public.set_updated_at();

create trigger inbound_set_updated_at
before update on public.inbound
for each row execute function public.set_updated_at();

create function public.add_company_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.company_members (company_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger companies_add_owner
after insert on public.companies
for each row execute function public.add_company_owner();

create function public.is_company_member(target_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_members
    where company_id = target_company_id
      and user_id = auth.uid()
  );
$$;

create function public.create_company_with_priorities(
  company_name text,
  company_website text,
  company_stage text,
  priority_types text[],
  priority_details jsonb default '{}'::jsonb
)
returns public.companies
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_company public.companies;
  base_slug text;
  final_slug text;
  priority_type text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if exists (
    select 1 from public.company_members where user_id = auth.uid()
  ) then
    raise exception 'You already belong to a company';
  end if;

  base_slug := trim(both '-' from regexp_replace(lower(company_name), '[^a-z0-9]+', '-', 'g'));
  if char_length(base_slug) < 2 or base_slug in ('dashboard', 'onboarding', 'contact', 'login', 'auth', 'api') then
    base_slug := 'company';
  end if;
  final_slug := left(base_slug, 72);

  while exists (select 1 from public.companies where slug = final_slug) loop
    final_slug := left(base_slug, 65) || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  end loop;

  insert into public.companies (owner_id, name, website, stage, slug)
  values (
    auth.uid(),
    trim(company_name),
    nullif(trim(company_website), ''),
    company_stage,
    final_slug
  )
  returning * into created_company;

  foreach priority_type in array priority_types loop
    insert into public.priorities (company_id, type, details)
    values (
      created_company.id,
      priority_type,
      coalesce(priority_details ->> priority_type, '')
    );
  end loop;

  return created_company;
end;
$$;

create function public.submit_inbound(
  company_slug text,
  submitter_name text,
  submitter_company text,
  submitter_linkedin text,
  submitter_website text,
  submission_category text,
  submission_why text,
  submission_relevant text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_company_id uuid;
  submission_id uuid;
begin
  select id into target_company_id
  from public.companies
  where slug = company_slug;

  if target_company_id is null then
    raise exception 'Company not found';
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

  return submission_id;
end;
$$;

alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.priorities enable row level security;
alter table public.inbound enable row level security;

create policy companies_public_read
on public.companies for select to anon
using (true);

create policy companies_member_read
on public.companies for select to authenticated
using (public.is_company_member(id));

create policy companies_owner_update
on public.companies for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy members_member_read
on public.company_members for select to authenticated
using (public.is_company_member(company_id));

create policy priorities_public_read
on public.priorities for select to anon
using (true);

create policy priorities_member_read
on public.priorities for select to authenticated
using (public.is_company_member(company_id));

create policy priorities_member_manage
on public.priorities for all to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

create policy inbound_member_read
on public.inbound for select to authenticated
using (public.is_company_member(company_id));

create policy inbound_member_update
on public.inbound for update to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

revoke all on public.companies, public.company_members, public.priorities, public.inbound
from anon, authenticated;

grant select (id, name, website, stage, slug, created_at)
on public.companies to anon;
grant select on public.companies to authenticated;
grant update (name, website, stage) on public.companies to authenticated;

grant select (id, company_id, type)
on public.priorities to anon;
grant select, insert, update, delete on public.priorities to authenticated;

grant select, update (status) on public.inbound to authenticated;
grant select on public.company_members to authenticated;

revoke all on function public.create_company_with_priorities(text, text, text, text[], jsonb)
from public, anon;
grant execute on function public.create_company_with_priorities(text, text, text, text[], jsonb)
to authenticated;

revoke all on function public.submit_inbound(text, text, text, text, text, text, text, text)
from public;
grant execute on function public.submit_inbound(text, text, text, text, text, text, text, text)
to anon, authenticated;
