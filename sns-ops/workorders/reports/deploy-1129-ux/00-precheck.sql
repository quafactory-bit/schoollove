-- Part 2 UX — production precheck (READ ONLY). Run in the production SQL editor (schoollovei).
select to_jsonb(x)::text as precheck from (select
  current_database() as db,
  (select array_agg(version order by version) from supabase_migrations.schema_migrations where version >= '20261111000000') as recent_versions,
  to_regclass('public.part2_activity_daily') is not null as activity_exists,
  to_regclass('public.part2_chalkboard_posts') is not null as posts_exists,
  to_regprocedure('public.part2_home_live()') is not null as home_live_exists,
  to_regprocedure('private.controlled_beta_contract_kind(text[])') is not null as helper_ok,
  (select count(*) from public.beta_feature_flags where program_id is null and user_id is null and feature_key='instagram_permission' and enabled=false) as ig_global_stop,
  (select state from public.public_account_launch_control where control_key='public_account') as launch_state,
  (select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.profile_status_tags'::regclass and contype='c' and pg_get_constraintdef(oid) like '%직장인%') as tag_check,
  (select count(*) from public.connections where status='active') as active_connections,
  (select count(*) from public.connection_instagram_permissions where status='active') as active_ig_grants
) x;
