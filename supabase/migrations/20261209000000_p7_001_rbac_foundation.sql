-- supabase/migrations/20261209000000_p7_001_rbac_foundation.sql
-- P7-001 RBAC foundation: roles, a permission catalog ('modul.aksi') and a role x permission matrix, read by
-- private.has_permission(). The old role values stay as role codes (admin = Superadmin, editor = Editor konten),
-- so existing accounts, functions and fixtures keep working. Effective rights do not change for admin or editor.

-- 1. Roles, catalog, matrix -------------------------------------------------------------------------------

create table public.roles (
  code text primary key check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null unique check (char_length(name) between 1 and 60 and name = btrim(name)),
  description text check (description is null or (char_length(description) between 1 and 300 and description = btrim(description))),
  is_system boolean not null default false,
  position integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger roles_set_updated_at before update on public.roles
for each row execute function private.set_updated_at();

create table public.permissions (
  code text primary key check (code ~ '^[a-z_]+\.[a-z_]+$'),
  module text not null,
  label text not null,
  sensitive boolean not null default false,
  position integer not null
);

create table public.role_permissions (
  role_code text not null references public.roles(code) on update cascade on delete cascade,
  permission_code text not null references public.permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);

insert into public.roles (code, name, description, is_system, position) values
  ('admin', 'Superadmin', 'Semua hak, termasuk mengatur hak akses.', true, 1),
  ('editor', 'Editor konten', 'Mengelola konten, jadwal, pelajaran, media, dan Pelayan Jemaat tanpa menghapus.', true, 2),
  ('pastoral', 'Pastoral', 'Permohonan doa, kunjungan, dan minat belajar.', false, 3),
  ('ketua_jemaat', 'Ketua Jemaat', 'Melihat semua modul, data pastoral, dan log audit.', false, 4),
  ('sekretaris_jemaat', 'Sekretaris Jemaat', 'Hak Editor konten, menghapus data jemaat, dan melihat log audit.', false, 5),
  ('bendahara', 'Bendahara', 'Dasbor saja sampai modul keuangan dibuat.', false, 6);

insert into public.permissions (code, module, label, sensitive, position) values
  ('dasbor.lihat', 'Dasbor', 'Membuka Portal Staff dan dasbor', false, 1),
  ('dasbor.statistik', 'Dasbor', 'Melihat statistik kunjungan situs', false, 2),
  ('konten.lihat', 'Pengumuman dan Kegiatan', 'Melihat', false, 10),
  ('konten.kelola', 'Pengumuman dan Kegiatan', 'Menambah, mengubah, dan menerbitkan', false, 11),
  ('konten.hapus', 'Pengumuman dan Kegiatan', 'Menghapus permanen', false, 12),
  ('ibadah.lihat', 'Ibadah dan Jadwal', 'Melihat', false, 20),
  ('ibadah.kelola', 'Ibadah dan Jadwal', 'Menambah, mengubah, dan menerbitkan', false, 21),
  ('ibadah.hapus', 'Ibadah dan Jadwal', 'Menghapus permanen', false, 22),
  ('pelajaran.lihat', 'Pelajari Alkitab', 'Melihat', false, 30),
  ('pelajaran.kelola', 'Pelajari Alkitab', 'Menambah, mengubah, menerbitkan, dan mengimpor', false, 31),
  ('pelajaran.hapus', 'Pelajari Alkitab', 'Menghapus permanen', false, 32),
  ('pelajaran.setujui_impor', 'Pelajari Alkitab', 'Menyetujui impor pelajaran', false, 33),
  ('media.lihat', 'Media dan Banner', 'Melihat', false, 40),
  ('media.kelola', 'Media dan Banner', 'Mengunggah, mengubah, menerbitkan, dan mengatur banner', false, 41),
  ('media.hapus', 'Media dan Banner', 'Menghapus permanen', false, 42),
  ('jemaat.lihat', 'Pelayan Jemaat', 'Melihat', false, 50),
  ('jemaat.kelola', 'Pelayan Jemaat', 'Menambah, mengubah, menerbitkan, dan mengimpor', false, 51),
  ('jemaat.hapus', 'Pelayan Jemaat', 'Menghapus permanen', false, 52),
  ('pastoral.doa', 'Pastoral', 'Permohonan doa', true, 60),
  ('pastoral.kunjungan', 'Pastoral', 'Permintaan kunjungan', true, 61),
  ('pastoral.minat', 'Pastoral', 'Minat belajar Alkitab', true, 62),
  ('pastoral.bersihkan', 'Pastoral', 'Membersihkan data pastoral kedaluwarsa', true, 63),
  ('notifikasi.kelola', 'Notifikasi Jemaat', 'Melihat dan mengirim notifikasi', false, 70),
  ('audit.lihat', 'Log Audit', 'Melihat log audit', false, 80),
  ('staf.kelola', 'Kelola Staf', 'Mengundang, menonaktifkan, dan mengganti peran staf', false, 90),
  ('hak_akses.kelola', 'Hak Akses', 'Mengatur peran dan hak akses', false, 100);

insert into public.role_permissions (role_code, permission_code)
select 'editor', code from public.permissions
 where code in ('dasbor.lihat', 'dasbor.statistik', 'konten.lihat', 'konten.kelola', 'ibadah.lihat', 'ibadah.kelola',
                'pelajaran.lihat', 'pelajaran.kelola', 'media.lihat', 'media.kelola', 'jemaat.lihat', 'jemaat.kelola', 'notifikasi.kelola')
union all
select 'pastoral', code from public.permissions
 where code in ('dasbor.lihat', 'pastoral.doa', 'pastoral.kunjungan', 'pastoral.minat', 'jemaat.lihat')
union all
select 'ketua_jemaat', code from public.permissions
 where code like '%.lihat' or code in ('dasbor.statistik', 'pastoral.doa', 'pastoral.kunjungan', 'pastoral.minat')
union all
select 'sekretaris_jemaat', permission_code from (values
  ('dasbor.lihat'), ('dasbor.statistik'), ('konten.lihat'), ('konten.kelola'), ('ibadah.lihat'), ('ibadah.kelola'),
  ('pelajaran.lihat'), ('pelajaran.kelola'), ('media.lihat'), ('media.kelola'), ('jemaat.lihat'), ('jemaat.kelola'),
  ('notifikasi.kelola'), ('jemaat.hapus'), ('audit.lihat')) as v(permission_code)
union all
select 'bendahara', 'dasbor.lihat';

-- Readable by signed-in users (the Portal Staff shows role names); written only by later SECURITY DEFINER functions.
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
revoke all on table public.roles, public.permissions, public.role_permissions from public, anon, authenticated;
grant select on table public.roles, public.permissions, public.role_permissions to authenticated;
create policy roles_select_authenticated on public.roles for select to authenticated using (true);
create policy permissions_select_authenticated on public.permissions for select to authenticated using (true);
create policy role_permissions_select_authenticated on public.role_permissions for select to authenticated using (true);

-- 2. staff_roles.role: enum -> text that names a role -------------------------------------------------------

alter table public.staff_roles alter column role type text using role::text;
alter table public.staff_roles
  add constraint staff_roles_role_fkey foreign key (role) references public.roles(code) on update cascade on delete restrict;

-- The two existing helpers compared against the enum; they now compare text (same meaning).
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id
    where staff_role.user_id = (select auth.uid())
      and staff_role.role = 'admin'
      and profile.is_active
  );
$$;

create or replace function private.is_editor_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id
    where staff_role.user_id = (select auth.uid())
      and staff_role.role in ('admin', 'editor')
      and profile.is_active
  );
$$;

-- 3. Permission checks --------------------------------------------------------------------------------------

-- True when the signed-in account is active and its role grants p_code. Superadmin (admin) has every code.
create function private.has_permission(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id and profile.is_active
    where staff_role.user_id = (select auth.uid())
      and (
        (staff_role.role = 'admin' and exists (select 1 from public.permissions where code = p_code))
        or exists (
          select 1 from public.role_permissions as rp
          where rp.role_code = staff_role.role and rp.permission_code = p_code
        )
      )
  );
$$;
-- anon also evaluates staff policies (OR-ed with public-read ones); it gets false because auth.uid() is null.
revoke all on function private.has_permission(text) from public;
grant execute on function private.has_permission(text) to anon, authenticated;

-- The signed-in account's permission codes, for the Portal Staff server; empty when not active staff.
create function public.my_permissions()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(p.code order by p.position), '{}'::text[])
  from public.permissions as p
  where exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id and profile.is_active
    where staff_role.user_id = (select auth.uid())
      and (staff_role.role = 'admin'
        or exists (select 1 from public.role_permissions as rp where rp.role_code = staff_role.role and rp.permission_code = p.code))
  );
$$;
revoke all on function public.my_permissions() from public, anon;
grant execute on function public.my_permissions() to authenticated;

-- 4. Policies: each old role check becomes the mapped right (generated from the previous definitions; bodies otherwise unchanged).

drop policy album_assets_admin_delete on public.album_assets;
create policy album_assets_admin_delete on public.album_assets as permissive for delete to authenticated
  using (private.has_permission('media.hapus'));

drop policy album_assets_staff_insert on public.album_assets;
create policy album_assets_staff_insert on public.album_assets as permissive for insert to authenticated
  with check (private.has_permission('media.kelola'));

drop policy album_assets_staff_select on public.album_assets;
create policy album_assets_staff_select on public.album_assets as permissive for select to authenticated
  using ((((EXISTS ( SELECT 1
   FROM media_albums ma
  WHERE ((ma.id = album_assets.album_id) AND (ma.status = 'published'::content_status)))) AND (EXISTS ( SELECT 1
   FROM media_assets ast
  WHERE ((ast.id = album_assets.asset_id) AND (ast.status = 'published'::content_status) AND (ast.consent_status = 'approved'::consent_status) AND (ast.hidden_at IS NULL))))) OR private.has_permission('media.lihat')));

drop policy album_assets_staff_update on public.album_assets;
create policy album_assets_staff_update on public.album_assets as permissive for update to authenticated
  using (private.has_permission('media.kelola'))
  with check (private.has_permission('media.kelola'));

drop policy announcements_delete_admin on public.announcements;
create policy announcements_delete_admin on public.announcements as permissive for delete to authenticated
  using (( SELECT private.has_permission('konten.hapus') AS has_permission));

drop policy announcements_insert_editor on public.announcements;
create policy announcements_insert_editor on public.announcements as permissive for insert to authenticated
  with check (( SELECT private.has_permission('konten.kelola') AS has_permission));

drop policy announcements_select_policy on public.announcements;
create policy announcements_select_policy on public.announcements as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('konten.lihat') AS has_permission)));

drop policy announcements_update_editor on public.announcements;
create policy announcements_update_editor on public.announcements as permissive for update to authenticated
  using (( SELECT private.has_permission('konten.kelola') AS has_permission))
  with check (( SELECT private.has_permission('konten.kelola') AS has_permission));

drop policy audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin on public.audit_logs as permissive for select to authenticated
  using (( SELECT private.has_permission('audit.lihat') AS has_permission));

drop policy church_assignments_delete_admin on public.church_assignments;
create policy church_assignments_delete_admin on public.church_assignments as permissive for delete to authenticated
  using (( SELECT private.has_permission('jemaat.hapus') AS has_permission));

drop policy church_assignments_insert_editor on public.church_assignments;
create policy church_assignments_insert_editor on public.church_assignments as permissive for insert to authenticated
  with check (( SELECT private.has_permission('jemaat.kelola') AS has_permission));

drop policy church_assignments_select_policy on public.church_assignments;
create policy church_assignments_select_policy on public.church_assignments as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('jemaat.lihat') AS has_permission)));

drop policy church_assignments_update_editor on public.church_assignments;
create policy church_assignments_update_editor on public.church_assignments as permissive for update to authenticated
  using (( SELECT private.has_permission('jemaat.kelola') AS has_permission))
  with check (( SELECT private.has_permission('jemaat.kelola') AS has_permission));

drop policy church_people_delete_admin on public.church_people;
create policy church_people_delete_admin on public.church_people as permissive for delete to authenticated
  using (( SELECT private.has_permission('jemaat.hapus') AS has_permission));

drop policy church_people_insert_editor on public.church_people;
create policy church_people_insert_editor on public.church_people as permissive for insert to authenticated
  with check (( SELECT private.has_permission('jemaat.kelola') AS has_permission));

drop policy church_people_select_policy on public.church_people;
create policy church_people_select_policy on public.church_people as permissive for select to anon, authenticated
  using ((( SELECT private.has_permission('jemaat.lihat') AS has_permission) OR (EXISTS ( SELECT 1
   FROM church_assignments a
  WHERE ((a.person_id = church_people.id) AND (a.status = 'published'::content_status))))));

drop policy church_people_update_editor on public.church_people;
create policy church_people_update_editor on public.church_people as permissive for update to authenticated
  using (( SELECT private.has_permission('jemaat.kelola') AS has_permission))
  with check (( SELECT private.has_permission('jemaat.kelola') AS has_permission));

drop policy consent_records_admin_delete on public.consent_records;
create policy consent_records_admin_delete on public.consent_records as permissive for delete to authenticated
  using (private.has_permission('media.hapus'));

drop policy consent_records_staff_insert on public.consent_records;
create policy consent_records_staff_insert on public.consent_records as permissive for insert to authenticated
  with check (private.has_permission('media.kelola'));

drop policy consent_records_staff_select on public.consent_records;
create policy consent_records_staff_select on public.consent_records as permissive for select to authenticated
  using (private.has_permission('media.lihat'));

drop policy course_imports_insert on public.course_imports;
create policy course_imports_insert on public.course_imports as permissive for insert to authenticated
  with check (( SELECT private.has_permission('pelajaran.kelola') AS has_permission));

drop policy course_imports_reject_admin on public.course_imports;
create policy course_imports_reject_admin on public.course_imports as permissive for update to authenticated
  using ((( SELECT private.has_permission('pelajaran.setujui_impor') AS has_permission) AND (status = 'pending'::text)))
  with check ((( SELECT private.has_permission('pelajaran.setujui_impor') AS has_permission) AND (status = 'rejected'::text) AND (course_id IS NULL) AND (review_note IS NOT NULL)));

drop policy course_imports_select on public.course_imports;
create policy course_imports_select on public.course_imports as permissive for select to authenticated
  using (( SELECT private.has_permission('pelajaran.lihat') AS has_permission));

drop policy course_lessons_delete_admin on public.course_lessons;
create policy course_lessons_delete_admin on public.course_lessons as permissive for delete to authenticated
  using (( SELECT private.has_permission('pelajaran.hapus') AS has_permission));

drop policy course_lessons_insert_editor on public.course_lessons;
create policy course_lessons_insert_editor on public.course_lessons as permissive for insert to authenticated
  with check (( SELECT private.has_permission('pelajaran.kelola') AS has_permission));

drop policy course_lessons_select on public.course_lessons;
create policy course_lessons_select on public.course_lessons as permissive for select to anon, authenticated
  using ((( SELECT private.has_permission('pelajaran.lihat') AS has_permission) OR ((status = 'published'::content_status) AND (EXISTS ( SELECT 1
   FROM courses course
  WHERE ((course.id = course_lessons.course_id) AND (course.status = 'published'::content_status)))))));

drop policy course_lessons_update_editor on public.course_lessons;
create policy course_lessons_update_editor on public.course_lessons as permissive for update to authenticated
  using (( SELECT private.has_permission('pelajaran.kelola') AS has_permission))
  with check (( SELECT private.has_permission('pelajaran.kelola') AS has_permission));

drop policy courses_delete_admin on public.courses;
create policy courses_delete_admin on public.courses as permissive for delete to authenticated
  using (( SELECT private.has_permission('pelajaran.hapus') AS has_permission));

drop policy courses_insert_editor on public.courses;
create policy courses_insert_editor on public.courses as permissive for insert to authenticated
  with check (( SELECT private.has_permission('pelajaran.kelola') AS has_permission));

drop policy courses_select on public.courses;
create policy courses_select on public.courses as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('pelajaran.lihat') AS has_permission)));

drop policy courses_update_editor on public.courses;
create policy courses_update_editor on public.courses as permissive for update to authenticated
  using (( SELECT private.has_permission('pelajaran.kelola') AS has_permission))
  with check (( SELECT private.has_permission('pelajaran.kelola') AS has_permission));

drop policy events_delete_admin on public.events;
create policy events_delete_admin on public.events as permissive for delete to authenticated
  using (( SELECT private.has_permission('konten.hapus') AS has_permission));

drop policy events_insert_editor on public.events;
create policy events_insert_editor on public.events as permissive for insert to authenticated
  with check (( SELECT private.has_permission('konten.kelola') AS has_permission));

drop policy events_select_policy on public.events;
create policy events_select_policy on public.events as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('konten.lihat') AS has_permission)));

drop policy events_update_editor on public.events;
create policy events_update_editor on public.events as permissive for update to authenticated
  using (( SELECT private.has_permission('konten.kelola') AS has_permission))
  with check (( SELECT private.has_permission('konten.kelola') AS has_permission));

drop policy media_albums_admin_delete on public.media_albums;
create policy media_albums_admin_delete on public.media_albums as permissive for delete to authenticated
  using (private.has_permission('media.hapus'));

drop policy media_albums_staff_insert on public.media_albums;
create policy media_albums_staff_insert on public.media_albums as permissive for insert to authenticated
  with check (private.has_permission('media.kelola'));

drop policy media_albums_staff_select on public.media_albums;
create policy media_albums_staff_select on public.media_albums as permissive for select to authenticated
  using (((status = 'published'::content_status) OR private.has_permission('media.lihat')));

drop policy media_albums_staff_update on public.media_albums;
create policy media_albums_staff_update on public.media_albums as permissive for update to authenticated
  using (private.has_permission('media.kelola'))
  with check (private.has_permission('media.kelola'));

drop policy media_assets_admin_delete on public.media_assets;
create policy media_assets_admin_delete on public.media_assets as permissive for delete to authenticated
  using (private.has_permission('media.hapus'));

drop policy media_assets_staff_insert on public.media_assets;
create policy media_assets_staff_insert on public.media_assets as permissive for insert to authenticated
  with check (private.has_permission('media.kelola'));

drop policy media_assets_staff_select on public.media_assets;
create policy media_assets_staff_select on public.media_assets as permissive for select to authenticated
  using ((((status = 'published'::content_status) AND (consent_status = 'approved'::consent_status) AND (hidden_at IS NULL)) OR private.has_permission('media.lihat')));

drop policy media_assets_staff_update on public.media_assets;
create policy media_assets_staff_update on public.media_assets as permissive for update to authenticated
  using (private.has_permission('media.kelola'))
  with check (private.has_permission('media.kelola'));

drop policy prayer_requests_admin_select on public.prayer_requests;
create policy prayer_requests_admin_select on public.prayer_requests as permissive for select to authenticated
  using (( SELECT private.has_permission('pastoral.doa') AS has_permission));

drop policy prayer_requests_admin_update on public.prayer_requests;
create policy prayer_requests_admin_update on public.prayer_requests as permissive for update to authenticated
  using (( SELECT private.has_permission('pastoral.doa') AS has_permission))
  with check (( SELECT private.has_permission('pastoral.doa') AS has_permission));

drop policy profiles_select_authenticated on public.profiles;
create policy profiles_select_authenticated on public.profiles as permissive for select to authenticated
  using ((((id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.has_permission('dasbor.lihat') AS has_permission)) OR ( SELECT private.has_permission('staf.kelola') AS has_permission)));

drop policy schedule_exceptions_delete_policy on public.schedule_exceptions;
create policy schedule_exceptions_delete_policy on public.schedule_exceptions as permissive for delete to authenticated
  using (( SELECT private.has_permission('ibadah.hapus') AS has_permission));

drop policy schedule_exceptions_insert_policy on public.schedule_exceptions;
create policy schedule_exceptions_insert_policy on public.schedule_exceptions as permissive for insert to authenticated
  with check (( SELECT private.has_permission('ibadah.kelola') AS has_permission));

drop policy schedule_exceptions_select_policy on public.schedule_exceptions;
create policy schedule_exceptions_select_policy on public.schedule_exceptions as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('ibadah.lihat') AS has_permission)));

drop policy schedule_exceptions_update_policy on public.schedule_exceptions;
create policy schedule_exceptions_update_policy on public.schedule_exceptions as permissive for update to authenticated
  using (( SELECT private.has_permission('ibadah.kelola') AS has_permission))
  with check (( SELECT private.has_permission('ibadah.kelola') AS has_permission));

drop policy schedules_delete_policy on public.schedules;
create policy schedules_delete_policy on public.schedules as permissive for delete to authenticated
  using (( SELECT private.has_permission('ibadah.hapus') AS has_permission));

drop policy schedules_insert_policy on public.schedules;
create policy schedules_insert_policy on public.schedules as permissive for insert to authenticated
  with check (( SELECT private.has_permission('ibadah.kelola') AS has_permission));

drop policy schedules_select_policy on public.schedules;
create policy schedules_select_policy on public.schedules as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('ibadah.lihat') AS has_permission)));

drop policy schedules_update_policy on public.schedules;
create policy schedules_update_policy on public.schedules as permissive for update to authenticated
  using (( SELECT private.has_permission('ibadah.kelola') AS has_permission))
  with check (( SELECT private.has_permission('ibadah.kelola') AS has_permission));

drop policy site_section_media_staff_write on public.site_section_media;
create policy site_section_media_staff_write on public.site_section_media as permissive for all to authenticated
  using (private.has_permission('media.kelola'))
  with check (private.has_permission('media.kelola'));

drop policy staff_roles_select_authenticated on public.staff_roles;
create policy staff_roles_select_authenticated on public.staff_roles as permissive for select to authenticated
  using ((((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.has_permission('dasbor.lihat') AS has_permission)) OR ( SELECT private.has_permission('staf.kelola') AS has_permission)));

drop policy study_interest_leads_admin_select on public.study_interest_leads;
create policy study_interest_leads_admin_select on public.study_interest_leads as permissive for select to authenticated
  using (( SELECT private.has_permission('pastoral.minat') AS has_permission));

drop policy study_interest_leads_admin_update on public.study_interest_leads;
create policy study_interest_leads_admin_update on public.study_interest_leads as permissive for update to authenticated
  using (( SELECT private.has_permission('pastoral.minat') AS has_permission))
  with check (( SELECT private.has_permission('pastoral.minat') AS has_permission));

drop policy visitor_submissions_admin_select on public.visitor_submissions;
create policy visitor_submissions_admin_select on public.visitor_submissions as permissive for select to authenticated
  using (( SELECT private.has_permission('pastoral.kunjungan') AS has_permission));

drop policy visitor_submissions_admin_update on public.visitor_submissions;
create policy visitor_submissions_admin_update on public.visitor_submissions as permissive for update to authenticated
  using (( SELECT private.has_permission('pastoral.kunjungan') AS has_permission))
  with check (( SELECT private.has_permission('pastoral.kunjungan') AS has_permission));

drop policy worship_services_delete_admin on public.worship_services;
create policy worship_services_delete_admin on public.worship_services as permissive for delete to authenticated
  using (( SELECT private.has_permission('ibadah.hapus') AS has_permission));

drop policy worship_services_insert_editor on public.worship_services;
create policy worship_services_insert_editor on public.worship_services as permissive for insert to authenticated
  with check (( SELECT private.has_permission('ibadah.kelola') AS has_permission));

drop policy worship_services_select_policy on public.worship_services;
create policy worship_services_select_policy on public.worship_services as permissive for select to anon, authenticated
  using (((status = 'published'::content_status) OR ( SELECT private.has_permission('ibadah.lihat') AS has_permission)));

drop policy worship_services_update_editor on public.worship_services;
create policy worship_services_update_editor on public.worship_services as permissive for update to authenticated
  using (( SELECT private.has_permission('ibadah.kelola') AS has_permission))
  with check (( SELECT private.has_permission('ibadah.kelola') AS has_permission));

drop policy course_files_staff_insert on storage.objects;
create policy course_files_staff_insert on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'course-files'::text) AND ( SELECT private.has_permission('pelajaran.kelola') AS has_permission) AND (name ~ '^lessons/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'::text)));

drop policy media_storage_admin_delete on storage.objects;
create policy media_storage_admin_delete on storage.objects as permissive for delete to authenticated
  using (((bucket_id = 'media'::text) AND private.has_permission('media.hapus')));

drop policy media_storage_staff_insert on storage.objects;
create policy media_storage_staff_insert on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'media'::text) AND private.has_permission('media.kelola')));

drop policy media_storage_staff_read on storage.objects;
create policy media_storage_staff_read on storage.objects as permissive for select to authenticated
  using (((bucket_id = 'media'::text) AND (private.has_permission('media.lihat') OR (EXISTS ( SELECT 1
   FROM media_assets ma
  WHERE ((ma.storage_path = objects.name) AND (ma.status = 'published'::content_status) AND (ma.consent_status = 'approved'::consent_status) AND (ma.hidden_at IS NULL)))))));

drop policy media_storage_staff_update on storage.objects;
create policy media_storage_staff_update on storage.objects as permissive for update to authenticated
  using (((bucket_id = 'media'::text) AND private.has_permission('media.kelola')))
  with check (((bucket_id = 'media'::text) AND private.has_permission('media.kelola')));

-- 5. Functions: only the role check line changes.

CREATE OR REPLACE FUNCTION public.approve_course_import(p_import_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_import public.course_imports;
  v_course_id uuid;
  v_lesson jsonb;
begin
  if not private.has_permission('pelajaran.setujui_impor') then
    raise insufficient_privilege using message = 'course_import_admin_only';
  end if;
  select * into v_import from public.course_imports where id = p_import_id for update;
  if not found then
    raise no_data_found using message = 'course_import_not_found';
  end if;
  if v_import.status <> 'pending' then
    raise check_violation using message = 'course_import_not_pending';
  end if;

  insert into public.courses (title, slug, summary, status)
  values (v_import.payload->'course'->>'title', v_import.payload->'course'->>'slug',
          coalesce(v_import.payload->'course'->>'summary', ''), 'draft')
  returning id into v_course_id;

  for v_lesson in select value from jsonb_array_elements(v_import.payload->'lessons') loop
    insert into public.course_lessons (course_id, title, slug, summary, body, position, status)
    values (v_course_id, v_lesson->>'title', v_lesson->>'slug', coalesce(v_lesson->>'summary', ''),
            v_lesson->>'body', (v_lesson->>'position')::integer, 'draft');
  end loop;

  update public.course_imports set status = 'approved', course_id = v_course_id where id = p_import_id;
  return v_course_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.deactivate_staff(p_target_user_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor_id uuid := auth.uid();
  v_reason text := pg_catalog.btrim(p_reason);
  v_target_role text;
  v_target_active boolean;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;

  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;

  if p_target_user_id is null
    or v_reason is null
    or pg_catalog.char_length(v_reason) < 1
    or pg_catalog.char_length(v_reason) > 240 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  if p_target_user_id = v_actor_id then
    raise exception using errcode = 'P0001', message = 'cannot_deactivate_self';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);

  select staff_roles.role::text, profiles.is_active
  into v_target_role, v_target_active
  from public.staff_roles
  join public.profiles on profiles.id = staff_roles.user_id
  where staff_roles.user_id = p_target_user_id;

  if not found or v_target_role = 'admin' or not v_target_active then
    raise exception using errcode = 'P0001', message = 'target_not_editor';
  end if;

  update public.profiles
  set is_active = false
  where id = p_target_user_id;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    changes
  )
  values (
    v_actor_id,
    'staff.deactivated',
    'staff_profile',
    p_target_user_id,
    jsonb_build_object('is_active', false, 'reason', v_reason)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.delete_staff(p_target_user_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor_id uuid := auth.uid();
  v_reason text := pg_catalog.btrim(p_reason);
  v_target_role text;
  v_display_name text;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;

  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;

  if p_target_user_id is null
    or v_reason is null
    or pg_catalog.char_length(v_reason) < 5
    or pg_catalog.char_length(v_reason) > 240 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  if p_target_user_id = v_actor_id then
    raise exception using errcode = 'P0001', message = 'cannot_delete_self';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);

  select staff_roles.role::text, profiles.display_name
  into v_target_role, v_display_name
  from public.staff_roles
  join public.profiles on profiles.id = staff_roles.user_id
  where staff_roles.user_id = p_target_user_id;

  if not found or v_target_role = 'admin' then
    raise exception using errcode = 'P0001', message = 'target_not_editor';
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (
    v_actor_id,
    'staff.deleted',
    'staff_profile',
    p_target_user_id,
    jsonb_build_object('display_name', v_display_name, 'reason', v_reason)
  );

  delete from auth.users where id = p_target_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.expired_pastoral_counts()
 RETURNS TABLE(study_interest_leads bigint, prayer_requests bigint, visitor_submissions bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cutoff timestamptz := private.pastoral_retention_cutoff();
begin
  if not private.has_permission('pastoral.bersihkan') then
    raise insufficient_privilege using message = 'pastoral_admin_only';
  end if;
  return query select
    (select count(*) from public.study_interest_leads where created_at < v_cutoff),
    (select count(*) from public.prayer_requests where created_at < v_cutoff),
    (select count(*) from public.visitor_submissions where created_at < v_cutoff);
end;
$function$;

CREATE OR REPLACE FUNCTION public.notification_category_counts()
 RETURNS TABLE(category text, total bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.has_permission('notifikasi.kelola') then
    raise insufficient_privilege using message = 'staff_only';
  end if;
  return query
    select c.category, count(*)::bigint
      from public.notification_subscriptions s
      cross join lateral unnest(s.categories) as c(category)
     group by c.category
     order by c.category;
end;
$function$;

CREATE OR REPLACE FUNCTION public.page_view_summary(p_days integer)
 RETURNS TABLE(day date, path text, views bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 90);
begin
  if not private.has_permission('dasbor.statistik') then
    raise insufficient_privilege using message = 'staff_only';
  end if;
  return query
    select p.day, p.path, p.views
      from public.page_view_daily p
     where p.day > (now() at time zone 'Asia/Makassar')::date - v_days
     order by p.day, p.path;
end;
$function$;

CREATE OR REPLACE FUNCTION public.provision_invited_editor(p_target_user_id uuid, p_display_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor_id uuid := auth.uid();
  v_display_name text := pg_catalog.btrim(p_display_name);
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;

  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;

  if p_target_user_id is null
    or v_display_name is null
    or pg_catalog.char_length(v_display_name) < 1
    or pg_catalog.char_length(v_display_name) > 120 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320302::bigint);

  if not exists (select 1 from auth.users where id = p_target_user_id) then
    raise exception using errcode = 'P0001', message = 'target_not_found';
  end if;

  if exists (select 1 from public.profiles where id = p_target_user_id)
    or exists (select 1 from public.staff_roles where user_id = p_target_user_id) then
    raise exception using errcode = 'P0001', message = 'target_already_staff';
  end if;

  insert into public.profiles (id, display_name, is_active)
  values (p_target_user_id, v_display_name, true);

  insert into public.staff_roles (user_id, role)
  values (p_target_user_id, 'editor'::public.staff_role);

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    changes
  )
  values (
    v_actor_id,
    'staff.invited',
    'staff_role',
    p_target_user_id,
    jsonb_build_object('role', 'editor', 'is_active', true)
  );

  return p_target_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.purge_expired_pastoral_data()
 RETURNS TABLE(study_interest_leads bigint, prayer_requests bigint, visitor_submissions bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cutoff timestamptz := private.pastoral_retention_cutoff();
  v_study bigint;
  v_prayer bigint;
  v_visit bigint;
begin
  if not private.has_permission('pastoral.bersihkan') then
    raise insufficient_privilege using message = 'pastoral_admin_only';
  end if;
  with gone as (delete from public.study_interest_leads where created_at < v_cutoff returning 1) select count(*) into v_study from gone;
  with gone as (delete from public.prayer_requests where created_at < v_cutoff returning 1) select count(*) into v_prayer from gone;
  with gone as (delete from public.visitor_submissions where created_at < v_cutoff returning 1) select count(*) into v_visit from gone;
  insert into public.audit_logs (actor_id, action, entity_type, changes) values
    (auth.uid(), 'study_interest.purged', 'study_interest_leads', jsonb_build_object('deleted', v_study, 'cutoff', v_cutoff)),
    (auth.uid(), 'prayer_request.purged', 'prayer_requests', jsonb_build_object('deleted', v_prayer, 'cutoff', v_cutoff)),
    (auth.uid(), 'visitor_submission.purged', 'visitor_submissions', jsonb_build_object('deleted', v_visit, 'cutoff', v_cutoff));
  return query select v_study, v_prayer, v_visit;
end;
$function$;

CREATE OR REPLACE FUNCTION public.reactivate_staff(p_target_user_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor_id uuid := auth.uid();
  v_reason text := pg_catalog.btrim(p_reason);
  v_target_role text;
  v_target_active boolean;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;

  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;

  if p_target_user_id is null
    or v_reason is null
    or pg_catalog.char_length(v_reason) < 1
    or pg_catalog.char_length(v_reason) > 240 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);

  select staff_roles.role::text, profiles.is_active
  into v_target_role, v_target_active
  from public.staff_roles
  join public.profiles on profiles.id = staff_roles.user_id
  where staff_roles.user_id = p_target_user_id;

  if not found or v_target_role = 'admin' or v_target_active then
    raise exception using errcode = 'P0001', message = 'target_not_inactive_editor';
  end if;

  update public.profiles
  set is_active = true
  where id = p_target_user_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (
    v_actor_id,
    'staff.reactivated',
    'staff_profile',
    p_target_user_id,
    jsonb_build_object('is_active', true, 'reason', v_reason)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_pastoral_access(p_study_interest integer, p_prayer integer, p_visit integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not (private.has_permission('pastoral.doa') or private.has_permission('pastoral.kunjungan') or private.has_permission('pastoral.minat')) then
    raise insufficient_privilege using message = 'pastoral_admin_only';
  end if;
  if p_study_interest is null or p_prayer is null or p_visit is null
    or least(p_study_interest, p_prayer, p_visit) < 0 or greatest(p_study_interest, p_prayer, p_visit) > 50 then
    raise check_violation using message = 'pastoral_access_count_invalid';
  end if;
  -- A caller may only report views of the categories it can actually read.
  if (p_study_interest > 0 and not private.has_permission('pastoral.minat'))
    or (p_prayer > 0 and not private.has_permission('pastoral.doa'))
    or (p_visit > 0 and not private.has_permission('pastoral.kunjungan')) then
    raise insufficient_privilege using message = 'pastoral_admin_only';
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, changes)
  values (auth.uid(), 'pastoral.viewed', 'pastoral_data', jsonb_build_object(
    'study_interest_leads', p_study_interest, 'prayer_requests', p_prayer, 'visitor_submissions', p_visit));
end;
$function$;

-- 6. The editor helper has no users left. private.is_admin() stays: it means Superadmin (Sabbath cache).
drop function private.is_editor_or_admin();
