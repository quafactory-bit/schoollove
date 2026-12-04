-- v4 instant photos apply (Preview first). migration sha256 90433b54a51cd17139f98e0085ae4f25ae54d74d6630abd04075a1127ba52d43
BEGIN;
DO $guard$ BEGIN
  IF to_regclass('public.part2_instant_photos') IS NOT NULL THEN RAISE EXCEPTION 'ABORT: table exists'; END IF;
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261204090000') THEN RAISE EXCEPTION 'ABORT: already recorded'; END IF;
  IF NOT EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261129090000') THEN RAISE EXCEPTION 'ABORT: UX migration missing'; END IF;
  IF to_regprocedure('public.is_current_adult_account(uuid)') IS NULL THEN RAISE EXCEPTION 'ABORT: helper missing'; END IF;
END $guard$;
-- v4 개편 PART 4 (operator approved 2026-12-04): 인스턴트 근황 사진 1컷.
-- Add-only: one new table, one private Storage bucket (no client policies), service-role functions.
--   * 1 photo per member (a new upload replaces the old one), optional, after signup only.
--   * expires_at = 24h or 7d; lists only expires_at > now(); daily maintenance deletes rows + files.
--   * Visible only to signed-in adult members on the same school's roster (signed URLs from the server).
--   * Report → hidden immediately. Owner can delete any time. Account deletion cascades the row.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('instant-photos', 'instant-photos', false, 409600, ARRAY['image/webp','image/jpeg'])
ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.part2_instant_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  object_path text NOT NULL UNIQUE CHECK (object_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  hidden_at timestamptz,
  hidden_reason text CHECK (hidden_reason IN ('report','admin')),
  report_count integer NOT NULL DEFAULT 0 CHECK (report_count >= 0),
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '7 days 1 minute'),
  CHECK ((hidden_at IS NULL) = (hidden_reason IS NULL))
);
CREATE INDEX part2_instant_photos_expires_idx ON public.part2_instant_photos (expires_at);
ALTER TABLE public.part2_instant_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part2_instant_photos FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.part2_instant_photos FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.part2_instant_photos TO service_role;

-- True when the user is an active adult member whose roster entry at this school is visible.
CREATE FUNCTION private.part2_on_school_roster(target_user uuid, target_school uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT target_user IS NOT NULL AND target_school IS NOT NULL
    AND public.is_current_adult_account(target_user)
    AND NOT EXISTS (SELECT 1 FROM public.public_account_launch_control control WHERE control.control_key='public_account' AND control.state='emergency_stopped')
    AND EXISTS (
      SELECT 1 FROM public.profile_school_memberships m
      JOIN public.school_roster_consents c ON c.membership_id=m.id AND c.owner_user_id=m.owner_user_id AND c.withdrawn_at IS NULL
      JOIN public.private_profiles p ON p.id=m.profile_id AND p.owner_user_id=m.owner_user_id AND p.status='active'
      WHERE m.owner_user_id=target_user AND m.school_id=target_school
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.account_deletion_requests d WHERE d.user_id=target_user AND d.status<>'rejected'
    );
$$;

-- Owner: set (replace) my photo. Returns the previous object path to delete from Storage (or NULL).
CREATE FUNCTION public.part2_set_own_instant_photo(actor_user_id uuid, requested_path text, requested_hours integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous text;
BEGIN
  IF requested_hours NOT IN (24, 168) THEN RAISE EXCEPTION 'INVALID_EXPIRY'; END IF;
  IF requested_path IS NULL OR split_part(requested_path, '/', 1) <> actor_user_id::text THEN RAISE EXCEPTION 'INVALID_PATH'; END IF;
  IF NOT public.is_current_adult_account(actor_user_id) OR NOT NOT EXISTS (SELECT 1 FROM public.public_account_launch_control control WHERE control.control_key='public_account' AND control.state='emergency_stopped')
    OR EXISTS (SELECT 1 FROM public.account_deletion_requests d WHERE d.user_id=actor_user_id AND d.status<>'rejected')
    OR NOT EXISTS (
      SELECT 1 FROM public.profile_school_memberships m
      JOIN public.school_roster_consents c ON c.membership_id=m.id AND c.owner_user_id=m.owner_user_id AND c.withdrawn_at IS NULL
      WHERE m.owner_user_id=actor_user_id
    ) THEN RAISE EXCEPTION 'ROSTER_MEMBER_REQUIRED'; END IF;
  SELECT object_path INTO previous FROM public.part2_instant_photos WHERE owner_user_id=actor_user_id FOR UPDATE;
  INSERT INTO public.part2_instant_photos AS photo (owner_user_id, object_path, created_at, expires_at)
  VALUES (actor_user_id, requested_path, now(), now() + make_interval(hours => requested_hours))
  ON CONFLICT (owner_user_id) DO UPDATE
    SET object_path=EXCLUDED.object_path, created_at=now(), expires_at=EXCLUDED.expires_at,
        hidden_at=NULL, hidden_reason=NULL, report_count=0;
  RETURN previous;
END;
$$;

-- Owner: delete my photo now. Returns the object path to delete from Storage (or NULL).
CREATE FUNCTION public.part2_delete_own_instant_photo(actor_user_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE removed text;
BEGIN
  DELETE FROM public.part2_instant_photos WHERE owner_user_id=actor_user_id RETURNING object_path INTO removed;
  RETURN removed;
END;
$$;

-- Viewer: photos of members on the same school's roster (not expired, not hidden, no block either way).
CREATE FUNCTION public.part2_list_school_instant_photos(viewer_user_id uuid, target_school_id uuid)
RETURNS TABLE(id uuid, object_path text, display_name text, graduation_year integer, expires_at timestamptz, mine boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT private.part2_on_school_roster(viewer_user_id, target_school_id) THEN RETURN; END IF;
  RETURN QUERY
  SELECT DISTINCT ON (photo.id) photo.id, photo.object_path, profile.display_name, m.graduation_year, photo.expires_at,
         photo.owner_user_id = viewer_user_id
  FROM public.part2_instant_photos photo
  JOIN public.profile_school_memberships m ON m.owner_user_id=photo.owner_user_id AND m.school_id=target_school_id
  JOIN public.school_roster_consents c ON c.membership_id=m.id AND c.owner_user_id=m.owner_user_id AND c.withdrawn_at IS NULL
  JOIN public.private_profiles profile ON profile.id=m.profile_id AND profile.owner_user_id=m.owner_user_id AND profile.status='active'
  WHERE photo.expires_at > now() AND photo.hidden_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.user_blocks b
      WHERE (b.blocker_user_id=viewer_user_id AND b.blocked_user_id=photo.owner_user_id)
         OR (b.blocker_user_id=photo.owner_user_id AND b.blocked_user_id=viewer_user_id))
  ORDER BY photo.id, m.graduation_year;
END;
$$;

-- Viewer: report → hidden immediately (only someone who can see it may report).
CREATE FUNCTION public.part2_report_instant_photo(actor_user_id uuid, target_photo_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.part2_instant_photos photo
    JOIN public.profile_school_memberships m ON m.owner_user_id=photo.owner_user_id
    WHERE photo.id=target_photo_id AND photo.owner_user_id<>actor_user_id
      AND private.part2_on_school_roster(actor_user_id, m.school_id)
  ) THEN RETURN false; END IF;
  UPDATE public.part2_instant_photos
    SET report_count=report_count+1, hidden_at=coalesce(hidden_at, now()), hidden_reason=coalesce(hidden_reason, 'report')
  WHERE id=target_photo_id;
  RETURN true;
END;
$$;

-- Admin: reported/hidden photos (no owner identity) and hard delete.
CREATE FUNCTION public.part2_admin_list_instant_photos()
RETURNS TABLE(id uuid, object_path text, created_at timestamptz, expires_at timestamptz, hidden boolean, report_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT id, object_path, created_at, expires_at, hidden_at IS NOT NULL, report_count
  FROM public.part2_instant_photos
  WHERE hidden_at IS NOT NULL OR report_count > 0
  ORDER BY created_at DESC LIMIT 100;
$$;

CREATE FUNCTION public.part2_admin_delete_instant_photo(target_photo_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE removed text;
BEGIN
  DELETE FROM public.part2_instant_photos WHERE id=target_photo_id RETURNING object_path INTO removed;
  RETURN removed;
END;
$$;

-- Maintenance: delete expired rows and return their paths, plus files no row points at (deleted accounts,
-- interrupted uploads older than 1 hour). The server then removes those files through the Storage API.
CREATE FUNCTION public.part2_purge_instant_photos()
RETURNS TABLE(object_path text) LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  RETURN QUERY
  WITH expired AS (
    DELETE FROM public.part2_instant_photos photo WHERE photo.expires_at <= now() RETURNING photo.object_path
  )
  SELECT expired.object_path FROM expired
  UNION
  SELECT o.name FROM storage.objects o
  WHERE o.bucket_id='instant-photos' AND o.created_at < now() - interval '1 hour'
    AND NOT EXISTS (SELECT 1 FROM public.part2_instant_photos p WHERE p.object_path=o.name)
  LIMIT 500;
END;
$$;

REVOKE ALL ON FUNCTION private.part2_on_school_roster(uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_set_own_instant_photo(uuid,text,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_delete_own_instant_photo(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_list_school_instant_photos(uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_report_instant_photo(uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_admin_list_instant_photos() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_admin_delete_instant_photo(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_purge_instant_photos() FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION private.part2_on_school_roster(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_set_own_instant_photo(uuid,text,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_delete_own_instant_photo(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_list_school_instant_photos(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_report_instant_photo(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_admin_list_instant_photos() TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_admin_delete_instant_photo(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_purge_instant_photos() TO service_role;

INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES ('20261204090000', 'p2_v4_instant_photos');
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT to_jsonb(x)::text AS verify FROM (SELECT
  (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version='20261204090000') AS ledger_rows,
  (SELECT public FROM storage.buckets WHERE id='instant-photos') AS bucket_public,
  (SELECT file_size_limit FROM storage.buckets WHERE id='instant-photos') AS bucket_limit,
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid='public.part2_instant_photos'::regclass) AS rls_forced,
  (SELECT bool_or(has_table_privilege(r,'public.part2_instant_photos',p)) FROM unnest(ARRAY['anon','authenticated']) r, unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) p) AS client_table_privilege,
  (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND (qual ILIKE '%instant-photos%' OR with_check ILIKE '%instant-photos%')) AS storage_policies,
  (SELECT bool_or(has_function_privilege(r, p.oid, 'EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace, unnest(ARRAY['anon','authenticated']) r WHERE p.proname LIKE 'part2\_%instant%' OR p.proname='part2_on_school_roster') AS client_fn_privilege
) x;
