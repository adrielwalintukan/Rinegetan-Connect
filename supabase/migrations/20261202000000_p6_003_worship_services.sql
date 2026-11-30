-- Migration: 20261202000000_p6_003_worship_services.sql
-- Duty roster per worship service and date (Jadwal Pelayanan). Weekly templates stay in public.schedules.

-- roles: [{ "section"?: text, "role": text, "names": [text, ...] }, ...]. Empty names are allowed so a
-- draft or a duplicated week keeps its list of roles; public pages skip roles without names.
create function private.worship_roles_valid(p_roles jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when pg_catalog.jsonb_typeof(p_roles) is distinct from 'array' then false
    when pg_catalog.jsonb_array_length(p_roles) > 40 then false
    else not exists (
      select 1
        from pg_catalog.jsonb_array_elements(p_roles) as element(item)
       where case
         when pg_catalog.jsonb_typeof(element.item) <> 'object' then true
         when exists (select 1 from pg_catalog.jsonb_object_keys(element.item) as key(name) where key.name not in ('section', 'role', 'names')) then true
         when pg_catalog.jsonb_typeof(element.item -> 'role') is distinct from 'string' then true
         when pg_catalog.char_length(element.item ->> 'role') not between 1 and 80 then true
         when element.item ->> 'role' <> pg_catalog.btrim(element.item ->> 'role') then true
         when element.item ? 'section' and pg_catalog.jsonb_typeof(element.item -> 'section') is distinct from 'string' then true
         when element.item ? 'section' and (pg_catalog.char_length(element.item ->> 'section') not between 1 and 80
           or element.item ->> 'section' <> pg_catalog.btrim(element.item ->> 'section')) then true
         when pg_catalog.jsonb_typeof(element.item -> 'names') is distinct from 'array' then true
         when pg_catalog.jsonb_array_length(element.item -> 'names') > 20 then true
         else exists (
           select 1
             from pg_catalog.jsonb_array_elements(element.item -> 'names') as person(name)
            where pg_catalog.jsonb_typeof(person.name) <> 'string'
               or pg_catalog.char_length(person.name #>> '{}') not between 1 and 120
               or person.name #>> '{}' <> pg_catalog.btrim(person.name #>> '{}')
         )
       end
    )
  end;
$$;

-- A CHECK constraint runs with the inserting role's privileges (see handoff §6).
revoke all on function private.worship_roles_valid(jsonb) from public, anon;
grant execute on function private.worship_roles_valid(jsonb) to authenticated, service_role;

create table public.worship_services (
  id uuid primary key default gen_random_uuid(),
  service_type text not null check (service_type in (
    'sabat', 'pemuda_advent', 'rabu_malam', 'dorkas_rumah_tangga', 'adventist_pria', 'bwa', 'kelompok_kecil'
  )),
  service_date date not null,
  start_time time without time zone not null,
  end_time time without time zone,
  location text not null default 'Gereja GMAHK Rinegetan'
    check (char_length(location) between 1 and 200 and location = btrim(location)),
  host_family text check (host_family is null or (char_length(host_family) between 1 and 200 and host_family = btrim(host_family))),
  notes text check (notes is null or (char_length(notes) between 1 and 1000 and notes = btrim(notes))),
  roles jsonb not null default '[]'::jsonb check (private.worship_roles_valid(roles)),
  status public.content_status not null default 'draft'::public.content_status,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint worship_services_time_order check (end_time is null or end_time > start_time)
);

create index worship_services_public_idx on public.worship_services (status, service_date);

create trigger worship_services_set_updated_at
before update on public.worship_services
for each row execute function private.set_updated_at();

-- Same audit shape as content tables, without a slug.
create function private.record_worship_service_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.worship_services := case when tg_op = 'DELETE' then old else new end;
  v_label text := v_row.service_type || ' ' || v_row.service_date::text;
  v_action text;
  v_changes jsonb;
begin
  if tg_op = 'INSERT' then
    v_action := 'content.created';
    v_changes := jsonb_build_object('title', v_label, 'status', new.status);
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    v_action := 'content.status_changed';
    v_changes := jsonb_build_object('title', v_label, 'old_status', old.status, 'new_status', new.status);
  elsif tg_op = 'UPDATE' then
    v_action := 'content.updated';
    v_changes := jsonb_build_object('title', v_label, 'status', new.status);
  else
    v_action := 'content.deleted';
    v_changes := jsonb_build_object(
      'title', v_label,
      'status', old.status,
      'reason', coalesce(nullif(current_setting('app.audit_reason', true), ''), 'Penghapusan permanen worship_services oleh Admin')
    );
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (auth.uid(), v_action, 'worship_services', v_row.id, v_changes);
  return v_row;
end;
$$;

revoke all on function private.record_worship_service_audit() from public, anon, authenticated;

create trigger worship_services_audit_mutation
after insert or update or delete on public.worship_services
for each row execute function private.record_worship_service_audit();

alter table public.worship_services enable row level security;
grant select on table public.worship_services to anon, authenticated;
grant insert, update, delete on table public.worship_services to authenticated;

create policy worship_services_select_policy on public.worship_services
for select to anon, authenticated
using (status = 'published'::public.content_status or (select private.is_editor_or_admin()));

create policy worship_services_insert_editor on public.worship_services
for insert to authenticated
with check ((select private.is_editor_or_admin()));

create policy worship_services_update_editor on public.worship_services
for update to authenticated
using ((select private.is_editor_or_admin()))
with check ((select private.is_editor_or_admin()));

create policy worship_services_delete_admin on public.worship_services
for delete to authenticated
using ((select private.is_admin()));

-- Permanent delete with a recorded reason now also covers the duty roster.
create or replace function public.delete_content_with_reason(p_entity text, p_id uuid, p_reason text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row jsonb;
begin
  if p_entity not in ('announcements', 'events', 'departments', 'schedules', 'media_assets', 'worship_services') then
    raise exception 'unsupported entity' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('app.audit_reason', p_reason, true);
  -- SECURITY INVOKER: the caller's RLS delete policy (Admin only) still decides.
  execute pg_catalog.format('delete from public.%I as t where t.id = $1 returning pg_catalog.to_jsonb(t.*)', p_entity)
    into v_row
    using p_id;
  return v_row;
end;
$$;
