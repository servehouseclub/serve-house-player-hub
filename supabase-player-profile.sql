-- Serve House Player Hub: player self-service profile editing + avatar storage
-- Run once in Supabase SQL Editor as project owner.

-- Ensure profile fields exist (avatar_url is already part of the current schema).
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS avatar_url text;

-- A player can only edit the profile linked to their own authenticated account.
-- The same-name check is case-insensitive and ignores the current player's own row.
CREATE OR REPLACE FUNCTION public.sh_update_my_profile(
  p_full_name text,
  p_avatar_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_player_id uuid;
  v_name text := btrim(p_full_name);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Login required';
  END IF;

  IF v_name IS NULL OR v_name = '' THEN
    RAISE EXCEPTION 'Nama pemain wajib diisi';
  END IF;

  IF char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Nama maksimal 80 karakter';
  END IF;

  SELECT pc.player_id INTO v_player_id
  FROM public.player_claims pc
  WHERE pc.user_id = v_user_id;

  IF v_player_id IS NULL THEN
    RAISE EXCEPTION 'Akun ini belum memiliki profil pemain';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.players p
    WHERE p.id <> v_player_id
      AND lower(btrim(coalesce(nullif(p.display_name, ''), p.full_name))) = lower(v_name)
  ) THEN
    RAISE EXCEPTION 'Nama pemain sudah digunakan. Gunakan nama lain.';
  END IF;

  UPDATE public.players
  SET full_name = v_name,
      display_name = v_name,
      avatar_url = p_avatar_url
  WHERE id = v_player_id;

  RETURN jsonb_build_object('success', true, 'player_id', v_player_id,
                            'full_name', v_name, 'avatar_url', p_avatar_url);
END;
$function$;

REVOKE ALL ON FUNCTION public.sh_update_my_profile(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sh_update_my_profile(text, text) TO authenticated;

-- Public bucket: avatars must be visible to everyone on public standings.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('player-avatars', 'player-avatars', true, 3145728,
        ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 3145728,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Player avatars are publicly readable" ON storage.objects;
CREATE POLICY "Player avatars are publicly readable"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'player-avatars');

DROP POLICY IF EXISTS "Players upload own avatar" ON storage.objects;
CREATE POLICY "Players upload own avatar"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'player-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Players update own avatar" ON storage.objects;
CREATE POLICY "Players update own avatar"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'player-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'player-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Players delete own avatar" ON storage.objects;
CREATE POLICY "Players delete own avatar"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'player-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
