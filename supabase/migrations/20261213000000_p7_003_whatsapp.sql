-- Migration: 20261213000000_p7_003_whatsapp.sql
-- WhatsApp (WAHA) integration: group settings, staff recipients, send log, and a flyer image for announcements.
-- Admin only, except that staff who may view announcements or worship services read the log of group posts.

create table public.whatsapp_settings (
  id smallint primary key default 1 check (id = 1),
  group_chat_id text check (group_chat_id ~ '@g\.us$'),
  group_name text,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.whatsapp_recipients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  phone text not null unique check (phone ~ '^62[0-9]{8,13}@c\.us$'),
  notify_prayer boolean not null default false,
  notify_visit boolean not null default false,
  notify_study_interest boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('staff_notification', 'group_post', 'test')),
  source_table text
    check (source_table in ('prayer_requests', 'visitor_submissions', 'study_interest_leads', 'announcements', 'worship_services')),
  source_id uuid,
  recipient_id uuid references public.whatsapp_recipients(id) on delete set null,
  chat_id text,
  status text not null check (status in ('sent', 'failed')),
  error text check (char_length(error) <= 200),
  sent_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index whatsapp_messages_source_idx
  on public.whatsapp_messages (kind, source_table, source_id, created_at desc);

alter table public.announcements
  add column cover_asset_id uuid references public.media_assets(id) on delete set null;

insert into public.whatsapp_settings (id) values (1);

create trigger whatsapp_settings_set_updated_at
before update on public.whatsapp_settings
for each row execute function private.set_updated_at();

create trigger whatsapp_recipients_set_updated_at
before update on public.whatsapp_recipients
for each row execute function private.set_updated_at();

-- Same audit shape as record_church_audit(); the phone is masked to its last 4 digits.
-- The settings row id is 1 (not a uuid), so settings are audited without an entity_id.
create function private.record_whatsapp_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then pg_catalog.to_jsonb(old) else pg_catalog.to_jsonb(new) end;
  v_action text := case tg_op when 'INSERT' then 'content.created' when 'UPDATE' then 'content.updated' else 'content.deleted' end;
  v_changes jsonb;
begin
  if tg_table_name = 'whatsapp_recipients' then
    v_changes := pg_catalog.jsonb_build_object(
      'title', v_row ->> 'name',
      'phone', '***' || pg_catalog.right(pg_catalog.regexp_replace(v_row ->> 'phone', '@c\.us$', ''), 4),
      'active', v_row -> 'active');
  else
    v_changes := pg_catalog.jsonb_build_object('title', 'Pengaturan grup WhatsApp', 'group_name', v_row ->> 'group_name');
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (auth.uid(), v_action, tg_table_name,
    case when tg_table_name = 'whatsapp_recipients' then (v_row ->> 'id')::uuid end, v_changes);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.record_whatsapp_audit() from public, anon, authenticated;

create trigger whatsapp_recipients_audit_mutation
after insert or update or delete on public.whatsapp_recipients
for each row execute function private.record_whatsapp_audit();

create trigger whatsapp_settings_audit_mutation
after insert or update or delete on public.whatsapp_settings
for each row execute function private.record_whatsapp_audit();

alter table public.whatsapp_settings enable row level security;
alter table public.whatsapp_recipients enable row level security;
alter table public.whatsapp_messages enable row level security;

grant select, insert, update, delete on table
  public.whatsapp_settings, public.whatsapp_recipients, public.whatsapp_messages to authenticated;

create policy whatsapp_settings_admin on public.whatsapp_settings
for all to authenticated
using ((select private.has_permission('hak_akses.kelola'))) with check ((select private.has_permission('hak_akses.kelola')));

create policy whatsapp_recipients_admin on public.whatsapp_recipients
for all to authenticated
using ((select private.has_permission('hak_akses.kelola'))) with check ((select private.has_permission('hak_akses.kelola')));

create policy whatsapp_messages_select on public.whatsapp_messages
for select to authenticated
using ((select private.has_permission('hak_akses.kelola')) or (kind = 'group_post' and ((select private.has_permission('konten.lihat')) or (select private.has_permission('ibadah.lihat')))));
create policy whatsapp_messages_insert_admin on public.whatsapp_messages
for insert to authenticated with check ((select private.has_permission('hak_akses.kelola')));
create policy whatsapp_messages_update_admin on public.whatsapp_messages
for update to authenticated
using ((select private.has_permission('hak_akses.kelola'))) with check ((select private.has_permission('hak_akses.kelola')));
create policy whatsapp_messages_delete_admin on public.whatsapp_messages
for delete to authenticated using ((select private.has_permission('hak_akses.kelola')));
