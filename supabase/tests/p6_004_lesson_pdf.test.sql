-- supabase/tests/p6_004_lesson_pdf.test.sql
begin;
select no_plan();
-- Synthetic fixtures only; everything is rolled back.
select is((select public from storage.buckets where id = 'course-files'), false, 'course-files bucket is private');
select is((select allowed_mime_types from storage.buckets where id = 'course-files'), array['application/pdf'], 'bucket accepts PDF only');
select is((select file_size_limit from storage.buckets where id = 'course-files'), 20971520::bigint, 'bucket limit is 20 MB');

insert into auth.users (id, email) values
 ('9b000000-0000-4000-8000-00000000000e', 'p6004-editor@example.invalid'),
 ('9b000000-0000-4000-8000-000000000010', 'p6004-member@example.invalid');
insert into public.profiles (id, display_name, is_active) values ('9b000000-0000-4000-8000-00000000000e', 'Synthetic Editor', true);
insert into public.staff_roles (user_id, role) values ('9b000000-0000-4000-8000-00000000000e', 'editor');

insert into public.courses (id, title, slug, status) values ('9c000000-0000-4000-8000-000000000001', 'Course PDF uji', 'course-pdf-uji', 'published');
insert into public.course_lessons (id, course_id, title, slug, body, position, status) values
 ('9d000000-0000-4000-8000-000000000001', '9c000000-0000-4000-8000-000000000001', 'Lesson PDF uji', 'lesson-pdf-uji', '', 1, 'draft');

-- Attachment columns must agree with each other and with the lesson id.
select throws_ok($$ update public.course_lessons set attachment_path = 'lessons/9d000000-0000-4000-8000-000000000001/9e000000-0000-4000-8000-000000000001.pdf'
  where id = '9d000000-0000-4000-8000-000000000001' $$, '23514', null, 'path without source and size is rejected');
select throws_ok($$ update public.course_lessons set attachment_path = 'lessons/9d000000-0000-4000-8000-000000000002/9e000000-0000-4000-8000-000000000001.pdf',
  attachment_source = 'Materi jemaat', attachment_size = 1000 where id = '9d000000-0000-4000-8000-000000000001' $$, '23514', null, 'path under another lesson is rejected');
select throws_ok($$ update public.course_lessons set attachment_path = 'lessons/9d000000-0000-4000-8000-000000000001/../x.pdf',
  attachment_source = 'Materi jemaat', attachment_size = 1000 where id = '9d000000-0000-4000-8000-000000000001' $$, '23514', null, 'path traversal is rejected');
select throws_ok($$ update public.course_lessons set attachment_path = 'lessons/9d000000-0000-4000-8000-000000000001/9e000000-0000-4000-8000-000000000001.pdf',
  attachment_source = 'Materi jemaat', attachment_size = 20971521 where id = '9d000000-0000-4000-8000-000000000001' $$, '23514', null, 'size over 20 MB is rejected');
select throws_ok($$ update public.course_lessons set attachment_path = 'lessons/9d000000-0000-4000-8000-000000000001/9e000000-0000-4000-8000-000000000001.pdf',
  attachment_source = ' ', attachment_size = 1000 where id = '9d000000-0000-4000-8000-000000000001' $$, '23514', null, 'blank source is rejected');
select throws_ok($$ update public.course_lessons set status = 'published' where id = '9d000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'published lesson without text or PDF is rejected');

set local role authenticated;
select set_config('request.jwt.claim.sub', '9b000000-0000-4000-8000-00000000000e', true);
select lives_ok($$ update public.course_lessons set attachment_path = 'lessons/9d000000-0000-4000-8000-000000000001/9e000000-0000-4000-8000-000000000001.pdf',
  attachment_source = 'Materi buatan jemaat', attachment_size = 123456 where id = '9d000000-0000-4000-8000-000000000001' $$, 'editor attaches a PDF');
select lives_ok($$ update public.course_lessons set status = 'published' where id = '9d000000-0000-4000-8000-000000000001' $$, 'PDF-only lesson can be published');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('course-files', 'lessons/9d000000-0000-4000-8000-000000000001/9e000000-0000-4000-8000-000000000002.pdf') $$,
  'editor may upload under a lesson folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('course-files', 'lain/berkas.pdf') $$, '42501', null, 'editor cannot upload outside lessons/<uuid>/<uuid>.pdf');
select is((select count(*)::int from storage.objects where bucket_id = 'course-files'), 0, 'staff cannot list course files directly');
reset role;

select ok((select changes -> 'changed_fields' ? 'attachment' from public.audit_logs
  where entity_id = '9d000000-0000-4000-8000-000000000001' and action = 'content.updated' order by occurred_at desc limit 1), 'attachment change is audited');

set local role authenticated;
select set_config('request.jwt.claim.sub', '9b000000-0000-4000-8000-000000000010', true);
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('course-files', 'lessons/9d000000-0000-4000-8000-000000000001/9e000000-0000-4000-8000-000000000003.pdf') $$,
  '42501', null, 'non-staff cannot upload');
reset role;

set local role anon;
select is((select attachment_size from public.course_lessons where id = '9d000000-0000-4000-8000-000000000001'), 123456::bigint, 'anon sees the PDF size of a published lesson');
select throws_ok($$ select attachment_path from public.course_lessons $$, '42501', null, 'anon cannot read the storage path');
select throws_ok($$ select attachment_source from public.course_lessons $$, '42501', null, 'anon cannot read the source note');
select is((select count(*)::int from storage.objects where bucket_id = 'course-files'), 0, 'anon cannot list course files');
reset role;

select * from finish();
rollback;
