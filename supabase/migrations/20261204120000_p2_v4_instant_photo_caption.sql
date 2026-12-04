-- v4 PART 4 add-on (operator approved 2026-12-04): optional 30-character caption on the instant photo.
-- Add-only: one nullable column and v2 functions next to the v1 ones (v1 stay untouched for rollback).
-- The caption follows the guestbook rule: no links, contacts or Instagram IDs. It lives and dies with the photo.
BEGIN;

ALTER TABLE public.part2_instant_photos ADD COLUMN caption text
  CHECK (caption IS NULL OR (
    char_length(caption) BETWEEN 1 AND 30
    AND caption !~* '(https?:|www\.|@|[0-9]{3,}|카톡|카카오|오픈채팅|인스타|instagram|insta|010)'));

CREATE FUNCTION public.part2_set_own_instant_photo_v2(actor_user_id uuid, requested_path text, requested_hours integer, requested_caption text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  previous text;
  clean_caption text := nullif(btrim(regexp_replace(coalesce(requested_caption, ''), '\s+', ' ', 'g')), '');
BEGIN
  previous := public.part2_set_own_instant_photo(actor_user_id, requested_path, requested_hours);
  UPDATE public.part2_instant_photos SET caption=clean_caption WHERE owner_user_id=actor_user_id;
  RETURN previous;
END;
$$;

CREATE FUNCTION public.part2_list_school_instant_photos_v2(viewer_user_id uuid, target_school_id uuid)
RETURNS TABLE(id uuid, object_path text, display_name text, graduation_year integer, expires_at timestamptz, mine boolean, caption text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT listed.id, listed.object_path, listed.display_name, listed.graduation_year, listed.expires_at, listed.mine, photo.caption
  FROM public.part2_list_school_instant_photos(viewer_user_id, target_school_id) listed
  JOIN public.part2_instant_photos photo ON photo.id=listed.id;
$$;

CREATE FUNCTION public.part2_admin_list_instant_photos_v2()
RETURNS TABLE(id uuid, object_path text, created_at timestamptz, expires_at timestamptz, hidden boolean, report_count integer, caption text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT id, object_path, created_at, expires_at, hidden_at IS NOT NULL, report_count, caption
  FROM public.part2_instant_photos
  WHERE hidden_at IS NOT NULL OR report_count > 0
  ORDER BY created_at DESC LIMIT 100;
$$;

REVOKE ALL ON FUNCTION public.part2_set_own_instant_photo_v2(uuid,text,integer,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_list_school_instant_photos_v2(uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.part2_admin_list_instant_photos_v2() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.part2_set_own_instant_photo_v2(uuid,text,integer,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_list_school_instant_photos_v2(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.part2_admin_list_instant_photos_v2() TO service_role;

COMMIT;
