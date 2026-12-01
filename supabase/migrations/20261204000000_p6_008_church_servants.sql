-- Migration: 20261204000000_p6_008_church_servants.sql
-- Pelayan Jemaat: people and their assignments per term year (ketua, sekretaris, bendahara, majelis, departemen,
-- diakon, diakones). One person can hold several assignments but has one photo, so people and assignments are
-- separate tables. Design: docs/superpowers/specs/2026-12-01-pelayan-jemaat-design.md.

create table public.church_people (
  id uuid primary key default gen_random_uuid(),
  full_name text not null
    check (char_length(full_name) between 1 and 120 and full_name = btrim(full_name)),
  honorific text
    check (honorific is null or (char_length(honorific) between 1 and 20 and honorific = btrim(honorific))),
  -- Public pages show this photo only while the asset is published, consent is granted and it is not hidden.
  photo_asset_id uuid references public.media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Same person regardless of case and repeated spaces; honorifics live in their own column.
create unique index church_people_name_key
  on public.church_people ((pg_catalog.lower(pg_catalog.regexp_replace(full_name, '\s+', ' ', 'g'))));

create table public.church_assignments (
  id uuid primary key default gen_random_uuid(),
  term_year smallint not null check (term_year between 2000 and 2100),
  person_id uuid not null references public.church_people(id) on delete cascade,
  category text not null check (category in ('pimpinan', 'majelis', 'departemen', 'diakon', 'diakones')),
  -- pimpinan: "Ketua Jemaat", "Sekretaris Jemaat", ...; departemen: the department name; otherwise empty.
  unit text not null default ''
    check (char_length(unit) <= 120 and unit = btrim(unit)),
  role text not null
    check (char_length(role) between 1 and 60 and role = btrim(role)),
  position integer not null default 0 check (position between 0 and 9999),
  status public.content_status not null default 'draft'::public.content_status,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint church_assignments_unit_required check ((category in ('pimpinan', 'departemen')) = (unit <> ''))
);

create unique index church_assignments_unique
  on public.church_assignments (term_year, person_id, category, unit, role);
create index church_assignments_public_idx
  on public.church_assignments (status, term_year, category, position);
create index church_assignments_person_idx on public.church_assignments (person_id);

create trigger church_people_set_updated_at
before update on public.church_people
for each row execute function private.set_updated_at();

create trigger church_assignments_set_updated_at
before update on public.church_assignments
for each row execute function private.set_updated_at();

-- Same audit shape as the other content tables, without a slug.
create function private.record_church_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then pg_catalog.to_jsonb(old) else pg_catalog.to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'UPDATE' then pg_catalog.to_jsonb(old) end;
  v_label text;
  v_action text;
  v_changes jsonb;
begin
  if tg_table_name = 'church_people' then
    v_label := v_row ->> 'full_name';
  else
    v_label := (v_row ->> 'term_year') || ' ' || (v_row ->> 'category') || ' ' || (v_row ->> 'role') || ' '
      || coalesce((select p.full_name from public.church_people p where p.id = (v_row ->> 'person_id')::uuid), '?');
  end if;

  if tg_op = 'INSERT' then
    v_action := 'content.created';
    v_changes := pg_catalog.jsonb_build_object('title', v_label, 'status', v_row ->> 'status');
  elsif tg_op = 'UPDATE' and v_old ->> 'status' is distinct from v_row ->> 'status' then
    v_action := 'content.status_changed';
    v_changes := pg_catalog.jsonb_build_object('title', v_label, 'old_status', v_old ->> 'status', 'new_status', v_row ->> 'status');
  elsif tg_op = 'UPDATE' then
    v_action := 'content.updated';
    v_changes := pg_catalog.jsonb_build_object('title', v_label, 'status', v_row ->> 'status');
  else
    v_action := 'content.deleted';
    v_changes := pg_catalog.jsonb_build_object(
      'title', v_label,
      'status', v_row ->> 'status',
      'reason', coalesce(nullif(pg_catalog.current_setting('app.audit_reason', true), ''), 'Penghapusan permanen ' || tg_table_name || ' oleh Admin')
    );
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (auth.uid(), v_action, tg_table_name, (v_row ->> 'id')::uuid, v_changes);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.record_church_audit() from public, anon, authenticated;

create trigger church_people_audit_mutation
after insert or update or delete on public.church_people
for each row execute function private.record_church_audit();

create trigger church_assignments_audit_mutation
after insert or update or delete on public.church_assignments
for each row execute function private.record_church_audit();

alter table public.church_people enable row level security;
alter table public.church_assignments enable row level security;

grant select on table public.church_people, public.church_assignments to anon, authenticated;
grant insert, update, delete on table public.church_people, public.church_assignments to authenticated;

create policy church_assignments_select_policy on public.church_assignments
for select to anon, authenticated
using (status = 'published'::public.content_status or (select private.is_editor_or_admin()));

-- A person is public only through a published assignment.
create policy church_people_select_policy on public.church_people
for select to anon, authenticated
using (
  (select private.is_editor_or_admin())
  or exists (
    select 1 from public.church_assignments a
     where a.person_id = church_people.id and a.status = 'published'::public.content_status
  )
);

create policy church_people_insert_editor on public.church_people
for insert to authenticated with check ((select private.is_editor_or_admin()));
create policy church_people_update_editor on public.church_people
for update to authenticated
using ((select private.is_editor_or_admin())) with check ((select private.is_editor_or_admin()));
create policy church_people_delete_admin on public.church_people
for delete to authenticated using ((select private.is_admin()));

create policy church_assignments_insert_editor on public.church_assignments
for insert to authenticated with check ((select private.is_editor_or_admin()));
create policy church_assignments_update_editor on public.church_assignments
for update to authenticated
using ((select private.is_editor_or_admin())) with check ((select private.is_editor_or_admin()));
create policy church_assignments_delete_admin on public.church_assignments
for delete to authenticated using ((select private.is_admin()));

-- Permanent delete with a recorded reason now also covers both tables.
create or replace function public.delete_content_with_reason(p_entity text, p_id uuid, p_reason text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row jsonb;
begin
  if p_entity not in ('announcements', 'events', 'departments', 'schedules', 'media_assets', 'worship_services',
                      'church_people', 'church_assignments') then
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

-- Bulk import for one term year. p_rows: [{ category, unit, role, position, full_name, honorific? }, ...].
-- SECURITY INVOKER, so RLS still limits it to active Editor and Admin. People are matched by normalised name and
-- reused; assignments that already exist are skipped. Everything lands as draft; one failure rolls back all of it.
create or replace function public.import_church_assignments(p_term_year integer, p_rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item jsonb;
  v_person uuid;
  v_created boolean;
  v_count integer;
  v_people integer := 0;
  v_added integer := 0;
  v_skipped integer := 0;
begin
  if p_term_year is null or p_term_year not between 2000 and 2100 then
    raise exception 'invalid term year' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_typeof(p_rows) is distinct from 'array' or pg_catalog.jsonb_array_length(p_rows) not between 1 and 400 then
    raise exception 'rows must be an array of 1 to 400 items' using errcode = '22023';
  end if;

  for v_item in select * from pg_catalog.jsonb_array_elements(p_rows) loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object' then
      raise exception 'each row must be an object' using errcode = '22023';
    end if;

    insert into public.church_people (full_name, honorific)
    values (v_item ->> 'full_name', nullif(v_item ->> 'honorific', ''))
    on conflict ((pg_catalog.lower(pg_catalog.regexp_replace(full_name, '\s+', ' ', 'g'))))
    do update set honorific = coalesce(public.church_people.honorific, excluded.honorific)
    returning id, (xmax = 0) into v_person, v_created;
    if v_created then v_people := v_people + 1; end if;

    insert into public.church_assignments (term_year, person_id, category, unit, role, position, status)
    values (p_term_year, v_person, v_item ->> 'category', coalesce(v_item ->> 'unit', ''), v_item ->> 'role',
            coalesce((v_item ->> 'position')::integer, 0), 'draft')
    on conflict (term_year, person_id, category, unit, role) do nothing;
    get diagnostics v_count = row_count;
    if v_count = 1 then v_added := v_added + 1; else v_skipped := v_skipped + 1; end if;
  end loop;

  return pg_catalog.jsonb_build_object('people_created', v_people, 'assignments_created', v_added, 'assignments_skipped', v_skipped);
end;
$$;

revoke all on function public.import_church_assignments(integer, jsonb) from public, anon;
grant execute on function public.import_church_assignments(integer, jsonb) to authenticated;
