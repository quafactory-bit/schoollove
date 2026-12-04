-- v4 (instant photo + caption) — production precheck (READ ONLY). Run in the production SQL editor (schoollovei).
select to_jsonb(x)::text as precheck from (select
  current_database() as db,
  (select array_agg(version order by version) from supabase_migrations.schema_migrations where version >= '20261119000000') as recent_versions,
  to_regclass('public.part2_instant_photos') is not null as photo_table_exists,
  (select count(*) from storage.buckets where id='instant-photos') as bucket_rows,
  to_regprocedure('public.is_current_adult_account(uuid)') is not null as adult_helper_ok,
  to_regclass('public.private_profiles') is not null
    and to_regclass('public.profile_school_memberships') is not null
    and to_regclass('public.school_roster_consents') is not null
    and to_regclass('public.user_blocks') is not null
    and to_regclass('public.account_deletion_requests') is not null as referenced_tables_ok,
  (select state from public.public_account_launch_control where control_key='public_account') as launch_state
) x;
