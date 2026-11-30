-- Migration: 20261203000000_p6_004_lesson_pdf.sql
-- Optional PDF attachment per lesson. Owner decision 2026-12-01: the church holds permission for its study
-- materials; every PDF records its source. Offline download (OFFLINE_ENABLED, gate P4-005) is not touched.

-- Private bucket: objects are never public; readers get a short signed URL after a status check on the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-files', 'course-files', false, 20971520, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Staff upload straight from the browser (Vercel rejects request bodies above ~4.5 MB), only under lessons/<uuid>/<uuid>.pdf.
-- There is no select/update/delete policy: verification, signing and removal run server-side with the service role.
create policy course_files_staff_insert
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'course-files'
  and (select private.is_editor_or_admin())
  and name ~ '^lessons/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
);

alter table public.course_lessons
  add column attachment_path text,
  add column attachment_source text,
  add column attachment_size bigint,
  add constraint course_lessons_attachment_check check (
    (attachment_path is null and attachment_source is null and attachment_size is null)
    or (
      attachment_path is not null and attachment_source is not null and attachment_size is not null
      and attachment_path ~ '^lessons/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
      and attachment_path like 'lessons/' || id::text || '/%'
      and char_length(attachment_source) between 1 and 300
      and attachment_source = btrim(attachment_source)
      and attachment_size between 1 and 20971520
    )
  );

-- A published lesson needs readable text (same Unicode whitespace set as p3_001_course_whitespace) or a PDF.
alter table public.course_lessons drop constraint course_lessons_published_body_check;
alter table public.course_lessons add constraint course_lessons_published_body_check check (
  status <> 'published'
  or attachment_path is not null
  or char_length(btrim(body, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')) > 0
);

-- anon reads columns explicitly; only the size is public (path and source stay staff-only).
grant select (attachment_size) on public.course_lessons to anon;

-- Same audit as before, plus "attachment" in changed_fields when the PDF changes.
create or replace function private.record_course_content_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_changes jsonb;
  v_action text;
  v_changed_fields text[];
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_action := 'content.deleted';
  else
    v_row := to_jsonb(new);
    if tg_op = 'INSERT' then
      v_action := 'content.created';
    elsif old.status is distinct from new.status then
      v_action := 'content.status_changed';
    else
      v_action := 'content.updated';
    end if;
  end if;

  v_changes := jsonb_build_object('title', v_row->>'title', 'slug', v_row->>'slug', 'status', v_row->>'status');
  if tg_table_name = 'course_lessons' then
    v_changes := v_changes || jsonb_build_object('course_id', v_row->'course_id', 'position', v_row->'position');
  end if;
  if tg_op = 'UPDATE' then
    -- Stable allowlist excludes automatic metadata and immutable identifiers.
    v_changed_fields := array_remove(array[
      case when old.title is distinct from new.title then 'title' end,
      case when old.slug is distinct from new.slug then 'slug' end,
      case when old.summary is distinct from new.summary then 'summary' end,
      case when old.status is distinct from new.status then 'status' end
    ], null);
    if tg_table_name = 'course_lessons' then
      v_changed_fields := v_changed_fields || array_remove(array[
        case when old.body is distinct from new.body then 'body' end,
        case when old.position is distinct from new.position then 'position' end,
        case when to_jsonb(old)->>'attachment_path' is distinct from to_jsonb(new)->>'attachment_path'
          or to_jsonb(old)->>'attachment_source' is distinct from to_jsonb(new)->>'attachment_source' then 'attachment' end
      ], null);
    end if;
    v_changes := v_changes || jsonb_build_object('old_status', old.status, 'new_status', new.status,
      'changed_fields', v_changed_fields);
    if tg_table_name = 'course_lessons' then
      v_changes := v_changes || jsonb_build_object('old_position', old.position, 'new_position', new.position);
    end if;
  elsif tg_op = 'DELETE' then
    v_changes := v_changes || jsonb_build_object('reason',
      'Penghapusan permanen ' || case when tg_table_name = 'courses' then 'course' else 'lesson' end || ' oleh Admin');
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (auth.uid(), v_action, tg_table_name, (v_row->>'id')::uuid, v_changes);
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
