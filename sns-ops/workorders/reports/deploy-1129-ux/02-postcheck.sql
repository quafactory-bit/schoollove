-- Part 2 UX — production post-check (READ ONLY).
select to_jsonb(x)::text as postcheck from (select
  (select count(*) from supabase_migrations.schema_migrations where version='20261129090000') as ledger_rows,
  (select bool_and(relrowsecurity and relforcerowsecurity) from pg_class where oid in ('public.part2_activity_daily'::regclass,'public.part2_chalkboard_posts'::regclass)) as rls_forced,
  (select bool_or(has_table_privilege(r, t, p)) from unnest(array['anon','authenticated']) r, unnest(array['public.part2_activity_daily','public.part2_chalkboard_posts']) t, unnest(array['SELECT','INSERT','UPDATE','DELETE']) p) as client_table_privilege,
  (select count(*) from pg_constraint where conrelid='public.profile_status_tags'::regclass and conname='profile_status_tags_tags_v2_check') as status_tag_check,
  (select public.part2_home_live()) as home_live
) x;
