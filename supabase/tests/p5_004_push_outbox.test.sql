-- supabase/tests/p5_004_push_outbox.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.

select has_table('public', 'notification_outbox', 'outbox exists');
select has_table('public', 'notification_deliveries', 'deliveries exist');
select hasnt_column('public', 'notification_deliveries', 'title', 'a delivery holds no content or person data');

-- Two devices: one wants announcements, one wants only worship schedules.
insert into public.notification_subscriptions (endpoint, p256dh, auth, categories, consent_version) values
  ('https://push.example.invalid/send/a', 'k', 'a', array['pengumuman'], '2026-11-17'),
  ('https://push.example.invalid/send/b', 'k', 'a', array['ibadah'], '2026-11-17');

-- Publishing creates one outbox row; a draft and a repeat publish do not.
insert into public.announcements (id, title, slug, summary, body, status) values
  ('00000000-0000-4000-8000-0000000000a1', 'Uji pengumuman', 'uji-pengumuman', 'ringkas', 'isi', 'draft');
select is((select count(*)::int from public.notification_outbox), 0, 'a draft notifies nobody');
update public.announcements set status = 'published' where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from public.notification_outbox where category = 'pengumuman' and url = '/kegiatan'), 1, 'first publish records one outbox row');
update public.announcements set status = 'archived' where id = '00000000-0000-4000-8000-0000000000a1';
update public.announcements set status = 'published' where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from public.notification_outbox), 1, 'publishing again does not notify twice');

insert into public.notification_outbox (category, title, url, source_table, source_id, created_at, fanned_out_at)
  values ('pengumuman', 'Lama', '/kegiatan', 'announcements', '00000000-0000-4000-8000-0000000000ff', now() - interval '100 days', now() - interval '100 days');

insert into public.worship_services (service_type, service_date, start_time, status) values ('sabat', '2031-01-04', '09:00', 'published');
select is((select title from public.notification_outbox where category = 'ibadah'), 'Jadwal ibadah baru: Ibadah Sabat (04-01-2031)', 'a published service records a readable title');

-- Fan-out reaches only the devices that chose the category.
select is(public.notification_fan_out(), 2, 'fan-out creates one delivery per matching device');
select is((select count(*)::int from public.notification_deliveries d join public.notification_outbox o on o.id = d.outbox_id where o.category = 'pengumuman' and d.endpoint = 'https://push.example.invalid/send/a'), 1, 'device a gets the announcement');
select is((select count(*)::int from public.notification_deliveries d join public.notification_outbox o on o.id = d.outbox_id where o.category = 'pengumuman' and d.endpoint = 'https://push.example.invalid/send/b'), 0, 'device b did not choose announcements');
select is(public.notification_fan_out(), 0, 'fan-out never repeats an outbox row');
select is((select count(*)::int from public.notification_outbox where title = 'Lama'), 0, 'records older than 90 days are removed');

-- Frequency cap: a second announcement within 6 hours is skipped for the same device.
insert into public.announcements (id, title, slug, summary, body, status) values
  ('00000000-0000-4000-8000-0000000000a2', 'Uji dua', 'uji-dua', 'ringkas', 'isi', 'published');
select is(public.notification_fan_out(), 1, 'second announcement still produces a delivery row');
select is((select count(*)::int from public.notification_deliveries where status = 'skipped_cap'), 1, 'the cap skips it for the same device');

-- Due deliveries are claimed once.
select is((select count(*)::int from public.notification_due_deliveries(10)), 2, 'both pending deliveries are handed out');
select is((select count(*)::int from public.notification_due_deliveries(10)), 0, 'a claimed delivery is not handed out again straight away');

-- Retry schedule and permanent failure.
create temp table d as select id from public.notification_deliveries where endpoint = 'https://push.example.invalid/send/a' and status = 'pending';
select public.notification_mark_delivery((select id from d), 'retry', 503);
select is((select attempts from public.notification_deliveries where id = (select id from d)), 1, 'a retry counts the attempt');
select ok((select next_attempt_at between now() + interval '50 seconds' and now() + interval '70 seconds' from public.notification_deliveries where id = (select id from d)), 'the first retry is due in about a minute');
select public.notification_mark_delivery((select id from d), 'retry', 503);
select ok((select next_attempt_at between now() + interval '4 minutes' and now() + interval '6 minutes' from public.notification_deliveries where id = (select id from d)), 'the second retry is due in about five minutes');
select public.notification_mark_delivery((select id from d), 'retry', 503);
select ok((select next_attempt_at between now() + interval '29 minutes' and now() + interval '31 minutes' from public.notification_deliveries where id = (select id from d)), 'the third retry is due in about thirty minutes');
select public.notification_mark_delivery((select id from d), 'retry', 503);
select is((select status from public.notification_deliveries where id = (select id from d)), 'failed', 'after the last retry the delivery is failed');

-- Success and a gone device.
select public.notification_mark_delivery((select id from public.notification_deliveries where endpoint = 'https://push.example.invalid/send/b'), 'sent', 201);
select is((select status from public.notification_deliveries where endpoint = 'https://push.example.invalid/send/b'), 'sent', 'a sent delivery is marked sent');
select public.notification_mark_delivery((select id from public.notification_deliveries where endpoint = 'https://push.example.invalid/send/b'), 'gone', 410);
select is((select count(*)::int from public.notification_subscriptions where endpoint = 'https://push.example.invalid/send/b'), 0, 'a 410 removes the subscription');
select is((select count(*)::int from public.notification_deliveries where endpoint = 'https://push.example.invalid/send/b'), 0, 'and its deliveries with it');
select throws_ok($$ select public.notification_mark_delivery(gen_random_uuid(), 'bogus', 1) $$, 'P0001', 'notification_result_invalid', 'unknown results are refused');

select ok(public.notification_stats() ? 'pending', 'stats are available');
select ok(not (public.notification_stats()::text ~* 'https://'), 'stats never carry an endpoint');

-- Privileges: only service_role runs the sender functions, and nobody reads the tables directly.
select ok(not has_function_privilege('anon', 'public.notification_fan_out()', 'execute'), 'anon cannot fan out');
select ok(not has_function_privilege('authenticated', 'public.notification_due_deliveries(integer)', 'execute'), 'signed-in users cannot read due deliveries');
select ok(has_function_privilege('service_role', 'public.notification_mark_delivery(uuid,text,integer)', 'execute'), 'service_role marks deliveries');
select ok(not has_table_privilege('service_role', 'public.notification_outbox', 'select'), 'service_role has no direct table read');
select ok(not has_table_privilege('authenticated', 'public.notification_deliveries', 'select'), 'signed-in users cannot read deliveries');

select * from finish();
rollback;
