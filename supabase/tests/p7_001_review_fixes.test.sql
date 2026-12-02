-- supabase/tests/p7_001_review_fixes.test.sql
-- PR #180 review: lifecycle RPCs reach every non-Superadmin role; access audit counts only granted categories.
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

insert into public.roles (code, name) values ('p7_doa_saja', 'Synthetic Doa Saja');
insert into public.role_permissions (role_code, permission_code) values ('p7_doa_saja', 'pastoral.doa');

insert into auth.users (id, email) values
 ('97100000-0000-4000-8000-00000000000a', 'p7rf-admin@example.invalid'),
 ('97100000-0000-4000-8000-00000000000c', 'p7rf-admin2@example.invalid'),
 ('97100000-0000-4000-8000-00000000000b', 'p7rf-bendahara@example.invalid'),
 ('97100000-0000-4000-8000-00000000000d', 'p7rf-doa@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('97100000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('97100000-0000-4000-8000-00000000000c', 'Synthetic Admin Dua', true),
 ('97100000-0000-4000-8000-00000000000b', 'Synthetic Bendahara', true),
 ('97100000-0000-4000-8000-00000000000d', 'Synthetic Doa', true);
insert into public.staff_roles (user_id, role) values
 ('97100000-0000-4000-8000-00000000000a', 'admin'),
 ('97100000-0000-4000-8000-00000000000c', 'admin'),
 ('97100000-0000-4000-8000-00000000000b', 'bendahara'),
 ('97100000-0000-4000-8000-00000000000d', 'p7_doa_saja');

set local role authenticated;
select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-00000000000a', true);

select lives_ok($$ select public.deactivate_staff('97100000-0000-4000-8000-00000000000b', 'Synthetic alasan') $$,
  'Superadmin deactivates a staff member with a new role');
select lives_ok($$ select public.reactivate_staff('97100000-0000-4000-8000-00000000000b', 'Synthetic alasan') $$,
  'Superadmin reactivates a staff member with a new role');
select throws_ok($$ select public.deactivate_staff('97100000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$,
  'P0001', 'target_not_editor', 'another Superadmin stays protected from deactivation');
select throws_ok($$ select public.delete_staff('97100000-0000-4000-8000-00000000000c', 'Synthetic alasan') $$,
  'P0001', 'target_not_editor', 'another Superadmin stays protected from deletion');
select lives_ok($$ select public.delete_staff('97100000-0000-4000-8000-00000000000b', 'Synthetic alasan') $$,
  'Superadmin deletes a staff member with a new role');

select set_config('request.jwt.claim.sub', '97100000-0000-4000-8000-00000000000d', true);
select lives_ok($$ select public.record_pastoral_access(0, 4, 0) $$, 'a prayer-only role records its own category');
select throws_ok($$ select public.record_pastoral_access(5, 4, 0) $$, '42501', 'pastoral_admin_only',
  'a prayer-only role cannot log study-interest counts');
select throws_ok($$ select public.record_pastoral_access(0, 4, 7) $$, '42501', 'pastoral_admin_only',
  'a prayer-only role cannot log visit counts');
reset role;

select * from finish();
rollback;
