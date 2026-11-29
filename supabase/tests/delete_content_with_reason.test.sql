begin;
select plan(7);

select ok(to_regprocedure('public.set_audit_reason(text)') is null, 'old set_audit_reason RPC is gone');
select ok(not has_function_privilege('anon', 'public.delete_content_with_reason(text, uuid, text)', 'execute'),
  'anon cannot execute delete_content_with_reason');

insert into auth.users (id, email) values
  ('71900000-0000-4000-8000-00000000000a', 'delete-admin@example.invalid'),
  ('71900000-0000-4000-8000-00000000000e', 'delete-editor@example.invalid');
insert into public.profiles (id, display_name, is_active) values
  ('71900000-0000-4000-8000-00000000000a', 'Admin hapus uji', true),
  ('71900000-0000-4000-8000-00000000000e', 'Editor hapus uji', true);
insert into public.staff_roles (user_id, role) values
  ('71900000-0000-4000-8000-00000000000a', 'admin'),
  ('71900000-0000-4000-8000-00000000000e', 'editor');
insert into public.announcements (id, title, slug, summary, body, status) values
  ('71900000-0000-4000-8000-000000000001', 'Warta hapus uji', 'warta-hapus-uji', 'Ringkasan', 'Isi', 'draft');

set local role authenticated;
select set_config('request.jwt.claim.sub', '71900000-0000-4000-8000-00000000000e', true);
select is(public.delete_content_with_reason('announcements', '71900000-0000-4000-8000-000000000001', 'Editor mencoba'),
  null, 'Editor deletes nothing (RLS still applies)');
select throws_ok($$ select public.delete_content_with_reason('audit_logs', gen_random_uuid(), 'x') $$,
  '22023', null, 'unsupported tables are rejected');

select set_config('request.jwt.claim.sub', '71900000-0000-4000-8000-00000000000a', true);
select is(public.delete_content_with_reason('announcements', '71900000-0000-4000-8000-000000000001', 'Warta ganda')->>'id',
  '71900000-0000-4000-8000-000000000001', 'Admin delete returns the deleted row');
reset role;

select ok(not exists (select 1 from public.announcements where id = '71900000-0000-4000-8000-000000000001'),
  'announcement is deleted');
select is((select changes->>'reason' from public.audit_logs
  where entity_id = '71900000-0000-4000-8000-000000000001' and action = 'content.deleted'),
  'Warta ganda', 'audit log keeps the Admin reason');

select * from finish();
rollback;
