-- The audit reason is transaction-local, so it must be set in the same transaction as the DELETE.
-- Separate PostgREST requests (set_audit_reason, then delete) always lost it.
create or replace function public.delete_content_with_reason(p_entity text, p_id uuid, p_reason text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row jsonb;
begin
  if p_entity not in ('announcements', 'events', 'departments', 'schedules', 'media_assets') then
    raise exception 'unsupported entity' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('app.audit_reason', p_reason, true);
  -- SECURITY INVOKER: the caller's RLS delete policy (Admin only) still decides.
  execute pg_catalog.format('delete from public.%I as t where t.id = $1 returning pg_catalog.to_jsonb(t.*)', p_entity)
    into v_row
    using p_id;
  return v_row;
end;
$$;

revoke all on function public.delete_content_with_reason(text, uuid, text) from public, anon;
grant execute on function public.delete_content_with_reason(text, uuid, text) to authenticated;

-- Replaced by delete_content_with_reason; it was also executable by anon.
drop function if exists public.set_audit_reason(text);
