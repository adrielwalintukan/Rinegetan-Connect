-- P7-002: Superadmin manages roles and the permission matrix; staff managers assign roles.
-- Every change goes through a security definer function that checks the right and writes one audit row.

-- 1. Guards ---------------------------------------------------------------------------------------------------

-- Raises last_superadmin when p_target is the only active Superadmin left.
create function private.assert_superadmin_remains(p_target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.staff_roles as staff_role
    join public.profiles as profile on profile.id = staff_role.user_id and profile.is_active
    where staff_role.role = 'admin' and staff_role.user_id <> p_target
  ) then
    raise exception using errcode = 'P0001', message = 'last_superadmin';
  end if;
end;
$$;
revoke all on function private.assert_superadmin_remains(uuid) from public, anon, authenticated;

-- 2. Roles ----------------------------------------------------------------------------------------------------

create function public.create_role(p_name text, p_description text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := pg_catalog.btrim(p_name);
  v_description text := nullif(pg_catalog.btrim(p_description), '');
  v_code text;
begin
  if not private.has_permission('hak_akses.kelola') then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
  if v_name is null or pg_catalog.char_length(v_name) not between 1 and 60
    or pg_catalog.char_length(coalesce(v_description, '')) > 300 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  v_code := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.lower(v_name), '[^a-z0-9]+', '_', 'g'), '_');
  if v_code !~ '^[a-z]' then
    v_code := 'peran_' || v_code;
  end if;
  v_code := pg_catalog.rtrim(pg_catalog.left(v_code, 40), '_');
  if v_code !~ '^[a-z][a-z0-9_]{1,39}$' then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320310::bigint);
  if exists (select 1 from public.roles where code = v_code or pg_catalog.lower(name) = pg_catalog.lower(v_name)) then
    raise exception using errcode = 'P0001', message = 'role_exists';
  end if;

  insert into public.roles (code, name, description, position)
  values (v_code, v_name, v_description, (select coalesce(max(position), 0) + 1 from public.roles));

  insert into public.audit_logs (actor_id, action, entity_type, changes)
  values (auth.uid(), 'role.created', 'role', jsonb_build_object('code', v_code, 'after', jsonb_build_object('name', v_name, 'description', v_description)));
  return v_code;
end;
$$;

create function public.update_role(p_code text, p_name text, p_description text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := pg_catalog.btrim(p_name);
  v_description text := nullif(pg_catalog.btrim(p_description), '');
  v_before public.roles;
begin
  if not private.has_permission('hak_akses.kelola') then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
  if p_code = 'admin' then
    raise exception using errcode = 'P0001', message = 'role_locked';
  end if;
  if v_name is null or pg_catalog.char_length(v_name) not between 1 and 60
    or pg_catalog.char_length(coalesce(v_description, '')) > 300 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320310::bigint);
  select * into v_before from public.roles where code = p_code;
  if not found then
    raise exception using errcode = 'P0001', message = 'role_unknown';
  end if;
  if exists (select 1 from public.roles where code <> p_code and pg_catalog.lower(name) = pg_catalog.lower(v_name)) then
    raise exception using errcode = 'P0001', message = 'role_exists';
  end if;

  update public.roles set name = v_name, description = v_description where code = p_code;

  insert into public.audit_logs (actor_id, action, entity_type, changes)
  values (auth.uid(), 'role.updated', 'role', jsonb_build_object('code', p_code,
    'before', jsonb_build_object('name', v_before.name, 'description', v_before.description),
    'after', jsonb_build_object('name', v_name, 'description', v_description)));
end;
$$;

create function public.delete_role(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before public.roles;
  v_permissions text[];
begin
  if not private.has_permission('hak_akses.kelola') then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320310::bigint);
  select * into v_before from public.roles where code = p_code;
  if not found then
    raise exception using errcode = 'P0001', message = 'role_unknown';
  end if;
  if v_before.is_system then
    raise exception using errcode = 'P0001', message = 'role_system';
  end if;
  if exists (select 1 from public.staff_roles where role = p_code) then
    raise exception using errcode = 'P0001', message = 'role_in_use';
  end if;

  select coalesce(array_agg(permission_code order by permission_code), '{}') into v_permissions
  from public.role_permissions where role_code = p_code;
  delete from public.roles where code = p_code;

  insert into public.audit_logs (actor_id, action, entity_type, changes)
  values (auth.uid(), 'role.deleted', 'role', jsonb_build_object('code', p_code,
    'before', jsonb_build_object('name', v_before.name, 'description', v_before.description, 'permissions', v_permissions)));
end;
$$;

-- Saves the full set of rights for one role. Every role gets dasbor.lihat (it opens the portal), and any
-- right in a module that has a .lihat right brings that .lihat along: kelola or hapus without lihat means nothing.
create function public.save_role_permissions(p_code text, p_permissions text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requested text[] := coalesce(p_permissions, '{}');
  v_before text[];
  v_after text[];
begin
  if not private.has_permission('hak_akses.kelola') then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
  if p_code = 'admin' then
    raise exception using errcode = 'P0001', message = 'role_locked';
  end if;
  if exists (select 1 from pg_catalog.unnest(v_requested) as r(code) where not exists (select 1 from public.permissions p where p.code = r.code)) then
    raise exception using errcode = 'P0001', message = 'permission_unknown';
  end if;
  -- The matrix itself stays with Superadmin; a role holding it could grant itself anything.
  if 'hak_akses.kelola' = any(v_requested) then
    raise exception using errcode = 'P0001', message = 'permission_locked';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320310::bigint);
  if not exists (select 1 from public.roles where code = p_code) then
    raise exception using errcode = 'P0001', message = 'role_unknown';
  end if;

  select coalesce(array_agg(permission_code order by permission_code), '{}') into v_before
  from public.role_permissions where role_code = p_code;

  select array_agg(distinct code order by code) into v_after from (
    select r.code from pg_catalog.unnest(v_requested) as r(code)
    union select 'dasbor.lihat'
    union select p.code from pg_catalog.unnest(v_requested) as r(code)
      join public.permissions as p on p.code = pg_catalog.split_part(r.code, '.', 1) || '.lihat'
  ) as wanted;

  delete from public.role_permissions where role_code = p_code;
  insert into public.role_permissions (role_code, permission_code) select p_code, pg_catalog.unnest(v_after);

  insert into public.audit_logs (actor_id, action, entity_type, changes)
  values (auth.uid(), 'role.permissions_saved', 'role', jsonb_build_object('code', p_code, 'before', to_jsonb(v_before), 'after', to_jsonb(v_after)));
end;
$$;

-- 3. Staff roles ----------------------------------------------------------------------------------------------

create function public.assign_staff_role(p_user_id uuid, p_role_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before text;
begin
  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
  if p_user_id = auth.uid() then
    raise exception using errcode = 'P0001', message = 'cannot_change_self';
  end if;

  -- Same lock as the staff lifecycle functions, so a demotion and a deactivation cannot race past the guard.
  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);
  select role into v_before from public.staff_roles where user_id = p_user_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'target_not_found';
  end if;
  if not exists (select 1 from public.roles where code = p_role_code) then
    raise exception using errcode = 'P0001', message = 'role_unknown';
  end if;
  if (v_before = 'admin' or p_role_code = 'admin') and not private.is_admin() then
    raise exception using errcode = 'P0001', message = 'superadmin_only';
  end if;
  if v_before = p_role_code then
    return;
  end if;
  if v_before = 'admin' then
    perform private.assert_superadmin_remains(p_user_id);
  end if;

  update public.staff_roles set role = p_role_code where user_id = p_user_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (auth.uid(), 'staff.role_changed', 'staff_role', p_user_id, jsonb_build_object('before', v_before, 'after', p_role_code));
end;
$$;

-- The invite now picks a role; the old two-argument call keeps meaning "editor".
drop function public.provision_invited_editor(uuid, text);
create function public.provision_invited_editor(p_target_user_id uuid, p_display_name text, p_role_code text default 'editor')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_display_name text := pg_catalog.btrim(p_display_name);
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;
  if p_target_user_id is null
    or v_display_name is null
    or pg_catalog.char_length(v_display_name) < 1
    or pg_catalog.char_length(v_display_name) > 120 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;
  if not exists (select 1 from public.roles where code = p_role_code) then
    raise exception using errcode = 'P0001', message = 'role_unknown';
  end if;
  if p_role_code = 'admin' and not private.is_admin() then
    raise exception using errcode = 'P0001', message = 'superadmin_only';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320302::bigint);

  if not exists (select 1 from auth.users where id = p_target_user_id) then
    raise exception using errcode = 'P0001', message = 'target_not_found';
  end if;
  if exists (select 1 from public.profiles where id = p_target_user_id)
    or exists (select 1 from public.staff_roles where user_id = p_target_user_id) then
    raise exception using errcode = 'P0001', message = 'target_already_staff';
  end if;

  insert into public.profiles (id, display_name, is_active)
  values (p_target_user_id, v_display_name, true);
  insert into public.staff_roles (user_id, role)
  values (p_target_user_id, p_role_code);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (v_actor_id, 'staff.invited', 'staff_role', p_target_user_id, jsonb_build_object('role', p_role_code, 'is_active', true));

  return p_target_user_id;
end;
$$;

-- 4. Lifecycle: any role may be targeted; a Superadmin target needs a Superadmin caller and another active Superadmin.

create or replace function public.deactivate_staff(p_target_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_reason text := pg_catalog.btrim(p_reason);
  v_target_role text;
  v_target_active boolean;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;
  if p_target_user_id is null
    or v_reason is null
    or pg_catalog.char_length(v_reason) < 1
    or pg_catalog.char_length(v_reason) > 240 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;
  if p_target_user_id = v_actor_id then
    raise exception using errcode = 'P0001', message = 'cannot_deactivate_self';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);

  select staff_roles.role, profiles.is_active
  into v_target_role, v_target_active
  from public.staff_roles
  join public.profiles on profiles.id = staff_roles.user_id
  where staff_roles.user_id = p_target_user_id;

  if not found or not v_target_active then
    raise exception using errcode = 'P0001', message = 'target_not_editor';
  end if;
  if v_target_role = 'admin' then
    if not private.is_admin() then
      raise exception using errcode = 'P0001', message = 'superadmin_only';
    end if;
    perform private.assert_superadmin_remains(p_target_user_id);
  end if;

  update public.profiles set is_active = false where id = p_target_user_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (v_actor_id, 'staff.deactivated', 'staff_profile', p_target_user_id, jsonb_build_object('is_active', false, 'reason', v_reason));
end;
$$;

create or replace function public.delete_staff(p_target_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_reason text := pg_catalog.btrim(p_reason);
  v_target_role text;
  v_display_name text;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;
  if p_target_user_id is null
    or v_reason is null
    or pg_catalog.char_length(v_reason) < 5
    or pg_catalog.char_length(v_reason) > 240 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;
  if p_target_user_id = v_actor_id then
    raise exception using errcode = 'P0001', message = 'cannot_delete_self';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);

  select staff_roles.role, profiles.display_name
  into v_target_role, v_display_name
  from public.staff_roles
  join public.profiles on profiles.id = staff_roles.user_id
  where staff_roles.user_id = p_target_user_id;

  if not found then
    raise exception using errcode = 'P0001', message = 'target_not_editor';
  end if;
  if v_target_role = 'admin' then
    if not private.is_admin() then
      raise exception using errcode = 'P0001', message = 'superadmin_only';
    end if;
    perform private.assert_superadmin_remains(p_target_user_id);
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (v_actor_id, 'staff.deleted', 'staff_profile', p_target_user_id, jsonb_build_object('display_name', v_display_name, 'reason', v_reason));

  delete from auth.users where id = p_target_user_id;
end;
$$;

create or replace function public.reactivate_staff(p_target_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_reason text := pg_catalog.btrim(p_reason);
  v_target_role text;
  v_target_active boolean;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  if not private.has_permission('staf.kelola') then
    raise exception using errcode = 'P0001', message = 'not_admin';
  end if;
  if p_target_user_id is null
    or v_reason is null
    or pg_catalog.char_length(v_reason) < 1
    or pg_catalog.char_length(v_reason) > 240 then
    raise exception using errcode = 'P0001', message = 'validation_error';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20320303::bigint);

  select staff_roles.role, profiles.is_active
  into v_target_role, v_target_active
  from public.staff_roles
  join public.profiles on profiles.id = staff_roles.user_id
  where staff_roles.user_id = p_target_user_id;

  if not found or v_target_active then
    raise exception using errcode = 'P0001', message = 'target_not_inactive_editor';
  end if;
  if v_target_role = 'admin' and not private.is_admin() then
    raise exception using errcode = 'P0001', message = 'superadmin_only';
  end if;

  update public.profiles set is_active = true where id = p_target_user_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
  values (v_actor_id, 'staff.reactivated', 'staff_profile', p_target_user_id, jsonb_build_object('is_active', true, 'reason', v_reason));
end;
$$;

-- 5. Grants ---------------------------------------------------------------------------------------------------

revoke all on function public.create_role(text, text) from public, anon;
revoke all on function public.update_role(text, text, text) from public, anon;
revoke all on function public.delete_role(text) from public, anon;
revoke all on function public.save_role_permissions(text, text[]) from public, anon;
revoke all on function public.assign_staff_role(uuid, text) from public, anon;
revoke all on function public.provision_invited_editor(uuid, text, text) from public, anon;
grant execute on function public.create_role(text, text) to authenticated;
grant execute on function public.update_role(text, text, text) to authenticated;
grant execute on function public.delete_role(text) to authenticated;
grant execute on function public.save_role_permissions(text, text[]) to authenticated;
grant execute on function public.assign_staff_role(uuid, text) to authenticated;
grant execute on function public.provision_invited_editor(uuid, text, text) to authenticated;
