begin;
create table public.catalog_seo (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 1,
  published bigint not null default 0,
  target bigint not null default 0,
  request_id uuid,
  stage text not null default 'idle' check (stage in ('idle','sending','accepted','running','failed')),
  changed_at timestamptz not null default now(),
  published_at timestamptz
);
insert into public.catalog_seo default values;
alter table public.catalog_seo enable row level security;
revoke all on public.catalog_seo from public, anon, authenticated;
grant select on public.catalog_seo to authenticated;
create policy "Admins read SEO state" on public.catalog_seo for select to authenticated using (public.is_admin());

create function public.mark_catalog_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - 'updated_at') = (to_jsonb(new) - 'updated_at') then
    return null;
  end if;
  update public.catalog_seo set revision = revision + 1 where singleton;
  return null;
end;
$$;
revoke all on function public.mark_catalog_change() from public, anon, authenticated;
create trigger seo_product after insert or update or delete on public.products
for each row execute function public.mark_catalog_change();
create trigger seo_image after insert or update or delete on public.product_images
for each row execute function public.mark_catalog_change();
create trigger seo_identifier after insert or update or delete on public.product_identifiers
for each row execute function public.mark_catalog_change();

-- Serialize competing requests and ignore late callbacks for superseded builds.
create function public.transition_catalog_seo(action text, ticket uuid) returns boolean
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
    update public.catalog_seo set target = revision, request_id = ticket, stage = 'sending', changed_at = now();
  elsif action = 'main' then
    -- A serialized main deployment also rebuilds the whole catalog.
    update public.catalog_seo set target = revision, request_id = ticket, stage = 'running', changed_at = now();
  elsif s.request_id is distinct from ticket then return false;
  elsif action = 'accept' and s.stage = 'sending' then
    update public.catalog_seo set stage = 'accepted', changed_at = now();
  elsif action = 'start' and s.stage in ('sending','accepted') then
    update public.catalog_seo set stage = 'running', changed_at = now();
  elsif action = 'success' and s.stage = 'running' then
    update public.catalog_seo set published = target, stage = 'idle', published_at = now(), changed_at = now();
  elsif (action = 'failure' and s.stage in ('sending','accepted','running'))
     or (action = 'reject' and s.stage = 'sending') then
    update public.catalog_seo set stage = 'failed', changed_at = now();
  else return false;
  end if;
  return true;
end;
$$;
revoke all on function public.transition_catalog_seo(text,uuid) from public, anon, authenticated;
grant execute on function public.transition_catalog_seo(text,uuid) to service_role;
commit;
