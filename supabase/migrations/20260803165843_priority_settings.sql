create function public.replace_priorities(
  target_company_id uuid,
  priority_types text[],
  priority_details jsonb default '{}'::jsonb
)
returns setof public.priorities
language plpgsql
security definer
set search_path = ''
as $$
declare
  priority_type text;
begin
  if not public.is_company_member(target_company_id) then
    raise exception 'company_not_found';
  end if;
  if coalesce(array_length(priority_types, 1), 0) < 1
    or array_length(priority_types, 1) > 5 then
    raise exception 'invalid_priorities';
  end if;
  if exists (
    select 1
    from unnest(priority_types) selected(type)
    where selected.type not in ('raise', 'hire', 'partner', 'distro', 'cust')
  ) then
    raise exception 'invalid_priorities';
  end if;

  delete from public.priorities where company_id = target_company_id;

  foreach priority_type in array priority_types loop
    insert into public.priorities (company_id, type, details)
    values (
      target_company_id,
      priority_type,
      left(coalesce(priority_details ->> priority_type, ''), 500)
    );
  end loop;

  return query
  select *
  from public.priorities
  where company_id = target_company_id
  order by created_at;
end;
$$;

revoke all on function public.replace_priorities(uuid, text[], jsonb)
from public, anon;
grant execute on function public.replace_priorities(uuid, text[], jsonb)
to authenticated;
