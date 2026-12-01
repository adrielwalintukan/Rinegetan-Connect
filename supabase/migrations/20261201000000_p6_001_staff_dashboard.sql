-- Migration: 20261201000000_p6_001_staff_dashboard.sql
-- Staff dashboard aggregates: notification subscriptions per category and a cookie-less page-view counter.

-- Counts only; endpoints and keys never leave the table.
create function public.notification_category_counts()
returns table (category text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_editor_or_admin() then
    raise insufficient_privilege using message = 'staff_only';
  end if;
  return query
    select c.category, count(*)::bigint
      from public.notification_subscriptions s
      cross join lateral unnest(s.categories) as c(category)
     group by c.category
     order by c.category;
end;
$$;

revoke all on function public.notification_category_counts() from public, anon, service_role;
grant execute on function public.notification_category_counts() to authenticated;

-- One row per WITA day and public path. No IP, cookie, or user agent is stored.
create table public.page_view_daily (
  day date not null,
  path text not null check (char_length(path) between 1 and 200 and path ~ '^/' and path !~ '[?#]'),
  views bigint not null default 0 check (views >= 0),
  primary key (day, path)
);

revoke all on table public.page_view_daily from public, anon, authenticated, service_role;
alter table public.page_view_daily enable row level security;

create function public.record_page_view(p_path text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.page_view_daily (day, path, views)
  values ((now() at time zone 'Asia/Makassar')::date, p_path, 1)
  on conflict (day, path) do update set views = public.page_view_daily.views + 1;
$$;

revoke all on function public.record_page_view(text) from public, anon, authenticated;
grant execute on function public.record_page_view(text) to service_role;

create function public.page_view_summary(p_days integer)
returns table (day date, path text, views bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 90);
begin
  if not private.is_editor_or_admin() then
    raise insufficient_privilege using message = 'staff_only';
  end if;
  return query
    select p.day, p.path, p.views
      from public.page_view_daily p
     where p.day > (now() at time zone 'Asia/Makassar')::date - v_days
     order by p.day, p.path;
end;
$$;

revoke all on function public.page_view_summary(integer) from public, anon, service_role;
grant execute on function public.page_view_summary(integer) to authenticated;
