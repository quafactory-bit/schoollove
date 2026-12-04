-- v4 — production postcheck (READ ONLY).
select to_jsonb(x)::text as postcheck from (select
  (select array_agg(version order by version) from supabase_migrations.schema_migrations where version >= '20261204000000') as v4_versions,
  (select public from storage.buckets where id='instant-photos') as bucket_public,
  (select file_size_limit from storage.buckets where id='instant-photos') as bucket_limit,
  (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.part2_instant_photos'::regclass) as rls_forced,
  (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and (qual ilike '%instant-photos%' or with_check ilike '%instant-photos%')) as storage_policies,
  (select bool_or(has_function_privilege(r, p.oid, 'EXECUTE')) from pg_proc p, unnest(array['anon','authenticated']) r where p.proname like 'part2\_%instant%') as client_fn_privilege,
  to_regprocedure('public.part2_list_school_instant_photos_v2(uuid,uuid)') is not null as list_v2,
  (select count(*) from public.part2_instant_photos) as photo_rows
) x;
