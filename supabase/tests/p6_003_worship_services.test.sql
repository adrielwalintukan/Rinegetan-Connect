-- supabase/tests/p6_003_worship_services.test.sql
begin;
select no_plan();
-- Synthetic fixtures only (no real congregation names); everything is rolled back.
select has_table('public', 'worship_services', 'worship_services exists');
select hasnt_column('public', 'worship_services', 'slug', 'duty roster needs no slug');

insert into auth.users (id, email) values
 ('99000000-0000-4000-8000-00000000000a', 'p6003-admin@example.invalid'),
 ('99000000-0000-4000-8000-00000000000e', 'p6003-editor@example.invalid'),
 ('99000000-0000-4000-8000-00000000000f', 'p6003-inactive@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('99000000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('99000000-0000-4000-8000-00000000000e', 'Synthetic Editor', true),
 ('99000000-0000-4000-8000-00000000000f', 'Synthetic Inactive', false);
insert into public.staff_roles (user_id, role) values
 ('99000000-0000-4000-8000-00000000000a', 'admin'),
 ('99000000-0000-4000-8000-00000000000e', 'editor'),
 ('99000000-0000-4000-8000-00000000000f', 'editor');

-- The roles helper used by the CHECK must stay executable by the inserting roles.
select ok(has_function_privilege('authenticated', 'private.worship_roles_valid(jsonb)', 'execute'), 'authenticated can run the roles check');
select ok(has_function_privilege('service_role', 'private.worship_roles_valid(jsonb)', 'execute'), 'service_role can run the roles check');
select ok(not has_function_privilege('anon', 'private.worship_roles_valid(jsonb)', 'execute'), 'anon cannot run the roles check');

select ok(private.worship_roles_valid('[]'), 'empty roster is valid');
select ok(private.worship_roles_valid('[{"section":"Acara Khotbah","role":"Khotbah","names":["Pdt. Contoh"]},{"role":"Persembahan","names":["A","B","C"]},{"role":"Doa Buka","names":[]}]'), 'sections, several names and empty names are valid');
select ok(not private.worship_roles_valid('{}'), 'object instead of array is invalid');
select ok(not private.worship_roles_valid('["x"]'), 'non-object element is invalid');
select ok(not private.worship_roles_valid('[{"role":"MC","names":["A"],"extra":1}]'), 'unknown key is invalid');
select ok(not private.worship_roles_valid('[{"role":"","names":["A"]}]'), 'empty role is invalid');
select ok(not private.worship_roles_valid('[{"role":" MC","names":["A"]}]'), 'untrimmed role is invalid');
select ok(not private.worship_roles_valid('[{"role":"MC","names":"A"}]'), 'names must be an array');
select ok(not private.worship_roles_valid('[{"role":"MC","names":[""]}]'), 'empty name is invalid');
select ok(not private.worship_roles_valid('[{"role":"MC","names":[1]}]'), 'non-string name is invalid');
select ok(not private.worship_roles_valid('[{"role":"MC"}]'), 'missing names is invalid');
select ok(not private.worship_roles_valid('[{"section":5,"role":"MC","names":[]}]'), 'non-string section is invalid');
select ok(not private.worship_roles_valid((select jsonb_agg(jsonb_build_object('role', 'R' || n, 'names', '[]'::jsonb)) from generate_series(1, 41) n)), 'more than 40 roles is invalid');

-- Editor writes; draft is hidden from anon; the audit row is written by the trigger.
set local role authenticated;
select set_config('request.jwt.claim.sub', '99000000-0000-4000-8000-00000000000e', true);
select lives_ok($$ insert into public.worship_services (id, service_type, service_date, start_time, location, roles, status)
  values ('9a000000-0000-4000-8000-000000000001', 'sabat', '2026-12-05', '09:00', 'Gereja GMAHK Rinegetan',
    '[{"section":"Acara Khotbah","role":"Khotbah","names":["Pdt. Contoh"]}]', 'draft') $$, 'editor creates a draft roster');
select lives_ok($$ insert into public.worship_services (id, service_type, service_date, start_time, location, host_family, status)
  values ('9a000000-0000-4000-8000-000000000002', 'bwa', '2026-12-07', '19:00', 'Rumah Kel. Contoh', 'Kel. Contoh', 'published') $$, 'editor creates a published home service');
select lives_ok($$ insert into public.worship_services (service_type, service_date, start_time, status)
  values ('bwa', '2026-12-07', '19:00', 'draft') $$, 'two services may share type, date and time');
select throws_ok($$ insert into public.worship_services (service_type, service_date, start_time) values ('misa', '2026-12-05', '09:00') $$, '23514', null, 'unknown service type is rejected');
select throws_ok($$ insert into public.worship_services (service_type, service_date, start_time, end_time) values ('sabat', '2026-12-05', '10:00', '09:00') $$, '23514', null, 'end before start is rejected');
select throws_ok($$ insert into public.worship_services (service_type, service_date, start_time, roles) values ('sabat', '2026-12-05', '09:00', '[{"role":"MC","names":[""]}]') $$, '23514', null, 'malformed roster is rejected');
select throws_ok($$ insert into public.worship_services (service_type, service_date, start_time, location) values ('sabat', '2026-12-05', '09:00', ' Gereja') $$, '23514', null, 'untrimmed location is rejected');
select lives_ok($$ update public.worship_services set status = 'published' where id = '9a000000-0000-4000-8000-000000000001' $$, 'editor publishes');
select is(public.delete_content_with_reason('worship_services', '9a000000-0000-4000-8000-000000000002', 'Uji hapus editor'), null, 'editor delete is filtered out by RLS');
reset role;
select is((select count(*)::int from public.worship_services where id = '9a000000-0000-4000-8000-000000000002'), 1, 'editor cannot delete');
select is((select count(*)::int from public.audit_logs where entity_type = 'worship_services' and entity_id = '9a000000-0000-4000-8000-000000000001'), 2,
  'create and publish are audited');

select set_config('request.jwt.claim.sub', '99000000-0000-4000-8000-00000000000f', true);
set local role authenticated;
select throws_ok($$ insert into public.worship_services (service_type, service_date, start_time) values ('sabat', '2026-12-12', '09:00') $$, '42501', null, 'inactive staff cannot write');
reset role;

set local role anon;
select is((select count(*)::int from public.worship_services where service_date between '2026-12-05' and '2026-12-07'), 2, 'anon sees only published rosters');
select throws_ok($$ insert into public.worship_services (service_type, service_date, start_time) values ('sabat', '2026-12-12', '09:00') $$, '42501', null, 'anon cannot write');
reset role;

-- Admin delete keeps the typed reason in the audit log.
set local role authenticated;
select set_config('request.jwt.claim.sub', '99000000-0000-4000-8000-00000000000a', true);
select lives_ok($$ select public.delete_content_with_reason('worship_services', '9a000000-0000-4000-8000-000000000002', 'Jadwal ganda minggu uji') $$, 'admin deletes with reason');
reset role;
select is((select changes ->> 'reason' from public.audit_logs where entity_type = 'worship_services' and action = 'content.deleted'
  and entity_id = '9a000000-0000-4000-8000-000000000002'), 'Jadwal ganda minggu uji', 'delete reason reaches the audit log');

select * from finish();
rollback;
