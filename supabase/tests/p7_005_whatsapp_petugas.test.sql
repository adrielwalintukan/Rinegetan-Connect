-- supabase/tests/p7_005_whatsapp_petugas.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.
select has_table('public', 'kontak_petugas', 'kontak_petugas exists');
select has_column('public', 'whatsapp_settings', 'group_bot_id', 'whatsapp_settings.group_bot_id exists');
select has_column('public', 'whatsapp_messages', 'contact_id', 'whatsapp_messages.contact_id exists');

insert into auth.users (id, email) values
 ('9f000000-0000-4000-8000-0000000005a1', 'p7005-admin@example.invalid'),
 ('9f000000-0000-4000-8000-0000000005b1', 'p7005-ibadah@example.invalid'),
 ('9f000000-0000-4000-8000-0000000005c1', 'p7005-lihat@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('9f000000-0000-4000-8000-0000000005a1', 'Synthetic Admin', true),
 ('9f000000-0000-4000-8000-0000000005b1', 'Synthetic Ibadah', true),
 ('9f000000-0000-4000-8000-0000000005c1', 'Synthetic Lihat', true);
-- A role that manages worship services but not events; ketua_jemaat only views.
insert into public.roles (code, name, description, is_system, position) values ('p7005_ibadah', 'Uji ibadah', 'uji', false, 90);
insert into public.role_permissions (role_code, permission_code) values
 ('p7005_ibadah', 'dasbor.lihat'), ('p7005_ibadah', 'ibadah.lihat'), ('p7005_ibadah', 'ibadah.kelola');
insert into public.staff_roles (user_id, role) values
 ('9f000000-0000-4000-8000-0000000005a1', 'admin'),
 ('9f000000-0000-4000-8000-0000000005b1', 'p7005_ibadah'),
 ('9f000000-0000-4000-8000-0000000005c1', 'ketua_jemaat');

insert into public.worship_services (id, service_type, service_date, start_time) values
 ('50000000-0000-4000-8000-000000000001', 'sabat', current_date + 1, '09:00'),
 ('50000000-0000-4000-8000-000000000002', 'sabat', (now() at time zone 'Asia/Makassar')::date - 8, '09:00'),
 ('50000000-0000-4000-8000-000000000003', 'sabat', (now() at time zone 'Asia/Makassar')::date - 6, '09:00');
insert into public.events (id, title, slug, summary, starts_at, ends_at) values
 ('50000000-0000-4000-8000-0000000000e1', 'Uji kegiatan', 'uji-kegiatan-p7005', 'ringkas', now() + interval '2 days', now() + interval '3 days'),
 ('50000000-0000-4000-8000-0000000000e2', 'Uji kegiatan lama', 'uji-kegiatan-lama-p7005', 'ringkas', now() - interval '9 days', now() - interval '8 days');

-- Constraints (as the table owner).
select throws_ok($$ insert into public.kontak_petugas (role, name, phone) values ('Pemandu', 'Tanpa Sumber', '6281234567890@c.us') $$, '23514', null, 'no source is rejected');
select throws_ok($$ insert into public.kontak_petugas (worship_service_id, event_id, role, name, phone) values
  ('50000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-0000000000e1', 'Pemandu', 'Dua Sumber', '6281234567890@c.us') $$, '23514', null, 'two sources is rejected');
select throws_ok($$ insert into public.kontak_petugas (worship_service_id, role, name, phone) values
  ('50000000-0000-4000-8000-000000000001', 'Pemandu', 'Salah Nomor', '0812345678') $$, '23514', null, 'phone 0812 is rejected');
select lives_ok($$ insert into public.kontak_petugas (id, event_id, role, name, phone) values
  ('c1000000-0000-4000-8000-0000000000e1', '50000000-0000-4000-8000-0000000000e1', 'Pemandu', 'Contoh Kegiatan', '6281234567890@c.us') $$, 'a valid event contact is accepted');
select throws_ok($$ insert into public.kontak_petugas (event_id, role, name, phone) values
  ('50000000-0000-4000-8000-0000000000e1', 'Pemandu', 'Contoh Kegiatan', '6281234567891@c.us') $$, '23505', null, 'same role and name twice per event is rejected');

-- ibadah.kelola: worship contacts yes, event contacts invisible and unwritable.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000005b1', true);
select lives_ok($$ insert into public.kontak_petugas (id, worship_service_id, role, name, phone) values
  ('c1000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Pemimpin Pujian', 'Contoh Satu', '6281234567890@c.us') $$, 'ibadah.kelola inserts a worship contact');
select is((select count(*)::int from public.kontak_petugas where worship_service_id is not null), 1, 'ibadah.kelola sees the worship contact');
select is((select count(*)::int from public.kontak_petugas where event_id is not null), 0, 'ibadah.kelola sees no event contact');
select throws_ok($$ insert into public.kontak_petugas (event_id, role, name, phone) values
  ('50000000-0000-4000-8000-0000000000e1', 'Lain', 'Contoh Dua', '6281234567892@c.us') $$, '42501', null, 'ibadah.kelola cannot insert an event contact');

-- save_kontak_petugas keeps ids for the same (role, name), drops the rest, adds new ones.
select lives_ok($$ select public.save_kontak_petugas('worship_services', '50000000-0000-4000-8000-000000000001', '[
  {"role":"Pemimpin Pujian","name":"Contoh Satu","phone":"6281234567899@c.us","position":0},
  {"role":"Khotbah","name":"Contoh Tiga","phone":"6281234567893@c.us","position":1}]'::jsonb) $$, 'save runs');
select is((select id from public.kontak_petugas where name = 'Contoh Satu'), 'c1000000-0000-4000-8000-000000000001'::uuid, 'save keeps the id of an unchanged (role, name)');
select is((select phone from public.kontak_petugas where name = 'Contoh Satu'), '6281234567899@c.us', 'save updates the phone');
select is((select count(*)::int from public.kontak_petugas where worship_service_id = '50000000-0000-4000-8000-000000000001'), 2, 'save adds the new contact');
select lives_ok($$ select public.save_kontak_petugas('worship_services', '50000000-0000-4000-8000-000000000001', '[
  {"role":"Pemimpin Pujian","name":"Contoh Satu","phone":"6281234567899@c.us","position":0}]'::jsonb) $$, 'second save runs in the same transaction');
select is((select count(*)::int from public.kontak_petugas where worship_service_id = '50000000-0000-4000-8000-000000000001'), 1, 'save deletes contacts that were not sent');
select is((select id from public.kontak_petugas where name = 'Contoh Satu'), 'c1000000-0000-4000-8000-000000000001'::uuid, 'id is still kept after the second save');
reset role;
create temp table p7005_audit_before as select count(*)::int as n from public.audit_logs where entity_type = 'kontak_petugas';
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000005b1', true);
select lives_ok($$ select public.save_kontak_petugas('worship_services', '50000000-0000-4000-8000-000000000001', '[
  {"role":"Pemimpin Pujian","name":"Contoh Satu","phone":"6281234567899@c.us","position":0}]'::jsonb) $$, 'identical save runs');
select throws_ok($$ select public.save_kontak_petugas('prayer_requests', '50000000-0000-4000-8000-000000000001', '[]'::jsonb) $$, '22023', null, 'unknown source table is rejected');
select throws_ok($$ select public.save_kontak_petugas('events', '50000000-0000-4000-8000-0000000000e1', '[
  {"role":"Lain","name":"Contoh Dua","phone":"6281234567892@c.us","position":0}]'::jsonb) $$, '42501', null, 'RLS applies inside save: no event rights');
reset role;
select is((select count(*)::int from public.audit_logs where entity_type = 'kontak_petugas'), (select n from p7005_audit_before), 'identical save adds no audit row');

-- Audit holds only the last 4 digits.
select is((select changes ->> 'phone' from public.audit_logs where entity_type = 'kontak_petugas' and entity_id = 'c1000000-0000-4000-8000-000000000001' and action = 'content.created'), '***7890', 'audit keeps the last 4 digits');
select is((select count(*)::int from public.audit_logs where entity_type = 'kontak_petugas' and changes::text like '%62812345678%'), 0, 'audit does not hold a full number');

-- ibadah.lihat only: no rows; anon: refused.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000005c1', true);
select is((select count(*)::int from public.kontak_petugas), 0, 'ibadah.lihat sees no contacts');
reset role;
set local role anon;
select throws_ok($$ select 1 from public.kontak_petugas $$, '42501', null, 'anon cannot select contacts');
select throws_ok($$ select public.save_kontak_petugas('events', '50000000-0000-4000-8000-0000000000e1', '[]'::jsonb) $$, '42501', null, 'anon cannot run save');
reset role;

-- whatsapp_messages takes petugas rows for events (admin writes, view-only staff cannot read them).
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000005a1', true);
select lives_ok($$ insert into public.whatsapp_messages (kind, source_table, source_id, contact_id, chat_id, status) values
  ('petugas', 'events', '50000000-0000-4000-8000-0000000000e1', 'c1000000-0000-4000-8000-0000000000e1', '6281234567890@c.us', 'sent'),
  ('petugas', 'events', '50000000-0000-4000-8000-0000000000e2', null, '6281234567896@c.us', 'sent'),
  ('petugas', 'worship_services', '50000000-0000-4000-8000-000000000002', null, '6281234567897@c.us', 'sent'),
  ('petugas', 'events', '50000000-0000-4000-8000-0000000000ff', null, '6281234567898@c.us', 'sent'),
  ('petugas', 'worship_services', '50000000-0000-4000-8000-000000000003', null, '6281234567801@c.us', 'sent') $$, 'admin inserts petugas messages');
select is((select count(*)::int from public.whatsapp_messages where kind = 'petugas' and source_table = 'events'), 3, 'admin reads the petugas messages');
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000005c1', true);
select is((select count(*)::int from public.whatsapp_messages where kind = 'petugas'), 0, 'ibadah.lihat cannot read petugas messages');
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000005b1', true);
select is((select count(*)::int from public.whatsapp_messages where kind = 'petugas'), 0, 'ibadah.kelola cannot read petugas messages');
reset role;

-- Purge.
insert into public.kontak_petugas (worship_service_id, role, name, phone) values
 ('50000000-0000-4000-8000-000000000002', 'Lama', 'Contoh Lama', '6281234567894@c.us'),
 ('50000000-0000-4000-8000-000000000003', 'Baru', 'Contoh Baru', '6281234567895@c.us');
insert into public.kontak_petugas (event_id, role, name, phone) values
 ('50000000-0000-4000-8000-0000000000e2', 'Lama', 'Contoh Kegiatan Lama', '6281234567896@c.us');
select ok(not has_function_privilege('authenticated', 'public.purge_expired_kontak_petugas()', 'execute'), 'authenticated cannot execute purge');
select ok(not has_function_privilege('anon', 'public.purge_expired_kontak_petugas()', 'execute'), 'anon cannot execute purge');
select ok(has_function_privilege('service_role', 'public.purge_expired_kontak_petugas()', 'execute'), 'service_role can execute purge');
select ok(not has_function_privilege('anon', 'public.save_kontak_petugas(text, uuid, jsonb)', 'execute'), 'anon cannot execute save');
select is(public.purge_expired_kontak_petugas(), 2, 'purge removes the 8-day worship contact and the 8-day event contact');
select is((select count(*)::int from public.kontak_petugas where name = 'Contoh Lama'), 0, 'service 8 days ago is gone');
select is((select count(*)::int from public.kontak_petugas where name = 'Contoh Baru'), 1, 'service 6 days ago stays');
select is((select count(*)::int from public.kontak_petugas where name = 'Contoh Kegiatan Lama'), 0, 'event ended 8 days ago is gone');
select is((select count(*)::int from public.kontak_petugas where name = 'Contoh Kegiatan'), 1, 'upcoming event contact stays');
select is((select chat_id from public.whatsapp_messages where kind = 'petugas' and source_id = '50000000-0000-4000-8000-0000000000e2'), '***7896', 'petugas message of an expired source has a masked chat_id');
select is((select chat_id from public.whatsapp_messages where kind = 'petugas' and source_id = '50000000-0000-4000-8000-0000000000e1'), '6281234567890@c.us', 'petugas message of a live source is untouched');
select is((select chat_id from public.whatsapp_messages where kind = 'petugas' and source_id = '50000000-0000-4000-8000-000000000002'), '***7897', 'expired worship service log is masked');
select is((select chat_id from public.whatsapp_messages where kind = 'petugas' and source_id = '50000000-0000-4000-8000-0000000000ff'), '***7898', 'log of a deleted source is masked');
select is((select chat_id from public.whatsapp_messages where kind = 'petugas' and source_id = '50000000-0000-4000-8000-000000000003'), '6281234567801@c.us', 'log of a recent worship service is untouched');
select is((select count(*)::int from public.whatsapp_messages where chat_id like '%62812345678%' and source_id = '50000000-0000-4000-8000-0000000000e2'), 0, 'no full number remains for the expired source');

select * from finish();
rollback;
