drop function public.reclaim_document_processing_attempt(uuid, uuid, bigint, text, boolean);

create function public.reclaim_document_processing_attempt(
  p_attempt_id uuid,
  p_lease_token uuid,
  p_write_generation bigint,
  p_message text,
  p_fail boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    perform public.eh104_assert_processing_lease(
      p_attempt_id,
      p_lease_token,
      p_write_generation,
      true
    );
  exception
    when sqlstate 'P0001' then
      if sqlerrm = 'document_deleting' then
        return false;
      end if;
      raise;
  end;

  perform public.reclaim_document_processing_attempt(
    p_attempt_id,
    left(coalesce(p_message, 'processing_reclaimed'), 120),
    p_fail
  );
  return true;
end;
$$;

revoke all on function public.reclaim_document_processing_attempt(uuid, uuid, bigint, text, boolean)
  from public, anon, authenticated;
grant execute on function public.reclaim_document_processing_attempt(uuid, uuid, bigint, text, boolean)
  to service_role;

notify pgrst, 'reload schema';
