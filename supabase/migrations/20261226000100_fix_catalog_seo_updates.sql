begin;
-- Scope every transition to the single state row for safe-update enforcement.
create or replace function public.transition_catalog_seo(action text, ticket uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  s public.catalog_seo%rowtype;
begin
  select * into strict s from public.catalog_seo where singleton for update;
  if ticket is null then return false; end if;
  if action = 'reserve' then
    if s.revision <= s.published or
      (s.stage in ('sending','accepted','running') and s.changed_at > now() - interval '45 minutes')
      then return false; end if;
    update public.catalog_seo set target = revision, request_id = ticket, stage = 'sending', changed_at = now() where singleton = true;
  elsif action = 'main' then
    -- A serialized main deployment also rebuilds the whole catalog.
    update public.catalog_seo set target = revision, request_id = ticket, stage = 'running', changed_at = now() where singleton = true;
  elsif s.request_id is distinct from ticket then return false;
  elsif action = 'accept' and s.stage = 'sending' then
    update public.catalog_seo set stage = 'accepted', changed_at = now() where singleton = true;
  elsif action = 'start' and s.stage in ('sending','accepted') then
    update public.catalog_seo set stage = 'running', changed_at = now() where singleton = true;
  elsif action = 'success' and s.stage = 'running' then
    update public.catalog_seo set published = target, stage = 'idle', published_at = now(), changed_at = now() where singleton = true;
  elsif (action = 'failure' and s.stage in ('sending','accepted','running'))
     or (action = 'reject' and s.stage = 'sending') then
    update public.catalog_seo set stage = 'failed', changed_at = now() where singleton = true;
  else return false;
  end if;
  return true;
end;
$$;
revoke all on function public.transition_catalog_seo(text,uuid) from public, anon, authenticated;
grant execute on function public.transition_catalog_seo(text,uuid) to service_role;
commit;
