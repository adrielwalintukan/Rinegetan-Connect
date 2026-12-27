-- Read the current login address only for profiles visible to staff managers.
create function public.staff_directory()
returns table (
  id uuid, display_name text, email text, is_active boolean, created_at timestamptz,
  role text, role_name text
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, u.email::text, p.is_active, p.created_at, sr.role, r.name
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.staff_roles sr on sr.user_id = p.id
  left join public.roles r on r.code = sr.role
  where (select private.has_permission('staf.kelola'))
  order by p.created_at, p.id;
$$;

revoke all on function public.staff_directory() from public, anon;
grant execute on function public.staff_directory() to authenticated;
