-- supabase/tests/p6_014_ibadah_satu_input.test.sql
begin;
select no_plan();

select ok(to_regclass('public.departments') is null, 'Departemen is retired');
select col_not_null('public', 'worship_services', 'announce', 'announce is never null');
select col_default_is('public', 'worship_services', 'announce', 'false', 'a service is not announced unless ticked');
select throws_ok($$ select public.delete_content_with_reason('departments', gen_random_uuid(), 'alasan uji') $$, '22023', 'unsupported entity', 'deleting a department is no longer offered');

insert into public.worship_services (service_type, service_date, start_time, status, announce) values ('rabu_malam', '2031-01-08', '19:00', 'published', true);
select is((select announce from public.worship_services where service_date = '2031-01-08'), true, 'the choice is stored');

select * from finish();
rollback;
