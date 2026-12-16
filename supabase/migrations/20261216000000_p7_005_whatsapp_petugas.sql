-- Migration: 20261216000000_p7_005_whatsapp_petugas.sql
-- Personal WhatsApp contacts for people on duty (petugas), kept 7 days after the event; bot number id on the group setting.

create table public.kontak_petugas (
  id uuid primary key default gen_random_uuid(),
  worship_service_id uuid references public.worship_services(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  role text not null check (char_length(role) between 1 and 100),
  name text not null check (char_length(name) between 1 and 100),
  phone text not null check (phone ~ '^62[0-9]{8,13}@c\.us$'),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kontak_petugas_one_source check ((worship_service_id is null) <> (event_id is null))
);

create unique index kontak_petugas_service_uidx on public.kontak_petugas (worship_service_id, role, name)
  where worship_service_id is not null;
create unique index kontak_petugas_event_uidx on public.kontak_petugas (event_id, role, name)
  where event_id is not null;

create trigger kontak_petugas_set_updated_at
before update on public.kontak_petugas
for each row execute function private.set_updated_at();

alter table public.whatsapp_settings add column group_bot_id text;

alter table public.whatsapp_messages
  add column contact_id uuid references public.kontak_petugas(id) on delete set null;

alter table public.whatsapp_messages drop constraint whatsapp_messages_kind_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_kind_check
  check (kind in ('staff_notification', 'group_post', 'test', 'petugas'));
alter table public.whatsapp_messages drop constraint whatsapp_messages_source_table_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_source_table_check
  check (source_table in ('prayer_requests', 'visitor_submissions', 'study_interest_leads', 'announcements', 'worship_services', 'events'));

-- Same as before plus a kontak_petugas branch; the phone stays masked to its last 4 digits.
create or replace function private.record_whatsapp_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then pg_catalog.to_jsonb(old) else pg_catalog.to_jsonb(new) end;
  v_action text := case tg_op when 'INSERT' then 'content.created' when 'UPDATE' then 'content.updated' else 'content.deleted' end;
  v_changes jsonb;
begin
  if tg_table_name = 'whatsapp_recipients' then
    v_changes := pg_catalog.jsonb_build_object(
      'title', v_row ->> 'name',
      'phone', '***' || pg_catalog.right(pg_catalog.regexp_replace(v_row ->> 'phone', '@c\.us$', ''), 4),
      'active', v_row -> 'active');
  elsif tg_table_name = 'kontak_petugas' then
    v_changes := pg_catalog.jsonb_build_object(
      'title', v_row ->> 'name',
      'phone', '***' || pg_catalog.right(pg_catalog.regexp_replace(v_row ->> 'phone', '@c\.us$', ''), 4),
      'role', v_row ->> 'role');
  else
    v_changes := pg_catalog.jsonb_build_object('title', 'Pengaturan grup WhatsApp', 'group_name', v_row ->> 'group_name');
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (auth.uid(), v_action, tg_table_name,
    case when tg_table_name in ('whatsapp_recipients', 'kontak_petugas') then (v_row ->> 'id')::uuid end, v_changes);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger kontak_petugas_audit_mutation
after insert or update or delete on public.kontak_petugas
for each row execute function private.record_whatsapp_audit();

alter table public.kontak_petugas enable row level security;
grant select, insert, update, delete on table public.kontak_petugas to authenticated;

create policy kontak_petugas_staff on public.kontak_petugas
for all to authenticated
using (
  (worship_service_id is not null and (select private.has_permission('ibadah.kelola')))
  or (event_id is not null and (select private.has_permission('konten.kelola'))))
with check (
  (worship_service_id is not null and (select private.has_permission('ibadah.kelola')))
  or (event_id is not null and (select private.has_permission('konten.kelola'))));

-- SECURITY INVOKER: RLS decides who may write. p_contacts = [{role, name, phone, position}], phone already normalized.
create function public.save_kontak_petugas(p_source_table text, p_source_id uuid, p_contacts jsonb)
returns setof public.kontak_petugas
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_col text;
begin
  if p_source_table not in ('worship_services', 'events') or p_source_id is null
    or p_contacts is null or pg_catalog.jsonb_typeof(p_contacts) <> 'array' then
    raise exception 'kontak_petugas_source_invalid' using errcode = '22023';
  end if;
  v_col := case p_source_table when 'worship_services' then 'worship_service_id' else 'event_id' end;

  -- $2 is the payload; no temp table so the function can run twice in one transaction.
  execute pg_catalog.format($q$
    delete from public.kontak_petugas k where k.%1$I = $1
      and not exists (select 1 from pg_catalog.jsonb_to_recordset($2) as i(role text, name text) where i.role = k.role and i.name = k.name)$q$, v_col)
    using p_source_id, p_contacts;
  execute pg_catalog.format($q$
    update public.kontak_petugas k set phone = i.phone, position = coalesce(i.position, 0)
      from pg_catalog.jsonb_to_recordset($2) as i(role text, name text, phone text, position integer)
      where k.%1$I = $1 and i.role = k.role and i.name = k.name
        and (k.phone, k.position) is distinct from (i.phone, coalesce(i.position, 0))$q$, v_col)
    using p_source_id, p_contacts;
  execute pg_catalog.format($q$
    insert into public.kontak_petugas (%1$I, role, name, phone, position)
      select $1, i.role, i.name, i.phone, coalesce(i.position, 0)
      from pg_catalog.jsonb_to_recordset($2) as i(role text, name text, phone text, position integer)
      where not exists (select 1 from public.kontak_petugas k where k.%1$I = $1 and k.role = i.role and k.name = i.name)$q$, v_col)
    using p_source_id, p_contacts;

  return query execute pg_catalog.format(
    'select * from public.kontak_petugas k where k.%1$I = $1 order by k.position, k.created_at', v_col) using p_source_id;
end;
$$;

revoke all on function public.save_kontak_petugas(text, uuid, jsonb) from public, anon;
grant execute on function public.save_kontak_petugas(text, uuid, jsonb) to authenticated, service_role;

-- Retention: contacts go 7 days after the event date (Asia/Makassar). Cron / service role only.
create function public.purge_expired_kontak_petugas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (pg_catalog.now() at time zone 'Asia/Makassar')::date;
  v_count integer;
begin
  -- The send log also holds the number in chat_id: mask it to the last 4 digits before the contact goes.
  update public.whatsapp_messages m
  set chat_id = '***' || pg_catalog.right(pg_catalog.regexp_replace(m.chat_id, '@c\.us$', ''), 4)
  where m.kind = 'petugas' and m.chat_id like '%@c.us'
    -- expired source, or the source row is gone (source_id has no FK)
    and (coalesce((select s.service_date + 7 < v_today from public.worship_services s where m.source_table = 'worship_services' and s.id = m.source_id), m.source_table = 'worship_services')
      or coalesce((select (e.ends_at at time zone 'Asia/Makassar')::date + 7 < v_today from public.events e where m.source_table = 'events' and e.id = m.source_id), m.source_table = 'events'));
  with gone as (
    delete from public.kontak_petugas k
    where exists (select 1 from public.worship_services s where s.id = k.worship_service_id and s.service_date + 7 < v_today)
       or exists (select 1 from public.events e where e.id = k.event_id and (e.ends_at at time zone 'Asia/Makassar')::date + 7 < v_today)
    returning 1)
  select pg_catalog.count(*)::integer into v_count from gone;
  return v_count;
end;
$$;

revoke all on function public.purge_expired_kontak_petugas() from public, anon, authenticated;
grant execute on function public.purge_expired_kontak_petugas() to service_role;
