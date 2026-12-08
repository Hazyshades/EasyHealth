create or replace function public.touch_report_share_last_accessed(
  p_share_id uuid,
  p_observed_at timestamptz
)
returns table (
  share_id uuid,
  last_accessed_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last_accessed_at timestamptz;
begin
  update public.report_share_links as links
  set last_accessed_at = greatest(
    coalesce(links.last_accessed_at, '-infinity'::timestamptz),
    coalesce(p_observed_at, clock_timestamp())
  )
  where links.id = p_share_id
    and links.revoked_at is null
    and links.expires_at > clock_timestamp()
  returning links.last_accessed_at into v_last_accessed_at;
  if not found then
    raise exception using message = 'share_not_found';
  end if;
  return query select p_share_id, v_last_accessed_at;
end;
$$;

revoke all on function public.touch_report_share_last_accessed(uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.touch_report_share_last_accessed(uuid, timestamptz)
  to service_role;

notify pgrst, 'reload schema';
