-- supabase/tests/p7_002_form_insert_grants.test.sql
-- service_role is INSERT-only on the pastoral tables; the form routes must insert without RETURNING.
begin;
select plan(6);
set local role service_role;
select lives_ok($$ insert into public.prayer_requests (id, name, request, consent_version)
  values ('a0000000-0000-4000-8000-000000000001', 'Contoh', 'Mohon doa untuk keluarga', 'v1') $$, 'service_role inserts a prayer request with an explicit id');
select lives_ok($$ insert into public.visitor_submissions (id, name, contact, consent_version)
  values ('a0000000-0000-4000-8000-000000000002', 'Contoh', '081234567890', 'v1') $$, 'service_role inserts a visitor submission with an explicit id');
select throws_ok($$ select id from public.prayer_requests $$, '42501', null, 'service_role cannot select prayer_requests');
select throws_ok($$ select id from public.visitor_submissions $$, '42501', null, 'service_role cannot select visitor_submissions');
select throws_ok($$ insert into public.prayer_requests (name, request, consent_version) values ('x', 'y', 'v1') returning id $$, '42501', null, 'INSERT ... RETURNING is denied');
select throws_ok($$ insert into public.visitor_submissions (name, contact, consent_version) values ('x', '081234567890', 'v1') returning id $$, '42501', null, 'visitor INSERT ... RETURNING is denied');
select * from finish();
rollback;
