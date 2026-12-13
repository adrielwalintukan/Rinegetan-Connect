-- supabase/migrations/20261208000000_p6_014_ibadah_satu_input.sql
-- 1. Departemen is retired: Pelayan Jemaat (church_assignments, category 'departemen') already lists the units.
--    Production had 0 departments, 0 rows pointing at one and 0 audit rows on 2026-12-02, so nothing is lost.
-- 2. A worship service can opt in to the home page "Pengumuman Jemaat" strip, so its roster is typed once.

create or replace function public.delete_content_with_reason(p_entity text, p_id uuid, p_reason text)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  v_row jsonb;
begin
  if p_entity not in ('announcements', 'events', 'schedules', 'media_assets', 'worship_services',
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

alter table public.announcements drop column department_id;
alter table public.events drop column department_id;
alter table public.schedules drop column department_id;
alter table public.media_albums drop column department_id;
drop table public.departments;

alter table public.worship_services
  add column announce boolean not null default false;
comment on column public.worship_services.announce is 'Also shown in the home page Pengumuman Jemaat strip while upcoming.';
