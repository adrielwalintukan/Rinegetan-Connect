-- supabase/tests/p7_002_rbac_admin.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

insert into auth.users (id, email) values
 ('97200000-0000-4000-8000-00000000000a', 'p7002-admin@example.invalid'),
 ('97200000-0000-4000-8000-00000000000c', 'p7002-admin2@example.invalid'),
 ('97200000-0000-4000-8000-00000000000e', 'p7002-editor@example.invalid'),
 ('97200000-0000-4000-8000-00000000000b', 'p7002-bendahara@example.invalid'),
 ('97200000-0000-4000-8000-00000000000d', 'p7002-sekretaris@example.invalid'),
 ('97200000-0000-4000-8000-000000000011', 'p7002-invite1@example.invalid'),
 ('97200000-0000-4000-8000-000000000012', 'p7002-invite2@example.invalid'),
 ('97200000-0000-4000-8000-000000000013', 'p7002-invite3@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('97200000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('97200000-0000-4000-8000-00000000000c', 'Synthetic Admin Dua', true),
 ('97200000-0000-4000-8000-00000000000e', 'Synthetic Editor', true),
 ('97200000-0000-4000-8000-00000000000b', 'Synthetic Bendahara', true),
 ('97200000-0000-4000-8000-00000000000d', 'Synthetic Sekretaris', true);
insert into public.staff_roles (user_id, role) values
 ('97200000-0000-4000-8000-00000000000a', 'admin'),
 ('97200000-0000-4000-8000-00000000000c', 'admin'),
 ('97200000-0000-4000-8000-00000000000e', 'editor'),
 ('97200000-0000-4000-8000-00000000000b', 'bendahara'),
 ('97200000-0000-4000-8000-00000000000d', 'sekretaris_jemaat');
-- A non-Superadmin role that may manage staff, to prove Superadmin targets stay out of its reach.
insert into public.role_permissions (role_code, permission_code) values ('sekretaris_jemaat', 'staf.kelola');

select ok(not has_function_privilege('anon', 'public.create_role(text,text)', 'execute'), 'anon cannot create roles');
select ok(has_function_privilege('authenticated', 'public.save_role_permissions(text,text[])', 'execute'), 'staff may call save_role_permissions');

set local role authenticated;

-- Editor has no hak_akses.kelola.
select set_config('request.jwt.claim.sub', '97200000-0000-4000-8000-00000000000e', true);
select throws_ok($$ select public.save_role_permissions('bendahara', array['konten.kelola']) $$, 'P0001', 'forbidden', 'editor cannot save the matrix');
select throws_ok($$ select public.create_role('Tim Uji', null) $$, 'P0001', 'forbidden', 'editor cannot create roles');
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000b', 'editor') $$, 'P0001', 'forbidden', 'editor cannot assign roles');

select set_config('request.jwt.claim.sub', '97200000-0000-4000-8000-00000000000a', true);

-- Roles.
select is(public.create_role('  Tim Media Uji  ', 'Peran sintetis'), 'tim_media_uji', 'code is the slug of the name');
select throws_ok($$ select public.create_role('Tim Media Uji', null) $$, 'P0001', 'role_exists', 'a duplicate name is rejected');
select throws_ok($$ select public.create_role('   ', null) $$, 'P0001', 'validation_error', 'an empty name is rejected');
select is(public.create_role('2026 Panitia', null), 'peran_2026_panitia', 'a name starting with a digit still gets a valid code');
select lives_ok($$ select public.update_role('tim_media_uji', 'Tim Media Baru', null) $$, 'a role can be renamed');
select is((select name from public.roles where code = 'tim_media_uji'), 'Tim Media Baru', 'the code stays, the name changes');
select throws_ok($$ select public.update_role('admin', 'Raja', null) $$, 'P0001', 'role_locked', 'Superadmin cannot be renamed');
select throws_ok($$ select public.update_role('tidak_ada', 'X', null) $$, 'P0001', 'role_unknown', 'an unknown role cannot be renamed');

-- Matrix.
select throws_ok($$ select public.save_role_permissions('admin', array['konten.lihat']) $$, 'P0001', 'role_locked', 'Superadmin rights are fixed');
select throws_ok($$ select public.save_role_permissions('tim_media_uji', array['tidak.ada']) $$, 'P0001', 'permission_unknown', 'unknown codes are rejected');
select throws_ok($$ select public.save_role_permissions('tim_media_uji', array['hak_akses.kelola']) $$, 'P0001', 'permission_locked', 'only Superadmin manages rights');
select lives_ok($$ select public.save_role_permissions('tim_media_uji', array['konten.kelola', 'media.hapus', 'pelajaran.setujui_impor']) $$, 'a role''s rights are saved');
select is((select array_agg(permission_code order by permission_code) from public.role_permissions where role_code = 'tim_media_uji'),
  array['dasbor.lihat', 'konten.kelola', 'konten.lihat', 'media.hapus', 'media.lihat', 'pelajaran.lihat', 'pelajaran.setujui_impor'],
  'each module gets its lihat right, and every role can open the portal');
select is((select count(*)::int from public.audit_logs where action = 'role.permissions_saved' and changes->>'code' = 'tim_media_uji'), 1, 'one audit per save');
select is((select changes->'after' from public.audit_logs where action = 'role.permissions_saved' and changes->>'code' = 'tim_media_uji'),
  to_jsonb(array['dasbor.lihat', 'konten.kelola', 'konten.lihat', 'media.hapus', 'media.lihat', 'pelajaran.lihat', 'pelajaran.setujui_impor']), 'the audit holds the saved set');

-- Delete.
select throws_ok($$ select public.delete_role('editor') $$, 'P0001', 'role_system', 'a system role cannot be deleted');
select throws_ok($$ select public.delete_role('bendahara') $$, 'P0001', 'role_in_use', 'a role in use cannot be deleted');
select lives_ok($$ select public.delete_role('tim_media_uji') $$, 'an unused role is deleted');
select ok(not exists (select 1 from public.role_permissions where role_code = 'tim_media_uji'), 'its rights go with it');
select is((select count(*)::int from public.audit_logs where action in ('role.created', 'role.updated', 'role.deleted')), 4, 'one audit per create, rename, delete');

-- Assign.
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000a', 'editor') $$, 'P0001', 'cannot_change_self', 'nobody changes their own role');
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000b', 'tidak_ada') $$, 'P0001', 'role_unknown', 'an unknown role cannot be assigned');
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-000000000011', 'editor') $$, 'P0001', 'target_not_found', 'only staff accounts get roles');
select lives_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000b', 'pastoral') $$, 'Superadmin changes a role');
select is((select role from public.staff_roles where user_id = '97200000-0000-4000-8000-00000000000b'), 'pastoral', 'the new role is stored');
select is((select changes from public.audit_logs where action = 'staff.role_changed' and entity_id = '97200000-0000-4000-8000-00000000000b'),
  '{"before": "bendahara", "after": "pastoral"}'::jsonb, 'the change is audited before and after');

-- A staff manager who is not Superadmin cannot touch Superadmin.
select set_config('request.jwt.claim.sub', '97200000-0000-4000-8000-00000000000d', true);
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000e', 'admin') $$, 'P0001', 'superadmin_only', 'only Superadmin grants Superadmin');
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000c', 'editor') $$, 'P0001', 'superadmin_only', 'only Superadmin demotes Superadmin');
select throws_ok($$ select public.deactivate_staff('97200000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$, 'P0001', 'superadmin_only', 'only Superadmin deactivates Superadmin');
select throws_ok($$ select public.delete_staff('97200000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$, 'P0001', 'superadmin_only', 'only Superadmin deletes Superadmin');
select lives_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000b', 'bendahara') $$, 'a staff manager changes other roles');
select throws_ok($$ select public.provision_invited_editor('97200000-0000-4000-8000-000000000011', 'Synthetic Undangan', 'admin') $$, 'P0001', 'superadmin_only', 'only Superadmin invites a Superadmin');

-- Invite with a role.
select set_config('request.jwt.claim.sub', '97200000-0000-4000-8000-00000000000a', true);
select lives_ok($$ select public.provision_invited_editor('97200000-0000-4000-8000-000000000011', 'Synthetic Undangan', 'pastoral') $$, 'an invite picks a role');
select is((select role from public.staff_roles where user_id = '97200000-0000-4000-8000-000000000011'), 'pastoral', 'the invited account has that role');
select lives_ok($$ select public.provision_invited_editor('97200000-0000-4000-8000-000000000012', 'Synthetic Undangan Dua') $$, 'the role defaults to editor');
select is((select role from public.staff_roles where user_id = '97200000-0000-4000-8000-000000000012'), 'editor', 'default invite is an editor');
select throws_ok($$ select public.provision_invited_editor('97200000-0000-4000-8000-000000000013', 'Synthetic Undangan Tiga', 'tidak_ada') $$, 'P0001', 'role_unknown', 'an invite needs an existing role');

-- Two Superadmins: one may deactivate the other; the last one cannot be removed.
select lives_ok($$ select public.deactivate_staff('97200000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$, 'Superadmin deactivates another Superadmin');
select throws_ok($$ select public.deactivate_staff('97200000-0000-4000-8000-00000000000a', 'Synthetic alasan') $$, 'P0001', 'cannot_deactivate_self', 'the last Superadmin cannot deactivate itself');
select throws_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000a', 'editor') $$, 'P0001', 'cannot_change_self', 'the last Superadmin cannot demote itself');
select lives_ok($$ select public.reactivate_staff('97200000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$, 'Superadmin reactivates another Superadmin');
select lives_ok($$ select public.assign_staff_role('97200000-0000-4000-8000-00000000000c', 'editor') $$, 'Superadmin demotes another Superadmin while one stays');
select lives_ok($$ select public.delete_staff('97200000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$, 'the demoted account can be deleted');
reset role;

-- The last-Superadmin guard holds even when the caller check is bypassed.
select throws_ok($$ select private.assert_superadmin_remains('97200000-0000-4000-8000-00000000000a') $$, 'P0001', 'last_superadmin', 'removing the only active Superadmin is refused');

select ok(not has_table_privilege('authenticated', 'public.roles', 'insert'), 'roles change only through the functions');

select * from finish();
rollback;
