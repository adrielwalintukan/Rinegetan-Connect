-- supabase/tests/p7_001_rbac_policies.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

-- Structure: no policy uses the old role helpers; each staff policy checks the mapped right.
select is((select count(*)::int from pg_policies where coalesce(qual, '') || coalesce(with_check, '') ~ 'is_editor_or_admin|is_admin\('), 0, 'no policy uses the old role helpers');
select ok(to_regprocedure('private.is_editor_or_admin()') is null, 'the editor helper is gone');

create temp table expected (tbl text, cmd text, code text) on commit drop;
insert into expected values
  ('announcements','SELECT','konten.lihat'), ('announcements','INSERT','konten.kelola'), ('announcements','UPDATE','konten.kelola'), ('announcements','DELETE','konten.hapus'),
  ('events','SELECT','konten.lihat'), ('events','INSERT','konten.kelola'), ('events','UPDATE','konten.kelola'), ('events','DELETE','konten.hapus'),
  ('worship_services','SELECT','ibadah.lihat'), ('worship_services','INSERT','ibadah.kelola'), ('worship_services','UPDATE','ibadah.kelola'), ('worship_services','DELETE','ibadah.hapus'),
  ('schedules','SELECT','ibadah.lihat'), ('schedules','INSERT','ibadah.kelola'), ('schedules','UPDATE','ibadah.kelola'), ('schedules','DELETE','ibadah.hapus'),
  ('schedule_exceptions','SELECT','ibadah.lihat'), ('schedule_exceptions','INSERT','ibadah.kelola'), ('schedule_exceptions','UPDATE','ibadah.kelola'), ('schedule_exceptions','DELETE','ibadah.hapus'),
  ('courses','SELECT','pelajaran.lihat'), ('courses','INSERT','pelajaran.kelola'), ('courses','UPDATE','pelajaran.kelola'), ('courses','DELETE','pelajaran.hapus'),
  ('course_lessons','SELECT','pelajaran.lihat'), ('course_lessons','INSERT','pelajaran.kelola'), ('course_lessons','UPDATE','pelajaran.kelola'), ('course_lessons','DELETE','pelajaran.hapus'),
  ('course_imports','SELECT','pelajaran.lihat'), ('course_imports','INSERT','pelajaran.kelola'), ('course_imports','UPDATE','pelajaran.setujui_impor'),
  ('media_albums','SELECT','media.lihat'), ('media_albums','INSERT','media.kelola'), ('media_albums','UPDATE','media.kelola'), ('media_albums','DELETE','media.hapus'),
  ('media_assets','SELECT','media.lihat'), ('media_assets','INSERT','media.kelola'), ('media_assets','UPDATE','media.kelola'), ('media_assets','DELETE','media.hapus'),
  ('album_assets','SELECT','media.lihat'), ('album_assets','INSERT','media.kelola'), ('album_assets','UPDATE','media.kelola'), ('album_assets','DELETE','media.hapus'),
  ('consent_records','SELECT','media.lihat'), ('consent_records','INSERT','media.kelola'), ('consent_records','DELETE','media.hapus'),
  ('site_section_media','ALL','media.kelola'),
  ('church_people','SELECT','jemaat.lihat'), ('church_people','INSERT','jemaat.kelola'), ('church_people','UPDATE','jemaat.kelola'), ('church_people','DELETE','jemaat.hapus'),
  ('church_assignments','SELECT','jemaat.lihat'), ('church_assignments','INSERT','jemaat.kelola'), ('church_assignments','UPDATE','jemaat.kelola'), ('church_assignments','DELETE','jemaat.hapus'),
  ('prayer_requests','SELECT','pastoral.doa'), ('prayer_requests','UPDATE','pastoral.doa'),
  ('visitor_submissions','SELECT','pastoral.kunjungan'), ('visitor_submissions','UPDATE','pastoral.kunjungan'),
  ('study_interest_leads','SELECT','pastoral.minat'), ('study_interest_leads','UPDATE','pastoral.minat'),
  ('audit_logs','SELECT','audit.lihat'),
  ('profiles','SELECT','staf.kelola'), ('staff_roles','SELECT','staf.kelola');
select is(
  (select array_agg(e.tbl || ' ' || e.cmd || ' ' || e.code order by 1) from expected e
    where not exists (select 1 from pg_policies p where p.tablename = e.tbl and p.cmd = e.cmd
      and coalesce(p.qual, '') || coalesce(p.with_check, '') like '%has_permission(''' || e.code || '''%')),
  null, 'every staff policy checks its mapped right');
select ok(exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'media_storage_admin_delete' and qual like '%media.hapus%'), 'media files: delete needs media.hapus');
select ok(exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'course_files_staff_insert' and with_check like '%pelajaran.kelola%'), 'lesson PDFs need pelajaran.kelola');

-- Functions moved too.
select ok(pg_get_functiondef('public.approve_course_import(uuid)'::regprocedure) like '%pelajaran.setujui_impor%', 'approving an import needs pelajaran.setujui_impor');
select ok(pg_get_functiondef('public.page_view_summary(integer)'::regprocedure) like '%dasbor.statistik%', 'site statistics need dasbor.statistik');
select ok(pg_get_functiondef('public.purge_expired_pastoral_data()'::regprocedure) like '%pastoral.bersihkan%', 'purging needs pastoral.bersihkan');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosrc like '%is_admin()%' and p.proname not in ('sabbath_cache_read', 'sabbath_cache_write',
    'assign_staff_role', 'provision_invited_editor', 'deactivate_staff', 'delete_staff', 'reactivate_staff')), 0,
  'only the Sabbath cache and the Superadmin-target guards (P7-002) are Superadmin-only');

-- Behaviour, one synthetic account per role.
insert into auth.users (id, email) values
 ('97100000-0000-4000-8000-00000000000a', 'p7001p-admin@example.invalid'),
 ('97100000-0000-4000-8000-00000000000e', 'p7001p-editor@example.invalid'),
 ('97100000-0000-4000-8000-000000000001', 'p7001p-pastoral@example.invalid'),
 ('97100000-0000-4000-8000-000000000002', 'p7001p-ketua@example.invalid'),
 ('97100000-0000-4000-8000-00000000000b', 'p7001p-bendahara@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('97100000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('97100000-0000-4000-8000-00000000000e', 'Synthetic Editor', true),
 ('97100000-0000-4000-8000-000000000001', 'Synthetic Pastoral', true),
 ('97100000-0000-4000-8000-000000000002', 'Synthetic Ketua', true),
 ('97100000-0000-4000-8000-00000000000b', 'Synthetic Bendahara', true);
insert into public.staff_roles (user_id, role) values
 ('97100000-0000-4000-8000-00000000000a', 'admin'),
 ('97100000-0000-4000-8000-00000000000e', 'editor'),
 ('97100000-0000-4000-8000-000000000001', 'pastoral'),
 ('97100000-0000-4000-8000-000000000002', 'ketua_jemaat'),
 ('97100000-0000-4000-8000-00000000000b', 'bendahara');
insert into public.announcements (id, title, slug, summary, body, status) values
  ('97100000-0000-4000-8000-0000000000a1', 'Uji draft', 'uji-draft-p7001', 'ringkas', 'isi', 'draft');
insert into public.prayer_requests (id, request, consent_version) values ('97100000-0000-4000-8000-0000000000b1', 'Doa uji sintetis', 'v');
insert into public.church_people (id, full_name) values ('97100000-0000-4000-8000-0000000000c1', 'Contoh Orang');

set local role authenticated;
select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-00000000000e', true);
select lives_ok($$ insert into public.announcements (title, slug, summary, body) values ('Editor uji', 'editor-uji-p7001', 'r', 'i') $$, 'editor still creates content');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('media', 'p7001/uji.jpg') $$, 'editor still uploads to the media bucket');
delete from public.announcements where id = '97100000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from public.announcements where id = '97100000-0000-4000-8000-0000000000a1'), 1, 'editor still cannot delete');
select is((select count(*)::int from public.prayer_requests), 0, 'editor still sees no prayer requests');

select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-000000000001', true);
select is((select count(*)::int from public.prayer_requests where id = '97100000-0000-4000-8000-0000000000b1'), 1, 'pastoral reads prayer requests');
select throws_ok($$ insert into public.announcements (title, slug, summary, body) values ('Pastoral', 'pastoral-p7001', 'r', 'i') $$, '42501', null, 'pastoral cannot write content');

select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-000000000002', true);
select is((select count(*)::int from public.announcements where id = '97100000-0000-4000-8000-0000000000a1'), 1, 'ketua jemaat reads drafts');
update public.announcements set title = 'Diubah' where id = '97100000-0000-4000-8000-0000000000a1';
select is((select title from public.announcements where id = '97100000-0000-4000-8000-0000000000a1'), 'Uji draft', 'ketua jemaat cannot change content');

select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-00000000000b', true);
select is((select count(*)::int from public.church_people), 0, 'bendahara sees no member data');

select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-00000000000a', true);
select is((select count(*)::int from public.audit_logs) > 0, true, 'superadmin reads the audit log');
delete from public.announcements where id = '97100000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from public.announcements where id = '97100000-0000-4000-8000-0000000000a1'), 0, 'superadmin deletes');
reset role;

select * from finish();
rollback;
