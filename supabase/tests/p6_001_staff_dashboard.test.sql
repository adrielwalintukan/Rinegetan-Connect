-- supabase/tests/p6_001_staff_dashboard.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.
select has_table('public', 'page_view_daily', 'page_view_daily exists');
select hasnt_column('public', 'page_view_daily', 'ip_hash', 'page views store no IP');
select hasnt_column('public', 'page_view_daily', 'user_agent', 'page views store no user agent');

insert into auth.users (id, email) values
 ('98000000-0000-4000-8000-00000000000a', 'p6001-admin@example.invalid'),
 ('98000000-0000-4000-8000-00000000000e', 'p6001-editor@example.invalid'),
 ('98000000-0000-4000-8000-00000000000f', 'p6001-inactive@example.invalid'),
 ('98000000-0000-4000-8000-000000000010', 'p6001-member@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('98000000-0000-4000-8000-00000000000a', 'Synthetic Admin', true),
 ('98000000-0000-4000-8000-00000000000e', 'Synthetic Editor', true),
 ('98000000-0000-4000-8000-00000000000f', 'Synthetic Inactive', false);
insert into public.staff_roles (user_id, role) values
 ('98000000-0000-4000-8000-00000000000a', 'admin'),
 ('98000000-0000-4000-8000-00000000000e', 'editor'),
 ('98000000-0000-4000-8000-00000000000f', 'editor');

set local role service_role;
insert into public.notification_subscriptions (endpoint, p256dh, auth, categories, consent_version) values
 ('https://push.example.invalid/send/p6001-a', 'public-key', 'auth-secret', array['ibadah', 'pengumuman'], '2026-11-17'),
 ('https://push.example.invalid/send/p6001-b', 'public-key', 'auth-secret', array['ibadah'], '2026-11-17');
select lives_ok($$ select public.record_page_view('/kegiatan') $$, 'service_role records a page view');
select lives_ok($$ select public.record_page_view('/kegiatan') $$, 'service_role records a second page view');
select throws_ok($$ select public.record_page_view('/kegiatan?x=1') $$, '23514', null, 'query strings are rejected');
select throws_ok($$ select public.record_page_view('kegiatan') $$, '23514', null, 'paths must start with a slash');
select throws_ok($$ select public.record_page_view(repeat('/a', 101)) $$, '23514', null, 'paths over 200 characters are rejected');
select throws_ok($$ select * from public.page_view_daily $$, '42501', null, 'service_role cannot read page views directly');
select throws_ok($$ select * from public.page_view_summary(30) $$, '42501', null, 'service_role cannot call the staff summary');
select throws_ok($$ select * from public.notification_category_counts() $$, '42501', null, 'service_role cannot call the staff counts');
reset role;

select results_eq($$ select views from public.page_view_daily where path = '/kegiatan' $$,
  $$ values (2::bigint) $$, 'two views of the same path on the same day collapse into one row');

set local role anon;
select throws_ok($$ select public.record_page_view('/kegiatan') $$, '42501', null, 'anon cannot record page views');
select throws_ok($$ select * from public.page_view_summary(30) $$, '42501', null, 'anon cannot read the summary');
select throws_ok($$ select * from public.notification_category_counts() $$, '42501', null, 'anon cannot read subscription counts');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-000000000010', true);
select throws_ok($$ select public.record_page_view('/kegiatan') $$, '42501', null, 'signed-in non-staff cannot record page views');
select throws_ok($$ select * from public.page_view_summary(30) $$, '42501', null, 'non-staff cannot read the summary');
select throws_ok($$ select * from public.notification_category_counts() $$, '42501', null, 'non-staff cannot read subscription counts');
select throws_ok($$ select * from public.page_view_daily $$, '42501', null, 'non-staff cannot read page views directly');

select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-00000000000f', true);
select throws_ok($$ select * from public.page_view_summary(30) $$, '42501', null, 'inactive staff cannot read the summary');

select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-00000000000e', true);
select results_eq($$ select category, total from public.notification_category_counts() where category in ('ibadah', 'pengumuman') $$,
  $$ values ('ibadah'::text, 2::bigint), ('pengumuman'::text, 1::bigint) $$, 'editor sees subscription totals per category');
select results_eq($$ select path, views from public.page_view_summary(30) where path = '/kegiatan' $$,
  $$ values ('/kegiatan'::text, 2::bigint) $$, 'editor sees the page-view summary');
select is((select count(*) from public.page_view_summary(100000)), (select count(*) from public.page_view_summary(90)), 'days are clamped to 90');

select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-00000000000a', true);
select results_eq($$ select path, views from public.page_view_summary(1) where path = '/kegiatan' $$,
  $$ values ('/kegiatan'::text, 2::bigint) $$, 'admin sees today in a one-day summary');
reset role;

select * from finish();
rollback;
