-- supabase/tests/p8_001_pengingat_otomatis.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.
select has_column('public', 'events', 'auto_reminder', 'events.auto_reminder exists');
select has_column('public', 'worship_services', 'auto_reminder', 'worship_services.auto_reminder exists');
select col_not_null('public', 'events', 'auto_reminder', 'events.auto_reminder is not null');
select col_not_null('public', 'worship_services', 'auto_reminder', 'worship_services.auto_reminder is not null');
select col_default_is('public', 'events', 'auto_reminder', 'false', 'events.auto_reminder defaults to false');
select col_default_is('public', 'worship_services', 'auto_reminder', 'false', 'worship_services.auto_reminder defaults to false');

insert into auth.users (id, email) values
 ('9f000000-0000-4000-8000-0000000008a1', 'p8001-konten@example.invalid'),
 ('9f000000-0000-4000-8000-0000000008b1', 'p8001-ibadah@example.invalid');
insert into public.profiles (id, display_name, is_active) values
 ('9f000000-0000-4000-8000-0000000008a1', 'Synthetic Konten', true),
 ('9f000000-0000-4000-8000-0000000008b1', 'Synthetic Ibadah', true);
insert into public.roles (code, name, description, is_system, position) values
 ('p8001_konten', 'Uji konten', 'uji', false, 90),
 ('p8001_ibadah', 'Uji ibadah', 'uji', false, 91);
insert into public.role_permissions (role_code, permission_code) values
 ('p8001_konten', 'dasbor.lihat'), ('p8001_konten', 'konten.lihat'), ('p8001_konten', 'konten.kelola'),
 ('p8001_ibadah', 'dasbor.lihat'), ('p8001_ibadah', 'ibadah.lihat'), ('p8001_ibadah', 'ibadah.kelola');
insert into public.staff_roles (user_id, role) values
 ('9f000000-0000-4000-8000-0000000008a1', 'p8001_konten'),
 ('9f000000-0000-4000-8000-0000000008b1', 'p8001_ibadah');

insert into public.worship_services (id, service_type, service_date, start_time) values
 ('80000000-0000-4000-8000-000000000001', 'sabat', current_date + 1, '09:00');
insert into public.events (id, title, slug, summary, starts_at, ends_at) values
 ('80000000-0000-4000-8000-0000000000e1', 'Uji kegiatan', 'uji-kegiatan-p8001', 'ringkas', now() + interval '2 days', now() + interval '3 days');

select is((select auto_reminder from public.events where id = '80000000-0000-4000-8000-0000000000e1'), false, 'new event defaults to false');
select is((select auto_reminder from public.worship_services where id = '80000000-0000-4000-8000-000000000001'), false, 'new worship service defaults to false');

-- konten.kelola toggles events.
set local role authenticated;
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000008a1', true);
update public.events set auto_reminder = true where id = '80000000-0000-4000-8000-0000000000e1';
select is((select auto_reminder from public.events where id = '80000000-0000-4000-8000-0000000000e1'), true, 'konten.kelola can enable auto_reminder on an event');

-- ibadah.kelola toggles worship services.
select set_config('request.jwt.claim.sub', '9f000000-0000-4000-8000-0000000008b1', true);
update public.worship_services set auto_reminder = true where id = '80000000-0000-4000-8000-000000000001';
select is((select auto_reminder from public.worship_services where id = '80000000-0000-4000-8000-000000000001'), true, 'ibadah.kelola can enable auto_reminder on a worship service');
reset role;

-- anon cannot change either (permission error or 0 rows).
update public.events set auto_reminder = false where id = '80000000-0000-4000-8000-0000000000e1';
update public.worship_services set auto_reminder = false where id = '80000000-0000-4000-8000-000000000001';
set local role anon;
select throws_ok($$ update public.events set auto_reminder = false where id = '80000000-0000-4000-8000-0000000000e1' $$, '42501', null, 'anon cannot update events');
select throws_ok($$ update public.worship_services set auto_reminder = true where id = '80000000-0000-4000-8000-000000000001' $$, '42501', null, 'anon cannot update worship_services');
reset role;
select is((select auto_reminder from public.events where id = '80000000-0000-4000-8000-0000000000e1'), false, 'event unchanged after anon attempt');

select * from finish();
rollback;
