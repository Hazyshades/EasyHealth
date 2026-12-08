begin;
select no_plan();


select ok(
  not has_table_privilege('service_role', 'public.report_share_links', 'INSERT')
  and not has_table_privilege('service_role', 'public.report_share_links', 'UPDATE')
  and not has_table_privilege('service_role', 'public.report_share_links', 'DELETE'),
  'service role cannot bypass the share transition'
);
select ok(
  not has_table_privilege('service_role', 'public.report_share_documents', 'INSERT')
  and not has_table_privilege('service_role', 'public.report_share_documents', 'UPDATE')
  and not has_table_privilege('service_role', 'public.report_share_documents', 'DELETE'),
  'service role cannot bypass explicit document scope transition'
);
select ok(
  has_function_privilege('service_role', 'public.create_report_share(uuid,uuid,text,text,text,text,timestamptz,text,text[],uuid[])', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.create_report_share(uuid,uuid,text,text,text,text,timestamptz,text,text[],uuid[])', 'EXECUTE'),
  'only the service role can call atomic creation'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.report_share_documents'::regclass
      and confrelid = 'public.report_share_links'::regclass
      and confdeltype = 'c'
  ),
  'share document scope cascades with its share'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.report_share_access_events'::regclass
      and confrelid = 'public.report_share_links'::regclass
      and confdeltype = 'c'
  ),
  'access events cascade with their share'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.share_pin_proofs'::regclass
      and confrelid = 'public.report_share_links'::regclass
      and confdeltype = 'c'
  ),
  'PIN proofs cascade with their share'
);
select ok(public.eh151_unique_text_array(array['pdf', 'json']), 'format allow-list accepts unique values');
select ok(not public.eh151_unique_text_array(array['pdf', 'pdf']), 'format allow-list rejects duplicate values');

insert into public.profiles (id, email)
values
  ('00000000-0000-0000-0000-000000151001', 'eh151-owner@example.test'),
  ('00000000-0000-0000-0000-000000151002', 'eh151-other@example.test');

insert into public.documents (
  id,
  profile_id,
  storage_path,
  original_storage_path,
  original_filename,
  status,
  processing_status,
  lifecycle_state,
  upload_state
)
values
  (
    '00000000-0000-0000-0000-000000151003',
    '00000000-0000-0000-0000-000000151001',
    'eh151/owner/document.pdf',
    'eh151/owner/document.pdf',
    'document.pdf',
    'completed',
    'ready',
    'active',
    'complete'
  ),
  (
    '00000000-0000-0000-0000-000000151004',
    '00000000-0000-0000-0000-000000151002',
    'eh151/other/document.pdf',
    'eh151/other/document.pdf',
    'other.pdf',
    'completed',
    'ready',
    'active',
    'complete'
  );

insert into public.reports (
  id,
  profile_id,
  title,
  report_type,
  detail_level,
  document_ids,
  actual_source_document_ids,
  source_scope_known,
  validation_status,
  validation_version,
  validation_issue_codes,
  content,
  summary_preview
)
values (
  '00000000-0000-0000-0000-000000151005',
  '00000000-0000-0000-0000-000000151001',
  'EH-151 synthetic report',
  'general_practice',
  'standard',
  array['00000000-0000-0000-0000-000000151003']::uuid[],
  array['00000000-0000-0000-0000-000000151003']::uuid[],
  true,
  'valid',
  'eh150.v1',
  '{}'::text[],
  '{}'::jsonb,
  'synthetic'
);

select is(
  (select count(*)::int
   from public.create_report_share(
     '00000000-0000-0000-0000-000000151001'::uuid,
     '00000000-0000-0000-0000-000000151005'::uuid,
     repeat('a', 64),
     '2026-1',
     null,
     null,
     clock_timestamp() + interval '1 day',
     'report',
     array['pdf', 'json'],
     array['00000000-0000-0000-0000-000000151003']::uuid[]
   )),
  1,
  'valid owner share creation commits one row'
);
select is(
  (select count(*)::int
   from public.report_share_documents
   where share_id = (select id from public.report_share_links where token_digest = repeat('a', 64))),
  1,
  'valid owner share persists explicit document scope'
);
select is(
  (select count(*)::int
   from public.read_report_share_by_digest(repeat('a', 64))),
  1,
  'digest lookup returns the scoped share'
);
select is(
  (select report_title
   from public.list_report_shares_for_owner(
     '00000000-0000-0000-0000-000000151001'::uuid,
     null
   )
   where share_id = (
     select id from public.report_share_links where token_digest = repeat('a', 64)
   )),
  'EH-151 synthetic report',
  'owner share seam returns the safe report title'
);

select throws_ok(
  $$
    select * from public.create_report_share(
      '00000000-0000-0000-0000-000000151001'::uuid,
      '00000000-0000-0000-0000-000000151005'::uuid,
      repeat('b', 64),
      '2026-1',
      null,
      null,
      clock_timestamp() + interval '1 day',
      'documents',
      '{}'::text[],
      array['00000000-0000-0000-0000-000000151004']::uuid[]
    )
  $$,
  'share_document_scope_invalid',
  'out-of-scope document creation is rejected'
);
select is(
  (select count(*)::int from public.report_share_links where token_digest = repeat('b', 64)),
  0,
  'rejected creation leaves no share row'
);

select ok(
  (select last_accessed_at
   from public.touch_report_share_last_accessed(
     (select id from public.report_share_links where token_digest = repeat('a', 64)),
     clock_timestamp() - interval '1 hour'
   )) is not null,
  'first last-access transition returns a timestamp'
);
select ok(
  (select last_accessed_at
   from public.report_share_links
   where token_digest = repeat('a', 64)) is not null,
  'first last-access transition is persisted'
);
select ok(
  (select last_accessed_at
   from public.touch_report_share_last_accessed(
     (select id from public.report_share_links where token_digest = repeat('a', 64)),
     clock_timestamp()
   )) >= (select last_accessed_at from public.report_share_links where token_digest = repeat('a', 64)),
  'last-access transition is monotonic'
);
select public.write_report_share_access_event(
  (select id from public.report_share_links where token_digest = repeat('a', 64)),
  clock_timestamp(),
  'denied',
  'report',
  'browser',
  1
);
select is(
  (select count(*)::int
   from public.list_report_share_access_events_for_owner(
     '00000000-0000-0000-0000-000000151001'::uuid,
     (select id from public.report_share_links where token_digest = repeat('a', 64))
   )
   where result = 'denied'),
  1,
  'owner access seam returns retained events'
);

select public.write_report_share_access_event(
  (select id from public.report_share_links where token_digest = repeat('a', 64)),
  clock_timestamp() - interval '2 days',
  'allowed',
  'report',
  'browser',
  1
);
select is(
  (select deleted_count
   from public.cleanup_report_share_access_events(clock_timestamp(), 1)),
  1,
  'expired access event cleanup deletes one expired event'
);

select is(
  (select allowed
   from public.consume_report_share_rate_limit(repeat('c', 64), 60, 1, clock_timestamp())),
  true,
  'first rate-limit attempt is allowed'
);
select is(
  (select allowed
   from public.consume_report_share_rate_limit(repeat('c', 64), 60, 1, clock_timestamp())),
  false,
  'second rate-limit attempt is denied atomically'
);
select throws_ok(
  $$
    select * from public.replace_report_share(
      '00000000-0000-0000-0000-000000151001'::uuid,
      (select id from public.report_share_links where token_digest = repeat('a', 64)),
      'eh152-replay-key',
      repeat('a', 64),
      '2026-1'
    )
  $$,
  '23505',
  null,
  'replacement failure after reservation rolls back on token collision'
);
select is(
  (select count(*)::int from public.share_replacement_operations
   where idempotency_key = 'eh152-replay-key'
     and profile_id = '00000000-0000-0000-0000-000000151001'),
  0,
  'failed replacement leaves no reserved operation'
);
select ok(
  (select revoked_at is null from public.report_share_links where token_digest = repeat('a', 64)),
  'failed replacement keeps the predecessor usable for retry'
);
select is(
  (select count(*)::int from public.report_share_links
   where predecessor_share_id = (select id from public.report_share_links where token_digest = repeat('a', 64))),
  0,
  'failed replacement leaves no successor'
);

select throws_ok(
  $$
    select * from public.replace_report_share(
      '00000000-0000-0000-0000-000000151001'::uuid,
      (select id from public.report_share_links where token_digest = repeat('a', 64)),
      'eh152-preflight-key',
      null,
      null
    )
  $$,
  'share_replacement_token_required',
  'fresh replacement preflight requires token material'
);
select is(
  (select operation_status
   from public.replace_report_share(
     '00000000-0000-0000-0000-000000151001'::uuid,
     (select id from public.report_share_links where token_digest = repeat('a', 64)),
     'eh152-replay-key',
     repeat('d', 64),
     '2026-1'
   )),
  'committed',
  'replacement commits through the owner RPC'
);
select is(
  (select replayed
   from public.replace_report_share(
     '00000000-0000-0000-0000-000000151001'::uuid,
     (select id from public.report_share_links where token_digest = repeat('a', 64)),
     'eh152-replay-key',
     null,
     null
   )),
  true,
  'replacement replay returns the committed operation without token material'
);
select throws_ok(
  $$
    select * from public.replace_report_share(
      '00000000-0000-0000-0000-000000151001'::uuid,
      (select id from public.report_share_links where token_digest = repeat('a', 64)),
      'eh152-replay-key',
      'not-a-digest',
      '2026-1'
    )
  $$,
  'share_replacement_invalid',
  'malformed replay token material remains invalid'
);
select is(
  (select count(*)::int
   from public.report_share_links
   where predecessor_share_id = (
     select id from public.report_share_links where token_digest = repeat('a', 64)
   )),
  1,
  'replacement replay does not create a second successor'
);
select is(
  (select download_policy from public.report_share_links where token_digest = repeat('d', 64)),
  'report',
  'successful retry preserves the predecessor download policy'
);
select is(
  (select allowed_export_formats from public.report_share_links where token_digest = repeat('d', 64)),
  array['pdf', 'json']::text[],
  'replacement preserves the exact approved export formats'
);
select is(
  (select array_agg(document_id order by document_id)
   from public.report_share_documents
   where share_id = (select id from public.report_share_links where token_digest = repeat('d', 64))),
  array['00000000-0000-0000-0000-000000151003']::uuid[],
  'replacement preserves the explicit document scope'
);
select throws_ok(
  $$
    select * from public.replace_report_share(
      '00000000-0000-0000-0000-000000151001'::uuid,
      (select id from public.report_share_links where token_digest = repeat('a', 64)),
      'eh152-competing-key',
      repeat('e', 64),
      '2026-1'
    )
  $$,
  'share_replacement_conflict',
  'a competing replacement cannot create a second successor'
);
select is(
  (select count(*)::int from public.share_replacement_operations
   where idempotency_key = 'eh152-competing-key'
     and profile_id = '00000000-0000-0000-0000-000000151001'),
  0,
  'a losing replacement leaves no operation'
);
select is(
  (select count(*)::int
   from public.list_report_shares_for_owner('00000000-0000-0000-0000-000000151002', null)),
  0,
  'another profile cannot list the owner shares'
);
select is(
  (select count(*)::int
   from public.list_report_share_access_events_for_owner(
     '00000000-0000-0000-0000-000000151002',
     (select id from public.report_share_links where token_digest = repeat('a', 64)))),
  0,
  'another profile cannot read owner access events'
);
select throws_ok(
  $$
    select * from public.revoke_report_share(
      '00000000-0000-0000-0000-000000151002',
      (select id from public.report_share_links where token_digest = repeat('d', 64))
    )
  $$,
  'share_not_found',
  'another profile cannot revoke the successor'
);
select throws_ok(
  $$
    select * from public.touch_report_share_last_accessed(
      (select id from public.report_share_links where token_digest = repeat('a', 64)),
      clock_timestamp()
    )
  $$,
  'share_not_found',
  'revoked shares cannot record a successful authorization'
);

create temporary table eh151_access_times as
select clock_timestamp() as newest, clock_timestamp() - interval '1 minute' as older;
select public.touch_report_share_last_accessed(
  (select id from public.report_share_links where token_digest = repeat('d', 64)),
  (select newest from eh151_access_times)
);
select public.touch_report_share_last_accessed(
  (select id from public.report_share_links where token_digest = repeat('d', 64)),
  (select older from eh151_access_times)
);
select is(
  (select last_accessed_at from public.report_share_links where token_digest = repeat('d', 64)),
  (select newest from eh151_access_times),
  'out-of-order successful access preserves the greatest timestamp'
);
select public.write_report_share_access_event(
  (select id from public.report_share_links where token_digest = repeat('d', 64)),
  clock_timestamp(), 'pin_invalid', 'pin', 'browser', 30
);
select public.write_report_share_access_event(
  (select id from public.report_share_links where token_digest = repeat('d', 64)),
  clock_timestamp(), 'denied', 'document', 'browser', 30
);
select is(
  (select last_accessed_at
   from public.list_report_shares_for_owner('00000000-0000-0000-0000-000000151001', null)
   where share_id = (select id from public.report_share_links where token_digest = repeat('d', 64))),
  (select newest from eh151_access_times),
  'owner projection preserves successful access after PIN-only and denied attempts'
);
select public.write_report_share_access_event(
  (select id from public.report_share_links where token_digest = repeat('d', 64)),
  clock_timestamp() - interval '2 days', 'allowed', 'report', 'browser', 1
);
select is(
  (select count(*)::int
   from public.list_report_share_access_events_for_owner(
     '00000000-0000-0000-0000-000000151001',
     (select id from public.report_share_links where token_digest = repeat('d', 64)))),
  2,
  'expired history is hidden even before cleanup runs'
);
update public.report_share_links
set expires_at = clock_timestamp() - interval '1 second'
where token_digest = repeat('d', 64);
select throws_ok(
  $$
    select * from public.touch_report_share_last_accessed(
      (select id from public.report_share_links where token_digest = repeat('d', 64)),
      clock_timestamp()
    )
  $$,
  'share_not_found',
  'expiry during response preparation cannot record a successful authorization'
);
select is(
  (select last_accessed_at from public.report_share_links where token_digest = repeat('d', 64)),
  (select newest from eh151_access_times),
  'denied final authorization leaves last access unchanged'
);


select * from finish();
rollback;
