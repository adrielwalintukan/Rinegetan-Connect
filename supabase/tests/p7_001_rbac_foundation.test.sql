-- supabase/tests/p7_001_rbac_foundation.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

select is((select array_agg(code order by position) from public.roles),
  array['admin','editor','pastoral','ketua_jemaat','sekretaris_jemaat','bendahara'], 'six starting roles');
select is((select name from public.roles where code = 'admin'), 'Superadmin', 'admin is shown as Superadmin');
select is((select name from public.roles where code = 'editor'), 'Editor konten', 'editor is shown as Editor konten');
select is((select array_agg(code order by code) from public.roles where is_system), array['admin','editor'], 'only admin and editor are system roles');
select is((select count(*)::int from public.permissions), 26, 'catalog size');
select is((select count(*)::int from public.role_permissions where role_code = 'admin'), 0, 'Superadmin needs no rows: it has everything');
select is((select array_agg(permission_code order by permission_code) from public.role_permissions where role_code = 'editor'),
  array['dasbor.lihat','dasbor.statistik','ibadah.kelola','ibadah.lihat','jemaat.kelola','jemaat.lihat','konten.kelola','konten.lihat',
        'media.kelola','media.lihat','notifikasi.kelola','pelajaran.kelola','pelajaran.lihat'], 'editor preset equals today''s editor');
select is((select array_agg(permission_code order by permission_code) from public.role_permissions where role_code = 'bendahara'),
  array['dasbor.lihat'], 'bendahara starts with the dashboard only');
select ok((select bool_and(sensitive) from public.permissions where code like 'pastoral.%'), 'pastoral rights are marked sensitive');
select is((select data_type from information_schema.columns where table_name = 'staff_roles' and column_name = 'role'), 'text', 'staff_roles.role is text');
select throws_ok($$ insert into public.staff_roles (user_id, role) values (gen_random_uuid(), 'tidak_ada') $$, '23503', null, 'a role must exist');

insert into auth.users (id, email) values
 ('97000000-0000-4000-8000-00000000000a', 'p7001-admin@example.invalid'),
 ('97000000-0000-4000-8000-00000000000e', 'p7001-editor@example.invalid'),
 ('97000000-0000-4000-8000-00000000000f', 'p7001-inactive@example.invalid'),
 ('97000000-0000-4000-8000-00000000000b', 'p7001-bendahara@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('97000000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('97000000-0000-4000-8000-00000000000e', 'Synthetic Editor', true),
 ('97000000-0000-4000-8000-00000000000f', 'Synthetic Inactive', false),
 ('97000000-0000-4000-8000-00000000000b', 'Synthetic Bendahara', true);
insert into public.staff_roles (user_id, role) values
 ('97000000-0000-4000-8000-00000000000a', 'admin'),
 ('97000000-0000-4000-8000-00000000000e', 'editor'),
 ('97000000-0000-4000-8000-00000000000f', 'editor'),
 ('97000000-0000-4000-8000-00000000000b', 'bendahara');

set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000a', true);
select ok(private.has_permission('hak_akses.kelola'), 'superadmin has everything');
select is(cardinality(public.my_permissions()), 26, 'superadmin gets the whole catalog');
select ok(not private.has_permission('tidak.ada'), 'an unknown code is never granted');

select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000e', true);
select ok(private.has_permission('konten.kelola'), 'editor manages content');
select ok(not private.has_permission('konten.hapus'), 'editor cannot delete');
select ok(not private.has_permission('pastoral.doa'), 'editor has no pastoral data');

select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000f', true);
select ok(not private.has_permission('konten.lihat'), 'an inactive account has nothing');
select is(public.my_permissions(), '{}'::text[], 'an inactive account gets an empty list');

select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000b', true);
select is(public.my_permissions(), array['dasbor.lihat'], 'bendahara sees only the dashboard');
reset role;

select ok(not has_table_privilege('authenticated', 'public.role_permissions', 'insert'), 'no direct writes to the matrix');
select ok(not has_table_privilege('authenticated', 'public.roles', 'update'), 'no direct writes to roles');
select ok(has_table_privilege('authenticated', 'public.permissions', 'select'), 'staff can read the catalog');
select ok(not has_table_privilege('anon', 'public.roles', 'select'), 'anon cannot read roles');
select ok(not has_function_privilege('anon', 'public.my_permissions()', 'execute'), 'anon cannot ask for permissions');

select * from finish();
rollback;
