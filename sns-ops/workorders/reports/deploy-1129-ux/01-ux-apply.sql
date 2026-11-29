-- Part 2 UX apply (Preview first, production only after separate approval). migration sha256 5a85f73c4c2104504b6600b2261958eddcdc854d548dbf769c08bb3cd2626b1c
BEGIN;
DO $guard$ BEGIN
  IF to_regclass('public.part2_activity_daily') IS NOT NULL OR to_regclass('public.part2_chalkboard_posts') IS NOT NULL THEN RAISE EXCEPTION 'ABORT: UX tables exist'; END IF;
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261129090000') THEN RAISE EXCEPTION 'ABORT: already recorded'; END IF;
  IF NOT EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version='20261119120000') THEN RAISE EXCEPTION 'ABORT: P3 missing'; END IF;
  IF to_regclass('public.profile_status_tags') IS NULL OR to_regclass('public.connection_instagram_permissions') IS NULL THEN RAISE EXCEPTION 'ABORT: base tables missing'; END IF;
  IF to_regprocedure('public.public_account_access_active(uuid)') IS NULL OR to_regprocedure('public.has_current_adult_access(uuid)') IS NULL
    OR to_regprocedure('public.is_current_adult_account(uuid)') IS NULL OR to_regprocedure('private.controlled_beta_contract_kind(text[])') IS NULL THEN RAISE EXCEPTION 'ABORT: helper functions missing'; END IF;
END $guard$;
-- Part 2 UX upgrade (operator decisions 2026-11-26, recorded in AGENTS.md A2).
-- Add-only: new tables/functions plus CREATE OR REPLACE of has_beta_feature_access and a widened
-- (superset) status-tag CHECK. No table/column is dropped or renamed and no existing row is modified.
--   1) Public members get instagram_permission under the same conditions as people_search
--      (global stop flag still wins).
--   2) Accepting an Instagram exchange request reveals both sides at once (service role only).
--   3) part2_activity_daily: anonymous per-day counts by school·graduation year (no person, no text).
--   4) part2_chalkboard_posts: pre-login chalkboard initials·note saved only with opt-in consent at signup.
--   5) part2_home_live(): home LIVE ticker / open-school gauge / mini chalkboards / school chips.
--   6) Two more one-click status tags.

-- 1) Feature access: instagram_permission joins the public-member branch.
CREATE OR REPLACE FUNCTION public.has_beta_feature_access(target_user_id uuid, requested_feature text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT target_user_id IS NOT NULL
    AND (auth.uid()=target_user_id OR auth.role()='service_role' OR session_user='postgres')
    AND requested_feature IN ('account_registration','private_profile','people_search','connection_request','messaging','instagram_permission','promotion_application','promotion_operations')
    AND NOT EXISTS (
      SELECT 1 FROM public.safety_account_restrictions restriction
      WHERE restriction.user_id=target_user_id AND restriction.status='suspended'
    )
    AND (
      (
        requested_feature IN ('people_search','connection_request','instagram_permission')
        AND NOT (
          requested_feature='instagram_permission' AND EXISTS (
            SELECT 1 FROM public.beta_feature_flags global_stop
            WHERE global_stop.program_id IS NULL AND global_stop.user_id IS NULL
              AND global_stop.feature_key='instagram_permission' AND global_stop.enabled=false
          )
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.public_account_launch_control control
          WHERE control.control_key='public_account' AND control.state='emergency_stopped'
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.account_deletion_requests deletion
          WHERE deletion.user_id=target_user_id AND deletion.status<>'rejected'
        )
        AND public.is_current_adult_account(target_user_id)
        AND EXISTS (
          SELECT 1 FROM public.private_profiles profile
          WHERE profile.owner_user_id=target_user_id
            AND profile.profile_visibility='private' AND profile.status='active'
        )
        AND EXISTS (
          SELECT 1
          FROM public.profile_school_memberships membership
          JOIN public.school_roster_consents consent
            ON consent.membership_id=membership.id
           AND consent.owner_user_id=target_user_id
           AND consent.withdrawn_at IS NULL
          WHERE membership.owner_user_id=target_user_id
        )
      )
      OR (
        NOT EXISTS (
          SELECT 1 FROM public.beta_feature_flags global_stop
          WHERE global_stop.program_id IS NULL AND global_stop.user_id IS NULL
            AND global_stop.feature_key=requested_feature AND global_stop.enabled=false
        )
        AND NOT (
          requested_feature='connection_request' AND EXISTS (
            SELECT 1 FROM public.beta_feature_flags dependency_stop
            WHERE dependency_stop.program_id IS NULL AND dependency_stop.user_id IS NULL
              AND dependency_stop.feature_key='people_search' AND dependency_stop.enabled=false
          )
        )
        AND EXISTS (
          SELECT 1 FROM public.beta_members member
          JOIN public.beta_programs program ON program.id=member.program_id
          JOIN public.beta_program_setup_snapshots snapshot ON snapshot.program_id=program.id
          JOIN public.beta_program_schools allowed
            ON allowed.program_id=program.id AND allowed.source_snapshot_id=snapshot.id
          WHERE member.user_id=target_user_id AND member.status='active' AND program.status='active'
            AND program.emergency_disabled_at IS NULL
            AND program.starts_at<=now() AND program.ends_at>now()
            AND member.target_school_id=allowed.school_id AND allowed.school_id=snapshot.target_school_id
            AND private.controlled_beta_contract_kind(snapshot.enabled_features) IS NOT NULL
            AND snapshot.max_users=private.controlled_beta_contract_max_users(
              private.controlled_beta_contract_kind(snapshot.enabled_features)
            )
            AND requested_feature=ANY(snapshot.enabled_features)
            AND EXISTS(
              SELECT 1 FROM public.beta_feature_flags program_flag
              WHERE program_flag.program_id=program.id AND program_flag.user_id IS NULL
                AND program_flag.feature_key=requested_feature AND program_flag.enabled=true
            )
            AND COALESCE((
              SELECT user_flag.enabled FROM public.beta_feature_flags user_flag
              WHERE user_flag.user_id=target_user_id AND user_flag.program_id IS NULL
                AND user_flag.feature_key=requested_feature
            ),true)
        )
      )
    );
$$;

-- 2) Accept = both sides consent to show their Instagram to this one person.
--    Inserts only missing grants (a grant the user revoked earlier is not re-activated).
CREATE FUNCTION public.part2_grant_mutual_instagram(actor_user_id uuid, target_connection_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE conn public.connections%ROWTYPE; other_user uuid;
BEGIN
  SELECT * INTO conn FROM public.connections WHERE id=target_connection_id FOR UPDATE;
  IF NOT FOUND OR conn.status<>'active' OR actor_user_id NOT IN (conn.user_low_id,conn.user_high_id) THEN RETURN false; END IF;
  other_user := CASE WHEN actor_user_id=conn.user_low_id THEN conn.user_high_id ELSE conn.user_low_id END;
  IF EXISTS (SELECT 1 FROM public.user_blocks b
    WHERE (b.blocker_user_id=actor_user_id AND b.blocked_user_id=other_user)
       OR (b.blocker_user_id=other_user AND b.blocked_user_id=actor_user_id)) THEN RETURN false; END IF;
  IF NOT public.has_beta_feature_access(actor_user_id,'instagram_permission')
    OR NOT public.has_beta_feature_access(other_user,'instagram_permission') THEN RETURN false; END IF;
  INSERT INTO public.connection_instagram_permissions (connection_id,grantor_user_id,grantee_user_id,status,approved_at,revoked_at)
  VALUES (conn.id,actor_user_id,other_user,'active',now(),NULL),(conn.id,other_user,actor_user_id,'active',now(),NULL)
  ON CONFLICT (connection_id,grantor_user_id,grantee_user_id) DO NOTHING;
  RETURN true;
END;
$$;

-- 3) Anonymous activity aggregate: one row per KST day · event · school · graduation year.
CREATE TABLE public.part2_activity_daily (
  metric_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Seoul')::date,
  event_key text NOT NULL CHECK (event_key IN ('roster_viewed','chalkboard_written','summons_created')),
  school_id uuid NOT NULL REFERENCES public.schools(id),
  graduation_year integer NOT NULL CHECK (graduation_year BETWEEN 1950 AND 2100),
  event_count bigint NOT NULL DEFAULT 1 CHECK (event_count > 0),
  last_event_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT part2_activity_daily_key PRIMARY KEY (metric_date,event_key,school_id,graduation_year)
);
CREATE INDEX part2_activity_daily_recent_idx ON public.part2_activity_daily (last_event_at DESC);
ALTER TABLE public.part2_activity_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part2_activity_daily FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.part2_activity_daily FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON public.part2_activity_daily TO service_role;

CREATE FUNCTION public.part2_record_activity(requested_event text, requested_school_id uuid, requested_year integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF requested_event IS NULL OR requested_event NOT IN ('roster_viewed','chalkboard_written','summons_created')
    OR requested_school_id IS NULL OR requested_year IS NULL OR requested_year NOT BETWEEN 1950 AND 2100
    OR NOT EXISTS (SELECT 1 FROM public.schools WHERE id=requested_school_id)
  THEN RETURN false; END IF;
  INSERT INTO public.part2_activity_daily AS daily(event_key,school_id,graduation_year)
  VALUES(requested_event,requested_school_id,requested_year)
  ON CONFLICT ON CONSTRAINT part2_activity_daily_key
  DO UPDATE SET event_count=daily.event_count+1,last_event_at=now();
  RETURN true;
END;
$$;

-- 4) Chalkboard posts saved at signup with optional consent. One per member per school·year.
CREATE TABLE public.part2_chalkboard_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id),
  graduation_year integer NOT NULL CHECK (graduation_year BETWEEN 1950 AND 2100),
  initials text NOT NULL CHECK (char_length(initials) BETWEEN 2 AND 4 AND initials ~ '^[가-힣ㄱ-ㅎ]+$' AND initials ~ '[ㄱ-ㅎ]'),
  note text CHECK (note IS NULL OR (
    char_length(note) BETWEEN 1 AND 30
    AND note !~* '(https?:|www\.|@|[0-9]{3,}|카톡|카카오|오픈채팅|인스타|instagram|insta|010)')),
  created_at timestamptz NOT NULL DEFAULT now(),
  hidden_at timestamptz,
  hidden_reason text CHECK (hidden_reason IN ('owner','admin')),
  CHECK ((hidden_at IS NULL) = (hidden_reason IS NULL)),
  CONSTRAINT part2_chalkboard_posts_owner_year UNIQUE (owner_user_id,school_id,graduation_year)
);
CREATE INDEX part2_chalkboard_posts_recent_idx ON public.part2_chalkboard_posts (created_at DESC) WHERE hidden_at IS NULL;
ALTER TABLE public.part2_chalkboard_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part2_chalkboard_posts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.part2_chalkboard_posts FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.part2_chalkboard_posts TO service_role;

-- Owner: save (consent given in the signup screen). Requires a membership for that school·year.
CREATE FUNCTION public.part2_save_own_chalkboard_post(p_school_id uuid, p_year integer, p_initials text, p_note text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  actor uuid := auth.uid();
  clean_initials text := regexp_replace(coalesce(p_initials,''), '\s+', '', 'g');
  clean_note text := nullif(btrim(regexp_replace(coalesce(p_note,''), '\s+', ' ', 'g')), '');
BEGIN
  IF actor IS NULL OR NOT public.public_account_access_active(actor) OR NOT public.has_current_adult_access(actor) THEN
    RAISE EXCEPTION 'ACCOUNT_ACCESS_REQUIRED';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profile_school_memberships m
    JOIN public.private_profiles p ON p.id=m.profile_id AND p.owner_user_id=m.owner_user_id AND p.status='active'
    WHERE m.owner_user_id=actor AND m.school_id=p_school_id AND m.graduation_year=p_year
  ) THEN RAISE EXCEPTION 'SAME_SCHOOL_YEAR_REQUIRED'; END IF;
  INSERT INTO public.part2_chalkboard_posts AS post (owner_user_id,school_id,graduation_year,initials,note)
  VALUES (actor,p_school_id,p_year,clean_initials,clean_note)
  ON CONFLICT ON CONSTRAINT part2_chalkboard_posts_owner_year
  DO UPDATE SET initials=EXCLUDED.initials,note=EXCLUDED.note,created_at=now(),hidden_at=NULL,hidden_reason=NULL
  WHERE post.hidden_reason IS DISTINCT FROM 'admin';
  RETURN true;
END;
$$;

CREATE FUNCTION public.part2_list_own_chalkboard_posts()
RETURNS TABLE(id uuid, school_name text, graduation_year integer, initials text, note text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT post.id, school.school_name, post.graduation_year, post.initials, post.note
  FROM public.part2_chalkboard_posts post
  JOIN public.schools school ON school.id=post.school_id
  WHERE post.owner_user_id=auth.uid() AND post.hidden_at IS NULL
  ORDER BY post.created_at DESC;
$$;

CREATE FUNCTION public.part2_hide_own_chalkboard_post(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  UPDATE public.part2_chalkboard_posts SET hidden_at=now(),hidden_reason='owner'
  WHERE id=p_id AND owner_user_id=auth.uid() AND hidden_at IS NULL;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.part2_admin_list_chalkboard_posts()
RETURNS TABLE(id uuid, school_name text, graduation_year integer, initials text, note text, created_at timestamptz, hidden boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT post.id, school.school_name, post.graduation_year, post.initials, post.note, post.created_at, post.hidden_at IS NOT NULL
  FROM public.part2_chalkboard_posts post
  JOIN public.schools school ON school.id=post.school_id
  ORDER BY post.created_at DESC
  LIMIT 100;
$$;

CREATE FUNCTION public.part2_admin_hide_chalkboard_post(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE public.part2_chalkboard_posts SET hidden_at=now(),hidden_reason='admin'
  WHERE id=p_id AND (hidden_reason IS DISTINCT FROM 'admin');
  RETURN FOUND;
END;
$$;

-- 5) Home: LIVE ticker (from 1 event, KST today only, coarse time), open-school gauge,
--    up to 3 consented chalkboard posts and recent-school chips. No names, initials of members,
--    Instagram or exact timestamps of members.
CREATE FUNCTION public.part2_home_live()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  ticker jsonb;
  open_schools integer;
  boards jsonb;
  chips jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'kind', item.kind, 'school_name', item.school_name, 'slug', item.slug,
      'graduation_year', item.graduation_year,
      'time', CASE WHEN item.latest >= now() - interval '10 minutes' THEN 'just_now' ELSE 'today' END)
    ORDER BY item.latest DESC), '[]'::jsonb)
  INTO ticker
  FROM (
    SELECT * FROM (
      SELECT 'checked_in'::text AS kind, school.school_name, school.slug, membership.graduation_year,
             max(consent.consented_at) AS latest
      FROM public.school_roster_consents consent
      JOIN public.profile_school_memberships membership
        ON membership.id=consent.membership_id AND membership.owner_user_id=consent.owner_user_id
      JOIN public.private_profiles profile
        ON profile.id=membership.profile_id AND profile.owner_user_id=membership.owner_user_id AND profile.status='active'
      JOIN public.schools school ON school.id=membership.school_id
      WHERE consent.withdrawn_at IS NULL AND (consent.consented_at AT TIME ZONE 'Asia/Seoul')::date=today
      GROUP BY school.id, school.school_name, school.slug, membership.graduation_year
      UNION ALL
      SELECT activity.event_key, school.school_name, school.slug, activity.graduation_year, activity.last_event_at
      FROM public.part2_activity_daily activity
      JOIN public.schools school ON school.id=activity.school_id
      WHERE activity.metric_date=today
    ) merged
    ORDER BY latest DESC
    LIMIT 8
  ) item;

  SELECT count(DISTINCT membership.school_id)::integer INTO open_schools
  FROM public.school_roster_consents consent
  JOIN public.profile_school_memberships membership
    ON membership.id=consent.membership_id AND membership.owner_user_id=consent.owner_user_id
  JOIN public.private_profiles profile
    ON profile.id=membership.profile_id AND profile.owner_user_id=membership.owner_user_id AND profile.status='active'
  WHERE consent.withdrawn_at IS NULL;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'school_name', recent.school_name, 'slug', recent.slug, 'graduation_year', recent.graduation_year,
      'initials', recent.initials, 'note', recent.note) ORDER BY recent.created_at DESC), '[]'::jsonb)
  INTO boards
  FROM (
    SELECT school.school_name, school.slug, post.graduation_year, post.initials, post.note, post.created_at
    FROM public.part2_chalkboard_posts post
    JOIN public.schools school ON school.id=post.school_id
    JOIN public.private_profiles profile ON profile.owner_user_id=post.owner_user_id AND profile.status='active'
    WHERE post.hidden_at IS NULL
    ORDER BY post.created_at DESC
    LIMIT 3
  ) recent;

  SELECT coalesce(jsonb_agg(jsonb_build_object('school_name', recent.school_name, 'slug', recent.slug,
      'has_roster', recent.has_roster) ORDER BY recent.latest DESC), '[]'::jsonb)
  INTO chips
  FROM (
    SELECT school.school_name, school.slug, max(activity.last_event_at) AS latest,
      EXISTS (
        SELECT 1 FROM public.profile_school_memberships membership
        JOIN public.school_roster_consents consent
          ON consent.membership_id=membership.id AND consent.owner_user_id=membership.owner_user_id AND consent.withdrawn_at IS NULL
        JOIN public.private_profiles profile
          ON profile.id=membership.profile_id AND profile.owner_user_id=membership.owner_user_id AND profile.status='active'
        WHERE membership.school_id=school.id
      ) AS has_roster
    FROM public.part2_activity_daily activity
    JOIN public.schools school ON school.id=activity.school_id
    WHERE activity.metric_date >= today - 6
    GROUP BY school.id, school.school_name, school.slug
    ORDER BY max(activity.last_event_at) DESC
    LIMIT 8
  ) recent;

  RETURN jsonb_build_object('ticker', ticker, 'open_schools', open_schools, 'chalkboard', boards, 'chips', chips);
END;
$$;

-- 6) Two more one-click status tags (superset of the existing list; existing rows stay valid).
DO $$
DECLARE constraint_name text;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_catalog.pg_constraint con
  WHERE con.conrelid='public.profile_status_tags'::regclass AND con.contype='c'
    AND pg_catalog.pg_get_constraintdef(con.oid) LIKE '%직장인%';
  IF constraint_name IS NULL THEN RAISE EXCEPTION 'STATUS_TAG_CHECK_NOT_FOUND'; END IF;
  EXECUTE format('ALTER TABLE public.profile_status_tags DROP CONSTRAINT %I', constraint_name);
END $$;
ALTER TABLE public.profile_status_tags ADD CONSTRAINT profile_status_tags_tags_v2_check
  CHECK (cardinality(tags) <= 3
    AND tags <@ ARRAY['직장인','자영업','프리랜서','육아 중','공부 중','쉬는 중','이직 준비','해외 거주','커피 한잔 환영','소식만 궁금']::text[]);

REVOKE ALL ON FUNCTION public.part2_grant_mutual_instagram(uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_record_activity(text,uuid,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_save_own_chalkboard_post(uuid,integer,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.part2_list_own_chalkboard_posts() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.part2_hide_own_chalkboard_post(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.part2_admin_list_chalkboard_posts() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_admin_hide_chalkboard_post(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_home_live() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.part2_grant_mutual_instagram(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_record_activity(text,uuid,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_save_own_chalkboard_post(uuid,integer,text,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.part2_list_own_chalkboard_posts() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.part2_hide_own_chalkboard_post(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.part2_admin_list_chalkboard_posts() TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_admin_hide_chalkboard_post(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_home_live() TO anon,authenticated,service_role;

INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES ('20261129090000', 'p2_ux_instagram_live_chalkboard');
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT to_jsonb(x)::text AS verify FROM (
  SELECT
    (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version='20261129090000') AS ledger_rows,
    (SELECT bool_and(relrowsecurity AND relforcerowsecurity) FROM pg_class WHERE oid IN ('public.part2_activity_daily'::regclass,'public.part2_chalkboard_posts'::regclass)) AS rls_forced,
    (SELECT bool_or(has_table_privilege(r, t, p)) FROM unnest(ARRAY['anon','authenticated']) r, unnest(ARRAY['public.part2_activity_daily','public.part2_chalkboard_posts']) t, unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) p) AS client_table_privilege,
    (SELECT jsonb_object_agg(p.proname, (CASE WHEN has_function_privilege('anon',p.oid,'EXECUTE') THEN 'A' ELSE '-' END)||(CASE WHEN has_function_privilege('authenticated',p.oid,'EXECUTE') THEN 'U' ELSE '-' END)||(CASE WHEN has_function_privilege('service_role',p.oid,'EXECUTE') THEN 'S' ELSE '-' END))
       FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (p.proname LIKE 'part2\_%chalkboard_post%' OR p.proname IN ('part2_grant_mutual_instagram','part2_record_activity','part2_home_live'))) AS fn_privileges,
    (SELECT count(*) FROM pg_constraint WHERE conrelid='public.profile_status_tags'::regclass AND conname='profile_status_tags_tags_v2_check') AS status_tag_check,
    (SELECT public.part2_home_live()) AS home_live
) x;
