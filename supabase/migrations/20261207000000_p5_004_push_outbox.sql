-- supabase/migrations/20261207000000_p5_004_push_outbox.sql
-- P5-004: Web Push delivery. Publishing content records one outbox row; the server sender turns it into
-- per-device deliveries and sends them. Nothing here stores a person: a delivery names only the device
-- endpoint that P5-003 already keeps. The sender runs with the service key and only through the
-- SECURITY DEFINER functions below, so no role can read another device's push keys.

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('pengumuman', 'ibadah', 'pelajari-alkitab', 'sekolah-sabat')),
  title text not null check (char_length(title) between 1 and 200),
  url text not null check (url ~ '^/[A-Za-z0-9/_-]*$' and char_length(url) <= 200),
  source_table text not null,
  source_id uuid not null,
  created_at timestamptz not null default now(),
  fanned_out_at timestamptz,
  -- A re-publish of the same item never notifies twice.
  unique (source_table, source_id)
);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  outbox_id uuid not null references public.notification_outbox(id) on delete cascade,
  -- Stopping notifications deletes the subscription and, with it, its pending deliveries.
  endpoint text not null references public.notification_subscriptions(endpoint) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped_cap')),
  attempts integer not null default 0 check (attempts between 0 and 4),
  next_attempt_at timestamptz not null default now(),
  last_status integer,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notification_deliveries_due_idx on public.notification_deliveries (next_attempt_at) where status = 'pending';
create index notification_deliveries_cap_idx on public.notification_deliveries (endpoint, created_at desc);

-- Records the outbox row when an item becomes published for the first time.
create function private.enqueue_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_title text;
  v_url text;
begin
  if new.status <> 'published' or (tg_op = 'UPDATE' and old.status = 'published') then
    return new;
  end if;

  if tg_table_name = 'announcements' then
    v_category := 'pengumuman'; v_title := new.title; v_url := '/kegiatan';
  elsif tg_table_name = 'worship_services' then
    v_category := 'ibadah'; v_url := '/kegiatan';
    v_title := 'Jadwal ibadah baru: ' || case new.service_type
      when 'sabat' then 'Ibadah Sabat'
      when 'pemuda_advent' then 'Pemuda Advent'
      when 'rabu_malam' then 'Ibadah Rabu Malam'
      when 'dorkas_rumah_tangga' then 'Dorkas dan Rumah Tangga'
      when 'adventist_pria' then 'Adventist Pria'
      when 'bwa' then 'Bakti Wanita Advent'
      else 'Kelompok Kecil' end || ' (' || to_char(new.service_date, 'DD-MM-YYYY') || ')';
  elsif tg_table_name = 'courses' then
    v_category := 'pelajari-alkitab'; v_title := 'Pelajaran baru: ' || new.title; v_url := '/pelajari-alkitab/' || new.slug;
  else
    return new;
  end if;

  insert into public.notification_outbox (category, title, url, source_table, source_id)
  values (v_category, left(v_title, 200), v_url, tg_table_name, new.id)
  on conflict (source_table, source_id) do nothing;
  return new;
end;
$$;
revoke all on function private.enqueue_notification() from public, anon, authenticated, service_role;

create trigger announcements_enqueue_notification after insert or update of status on public.announcements
for each row execute function private.enqueue_notification();
create trigger worship_services_enqueue_notification after insert or update of status on public.worship_services
for each row execute function private.enqueue_notification();
create trigger courses_enqueue_notification after insert or update of status on public.courses
for each row execute function private.enqueue_notification();

-- Turns new outbox rows into deliveries for every device subscribed to the category. A device that was
-- already sent, or is already waiting on, the same category within 6 hours is skipped (frequency cap).
create function public.notification_fan_out()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_outbox record;
  v_count integer := 0;
  v_added integer;
begin
  -- Delivery records are kept 90 days (cascades to their deliveries).
  delete from public.notification_outbox where created_at < now() - interval '90 days';
  for v_outbox in
    select id, category from public.notification_outbox where fanned_out_at is null order by created_at for update skip locked
  loop
    insert into public.notification_deliveries (outbox_id, endpoint, status)
    select v_outbox.id, s.endpoint,
      case when exists (
        select 1
          from public.notification_deliveries d
          join public.notification_outbox o on o.id = d.outbox_id
         where d.endpoint = s.endpoint
           and o.category = v_outbox.category
           and d.status in ('sent', 'pending')
           and d.created_at > now() - interval '6 hours'
      ) then 'skipped_cap' else 'pending' end
    from public.notification_subscriptions s
    where v_outbox.category = any (s.categories);
    get diagnostics v_added = row_count;
    v_count := v_count + v_added;
    update public.notification_outbox set fanned_out_at = now() where id = v_outbox.id;
  end loop;
  return v_count;
end;
$$;

-- Hands out due deliveries and pushes their next attempt 5 minutes ahead, so two overlapping runs never
-- send the same one twice.
create function public.notification_due_deliveries(p_limit integer default 100)
returns table (id uuid, endpoint text, p256dh text, auth text, title text, url text)
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    update public.notification_deliveries d
       set next_attempt_at = now() + interval '5 minutes'
     where d.id in (
       select x.id from public.notification_deliveries x
        where x.status = 'pending' and x.next_attempt_at <= now()
        order by x.next_attempt_at
        limit greatest(1, least(coalesce(p_limit, 100), 500))
        for update skip locked
     )
    returning d.id, d.endpoint, d.outbox_id
  )
  select c.id, s.endpoint, s.p256dh, s.auth, o.title, o.url
    from claimed c
    join public.notification_subscriptions s on s.endpoint = c.endpoint
    join public.notification_outbox o on o.id = c.outbox_id;
$$;

-- p_result: sent | retry (temporary failure) | failed (permanent) | gone (the push service says the device is gone).
create function public.notification_mark_delivery(p_id uuid, p_result text, p_code integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_endpoint text;
begin
  if p_result not in ('sent', 'retry', 'failed', 'gone') then
    raise exception 'notification_result_invalid';
  end if;
  select endpoint into v_endpoint from public.notification_deliveries where id = p_id;
  if not found then
    return;
  end if;
  if p_result = 'gone' then
    perform public.stop_notification_subscription(v_endpoint); -- logs the stop and cascades the deliveries
    return;
  end if;
  update public.notification_deliveries
     set attempts = attempts + 1,
         last_status = p_code,
         status = case
           when p_result = 'sent' then 'sent'
           when p_result = 'failed' or attempts + 1 >= 4 then 'failed'
           else 'pending' end,
         sent_at = case when p_result = 'sent' then now() else sent_at end,
         -- First retry after 1 minute, then 5, then 30.
         next_attempt_at = case when p_result = 'retry' then now() + (array[1, 5, 30])[least(attempts + 1, 3)] * interval '1 minute' else next_attempt_at end
   where id = p_id;
end;
$$;

-- Counts for the Portal Staff panel; no endpoint, key or title leaves this function.
create function public.notification_stats()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'subscribers', (select count(*) from public.notification_subscriptions),
    'waiting_outbox', (select count(*) from public.notification_outbox where fanned_out_at is null),
    'pending', (select count(*) from public.notification_deliveries where status = 'pending'),
    'sent_24h', (select count(*) from public.notification_deliveries where status = 'sent' and sent_at > now() - interval '24 hours'),
    'failed_24h', (select count(*) from public.notification_deliveries where status = 'failed' and created_at > now() - interval '24 hours'),
    'skipped_24h', (select count(*) from public.notification_deliveries where status = 'skipped_cap' and created_at > now() - interval '24 hours')
  );
$$;

revoke all on table public.notification_outbox from public, anon, authenticated, service_role;
revoke all on table public.notification_deliveries from public, anon, authenticated, service_role;
alter table public.notification_outbox enable row level security;
alter table public.notification_deliveries enable row level security;

revoke all on function public.notification_fan_out() from public, anon, authenticated;
revoke all on function public.notification_due_deliveries(integer) from public, anon, authenticated;
revoke all on function public.notification_mark_delivery(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.notification_stats() from public, anon, authenticated;
grant execute on function public.notification_fan_out() to service_role;
grant execute on function public.notification_due_deliveries(integer) to service_role;
grant execute on function public.notification_mark_delivery(uuid, text, integer) to service_role;
grant execute on function public.notification_stats() to service_role;
