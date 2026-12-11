-- supabase/tests/p7_001_whatsapp.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.
select has_table('public', 'whatsapp_settings', 'whatsapp_settings exists');
select has_table('public', 'whatsapp_recipients', 'whatsapp_recipients exists');
select has_table('public', 'whatsapp_messages', 'whatsapp_messages exists');
select has_column('public', 'announcements', 'cover_asset_id', 'announcements.cover_asset_id exists');

insert into auth.users (id, email) values
 ('9f000000-0000-4000-8000-0000000007a1', 'p7001-admin@example.invalid'),
 ('9f000000-0000-4000-8000-0000000007e1', 'p7001-editor@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('9f000000-0000-4000-8000-0000000007a1', 'Synthetic Admin', true),
 ('9f000000-0000-4000-8000-0000000007e1', 'Synthetic Editor', true);
insert into public.staff_roles (user_id, role) values
 ('9f000000-0000-4000-8000-0000000007a1', 'admin'),
 ('9f000000-0000-4000-8000-0000000007e1', 'editor');

-- Admin writes recipients and messages.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000007a1', true);
select lives_ok($$ insert into public.whatsapp_recipients (id, name, phone, notify_prayer) values
  ('c0000000-0000-4000-8000-000000000001', 'Contoh Penerima', '6281234567890@c.us', true) $$, 'admin inserts a recipient');
select throws_ok($$ insert into public.whatsapp_recipients (name, phone) values ('Salah Nomor', '0812') $$, '23514', null, 'phone 0812 is rejected');
select throws_ok($$ insert into public.whatsapp_settings (id) values (2) $$, '23514', null, 'second settings row is rejected');
select lives_ok($$ insert into public.whatsapp_messages (kind, source_table, chat_id, status) values
  ('staff_notification', 'prayer_requests', '6281234567890@c.us', 'sent'),
  ('group_post', 'announcements', '120363000000000000@g.us', 'sent') $$, 'admin inserts messages');
select is((select count(*)::int from public.whatsapp_messages), 2, 'admin sees every message');
reset role;

-- The audit row exists and holds only the last 4 digits.
select is((select count(*)::int from public.audit_logs where entity_type = 'whatsapp_recipients' and action = 'content.created'), 1, 'recipient insert writes one audit row');
select is((select count(*)::int from public.audit_logs where entity_type = 'whatsapp_recipients' and changes::text like '%6281234567890%'), 0, 'audit does not hold the full number');
select is((select changes ->> 'phone' from public.audit_logs where entity_type = 'whatsapp_recipients'), '***7890', 'audit keeps the last 4 digits');

-- Editor: no recipients, only group_post messages.
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000007e1', true);
set local role authenticated;
select is((select count(*)::int from public.whatsapp_recipients), 0, 'editor cannot see recipients');
select is((select count(*)::int from public.whatsapp_messages where kind = 'staff_notification'), 0, 'editor cannot see staff notifications');
select is((select count(*)::int from public.whatsapp_messages where kind = 'group_post'), 1, 'editor sees group posts');
select throws_ok($$ insert into public.whatsapp_messages (kind, status) values ('test', 'sent') $$, '42501', null, 'editor cannot insert messages');
reset role;

-- Anon has no access at all.
set local role anon;
select throws_ok($$ select 1 from public.whatsapp_recipients $$, '42501', null, 'anon cannot select recipients');
select throws_ok($$ select 1 from public.whatsapp_messages $$, '42501', null, 'anon cannot select messages');
select throws_ok($$ select 1 from public.whatsapp_settings $$, '42501', null, 'anon cannot select settings');
reset role;

select * from finish();
rollback;
