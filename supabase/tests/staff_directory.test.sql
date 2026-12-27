begin;
select plan(5);
insert into auth.users (id, email) values
  ('97000000-0000-4000-8000-00000000000a', 'admin@example.invalid'),
  ('97000000-0000-4000-8000-00000000000b', 'inactive@example.invalid'),
  ('97000000-0000-4000-8000-00000000000c', 'outside@example.invalid');
insert into public.profiles (id, display_name, is_active) values
  ('97000000-0000-4000-8000-00000000000a', 'Admin', true),
  ('97000000-0000-4000-8000-00000000000b', 'Inactive', false);
insert into public.staff_roles (user_id, role) values
  ('97000000-0000-4000-8000-00000000000a', 'admin'),
  ('97000000-0000-4000-8000-00000000000b', 'editor');

select ok(not has_function_privilege('anon', 'public.staff_directory()', 'execute'), 'anonymous access denied');
set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000a', true);
select is((select email from public.staff_directory() where id = auth.uid()), 'admin@example.invalid', 'own account');
select is((select email from public.staff_directory() where not is_active and display_name = 'Inactive'), 'inactive@example.invalid', 'inactive staff');
select is_empty($$select id from public.staff_directory() where email = 'outside@example.invalid'$$, 'no unrelated Auth users');
reset role;
update public.profiles set is_active = true where id = '97000000-0000-4000-8000-00000000000b';
set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-00000000000b', true);
select is_empty($$select * from public.staff_directory()$$, 'editor lacks staf.kelola');
select * from finish();
rollback;
