-- Single-row deletion with the same cleanup permission as retention, plus category access.
create function public.delete_pastoral_row(p_table text, p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  required_permission text := case p_table
    when 'study_interest_leads' then 'pastoral.minat'
    when 'prayer_requests' then 'pastoral.doa'
    when 'visitor_submissions' then 'pastoral.kunjungan'
  end;
begin
  if required_permission is null or private.has_permission('pastoral.bersihkan') is not true
    or private.has_permission(required_permission) is not true then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  case p_table
    when 'study_interest_leads' then delete from public.study_interest_leads where id = p_id;
    when 'prayer_requests' then delete from public.prayer_requests where id = p_id;
    when 'visitor_submissions' then delete from public.visitor_submissions where id = p_id;
  end case;
  if not found then return false; end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, changes)
    values (auth.uid(), 'pastoral.deleted', p_table, p_id, '{"deleted":1}'::jsonb);
  return true;
end;
$$;
revoke all on function public.delete_pastoral_row(text, uuid) from public, anon;
grant execute on function public.delete_pastoral_row(text, uuid) to authenticated;
