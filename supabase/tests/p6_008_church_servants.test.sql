-- supabase/tests/p6_008_church_servants.test.sql
begin;
select no_plan();
-- Synthetic fixtures only (no real congregation names); everything is rolled back.
select has_table('public', 'church_people', 'church_people exists');
select has_table('public', 'church_assignments', 'church_assignments exists');

insert into auth.users (id, email) values
 ('9f000000-0000-4000-8000-00000000000a', 'p6008-admin@example.invalid'),
 ('9f000000-0000-4000-8000-00000000000e', 'p6008-editor@example.invalid'),
 ('9f000000-0000-4000-8000-00000000000f', 'p6008-inactive@example.invalid'),
 ('9f000000-0000-4000-8000-000000000010', 'p6008-member@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('9f000000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('9f000000-0000-4000-8000-00000000000e', 'Synthetic Editor', true),
 ('9f000000-0000-4000-8000-00000000000f', 'Synthetic Inactive', false);
insert into public.staff_roles (user_id, role) values
 ('9f000000-0000-4000-8000-00000000000a', 'admin'),
 ('9f000000-0000-4000-8000-00000000000e', 'editor'),
 ('9f000000-0000-4000-8000-00000000000f', 'editor');

-- Editor writes people and assignments; drafts stay hidden from anon.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-00000000000e', true);
select lives_ok($$ insert into public.church_people (id, full_name, honorific) values
  ('a0000000-0000-4000-8000-000000000001', 'Contoh Satu', 'Sdr.'),
  ('a0000000-0000-4000-8000-000000000002', 'Contoh Dua', 'Ztr.') $$, 'editor creates people');
select throws_ok($$ insert into public.church_people (full_name) values ('  contoh   SATU ') $$, '23514', null, 'untrimmed name is rejected');
select throws_ok($$ insert into public.church_people (full_name) values ('contoh   satu') $$, '23505', null, 'same name with other case and spaces is a duplicate');
select throws_ok($$ insert into public.church_people (full_name, honorific) values ('Contoh Tiga', ' Sdr.') $$, '23514', null, 'untrimmed honorific is rejected');

select lives_ok($$ insert into public.church_assignments (id, term_year, person_id, category, unit, role, position, status) values
  ('b0000000-0000-4000-8000-000000000001', 2027, 'a0000000-0000-4000-8000-000000000001', 'pimpinan', 'Ketua Jemaat', 'Ketua', 1, 'draft'),
  ('b0000000-0000-4000-8000-000000000002', 2027, 'a0000000-0000-4000-8000-000000000002', 'majelis', '', 'Anggota', 1, 'published') $$,
  'editor creates assignments');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (2027, 'a0000000-0000-4000-8000-000000000001', 'pimpinan', '', 'Ketua') $$, '23514', null, 'pimpinan needs a unit');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (2027, 'a0000000-0000-4000-8000-000000000001', 'majelis', 'Ketua Jemaat', 'Anggota') $$, '23514', null, 'majelis must not carry a unit');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (2027, 'a0000000-0000-4000-8000-000000000001', 'gembala', '', 'Anggota') $$, '23514', null, 'unknown category is rejected');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (1999, 'a0000000-0000-4000-8000-000000000001', 'majelis', '', 'Anggota') $$, '23514', null, 'term year out of range is rejected');
select throws_ok($$ insert into public.church_assignments (term_year, person_id, category, unit, role)
  values (2027, 'a0000000-0000-4000-8000-000000000002', 'majelis', '', 'Anggota') $$, '23505', null, 'same assignment twice is rejected');
reset role;

select is((select count(*)::int from public.audit_logs where entity_type = 'church_people'), 2, 'people creation is audited');
select is((select count(*)::int from public.audit_logs where entity_type = 'church_assignments' and action = 'content.created'), 2, 'assignment creation is audited');

-- Anon sees only published assignments and the people behind them (the JWT subject is a non-staff user).
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-000000000010', true);
set local role anon;
select is((select count(*)::int from public.church_assignments), 1, 'anon sees the published assignment only');
select is((select full_name from public.church_people), 'Contoh Dua', 'anon sees only the person with a published assignment');
select throws_ok($$ insert into public.church_people (full_name) values ('Anon Uji') $$, '42501', null, 'anon cannot write');
select throws_ok($$ select public.import_church_assignments(2027, '[{"category":"majelis","role":"Anggota","full_name":"Anon Uji"}]') $$, '42501', null, 'anon cannot import');
reset role;

-- Inactive staff and signed-in non-staff cannot write or import.
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-00000000000f', true);
set local role authenticated;
select throws_ok($$ insert into public.church_people (full_name) values ('Nonaktif Uji') $$, '42501', null, 'inactive staff cannot write');
select throws_ok($$ select public.import_church_assignments(2027, '[{"category":"majelis","role":"Anggota","full_name":"Nonaktif Uji"}]') $$, '42501', null, 'inactive staff cannot import');
reset role;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-000000000010', true);
set local role authenticated;
select throws_ok($$ select public.import_church_assignments(2027, '[{"category":"majelis","role":"Anggota","full_name":"Anggota Uji"}]') $$, '42501', null, 'non-staff cannot import');
select is((select count(*)::int from public.church_assignments), 1, 'non-staff sees published assignments only');
reset role;

-- Import: people are reused by normalised name, existing assignments are skipped, everything lands as draft.
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-00000000000e', true);
set local role authenticated;
select is(public.import_church_assignments(2027, '[
  {"category":"diakon","unit":"","role":"Pemimpin","position":1,"full_name":"Contoh Satu","honorific":"Sdr."},
  {"category":"diakon","role":"Anggota","position":2,"full_name":"contoh  tiga","honorific":"Sdr."},
  {"category":"departemen","unit":"Pria Advent","role":"Pemimpin","position":1,"full_name":"Contoh Tiga"},
  {"category":"majelis","role":"Anggota","position":1,"full_name":"Contoh Dua"}
]'), '{"people_created": 1, "assignments_created": 3, "assignments_skipped": 1}'::jsonb, 'import counts new people, new and skipped assignments');
select is(public.import_church_assignments(2027, '[{"category":"diakon","role":"Anggota","position":2,"full_name":"Contoh Tiga"}]'),
  '{"people_created": 0, "assignments_created": 0, "assignments_skipped": 1}'::jsonb, 'import again skips what exists');
select is((select count(*)::int from public.church_assignments where category in ('diakon', 'departemen') and status = 'draft'), 3, 'imported assignments are drafts');
select is((select honorific from public.church_people where full_name = 'contoh  tiga' or full_name = 'Contoh Tiga'), 'Sdr.', 'honorific is kept on the person');
select throws_ok($$ select public.import_church_assignments(2027, '[]') $$, '22023', null, 'empty import is rejected');
select throws_ok($$ select public.import_church_assignments(1990, '[{"category":"majelis","role":"Anggota","full_name":"Uji"}]') $$, '22023', null, 'invalid term year is rejected');
select throws_ok($$ select public.import_church_assignments(2027, '[
  {"category":"majelis","role":"Anggota","position":9,"full_name":"Sebelum Gagal"},
  {"category":"gembala","role":"Anggota","position":10,"full_name":"Gagal Uji"}]') $$, '23514', null, 'one bad row fails the whole import');
select is((select count(*)::int from public.church_people where full_name = 'Sebelum Gagal'), 0, 'a failed import leaves nothing behind');
reset role;

-- Admin delete keeps the reason and removes assignments with the person.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-00000000000a', true);
select is(public.delete_content_with_reason('church_assignments', 'b0000000-0000-4000-8000-000000000001', 'Salah input uji') ->> 'id',
  'b0000000-0000-4000-8000-000000000001', 'admin deletes an assignment with a reason');
select lives_ok($$ select public.delete_content_with_reason('church_people', 'a0000000-0000-4000-8000-000000000002', 'Orang uji dihapus') $$, 'admin deletes a person');
reset role;
select is((select changes ->> 'reason' from public.audit_logs where entity_type = 'church_people' and action = 'content.deleted'
  and entity_id = 'a0000000-0000-4000-8000-000000000002'), 'Orang uji dihapus', 'delete reason reaches the audit log');
select is((select count(*)::int from public.church_assignments where person_id = 'a0000000-0000-4000-8000-000000000002'), 0, 'deleting a person removes their assignments');

-- The editor cannot delete.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-00000000000e', true);
select is(public.delete_content_with_reason('church_people', 'a0000000-0000-4000-8000-000000000001', 'Uji hapus editor'), null, 'editor delete is filtered out by RLS');
reset role;
select is((select count(*)::int from public.church_people where id = 'a0000000-0000-4000-8000-000000000001'), 1, 'editor cannot delete a person');

select * from finish();
rollback;
