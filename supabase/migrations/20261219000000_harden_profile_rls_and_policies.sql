-- Migration: harden user_profiles writes, permissive INSERT policies,
-- SECURITY DEFINER search_path and the curriculum-files bucket.
--
-- Why, item by item (audit of the last definition of each object):
--
-- 1. check_user_profile_update (20260523040000) only blocks role and the three
--    credit columns. The "Users can update own profile" policy has no column
--    limit and no WITH CHECK, so a logged-in user can PATCH their own row through
--    PostgREST and set subscription_status/subscription_tier ('premium'),
--    referred_by (including their own id, which pays them the referral bonus on
--    their first credit use), referral_code, email (the referral dedupe key) and
--    the BYOK ciphertext columns. The front only writes profile fields
--    (Perfil.tsx, avatar-upload.tsx) and the API writes everything else with the
--    service role, so these columns are now admin/service only.
--    "Users can insert own profile" accepted any role/credits; profiles are
--    created by handle_new_user (SECURITY DEFINER) and nobody inserts from the
--    client, so the policy is dropped (it allowed self-insert as admin when a
--    profile row was deleted but the auth user remained).
-- 2. WITH CHECK (true) without TO: admin_audit_logs (only the API writes, with
--    the service role, which bypasses RLS) and analysis_screenshots (no writer
--    in front, api or scripts) are dropped. feedbacks stays public (the
--    /feedback page and ReviewModal insert as anon or authenticated) but can
--    only create pending rows without a source (Jotform goes through the API).
-- 3. SECURITY DEFINER functions without search_path get search_path = public,
--    pg_temp. Bodies reference tables unqualified, so '' would break them.
-- 4. curriculum-files: any authenticated user could read and upload every
--    resume in the bucket. Only the API (service role) touches it, so the two
--    client policies are dropped. The analysis-screenshots bucket policies
--    (anon upload, anyone reads) have no user either and are dropped too.
--
-- Idempotent: CREATE OR REPLACE, DROP ... IF EXISTS, ALTER FUNCTION guarded by
-- to_regprocedure. Safe to run twice.

-- ---------------------------------------------------------------------------
-- 1. user_profiles: protected columns + INSERT policy
-- ---------------------------------------------------------------------------

-- Stays SECURITY INVOKER on purpose: the bypass relies on current_user being
-- the owner inside SECURITY DEFINER credit functions and on auth.role() being
-- 'service_role' for the API.
CREATE OR REPLACE FUNCTION public.check_user_profile_update()
RETURNS TRIGGER AS $$
BEGIN
  IF (
    OLD.role IS DISTINCT FROM NEW.role OR
    OLD.credits IS DISTINCT FROM NEW.credits OR
    OLD.total_credits_used IS DISTINCT FROM NEW.total_credits_used OR
    OLD.total_credits_purchased IS DISTINCT FROM NEW.total_credits_purchased OR
    OLD.subscription_status IS DISTINCT FROM NEW.subscription_status OR
    OLD.subscription_tier IS DISTINCT FROM NEW.subscription_tier OR
    OLD.referral_code IS DISTINCT FROM NEW.referral_code OR
    OLD.referred_by IS DISTINCT FROM NEW.referred_by OR
    OLD.email IS DISTINCT FROM NEW.email OR
    OLD.encrypted_gemini_key IS DISTINCT FROM NEW.encrypted_gemini_key OR
    OLD.gemini_key_iv IS DISTINCT FROM NEW.gemini_key_iv OR
    OLD.gemini_key_tag IS DISTINCT FROM NEW.gemini_key_tag OR
    OLD.encrypted_openai_key IS DISTINCT FROM NEW.encrypted_openai_key OR
    OLD.openai_key_iv IS DISTINCT FROM NEW.openai_key_iv OR
    OLD.openai_key_tag IS DISTINCT FROM NEW.openai_key_tag
  ) THEN
    -- Bypass for the owner (SECURITY DEFINER functions, migrations) and for any
    -- non-authenticated JWT role (service_role used by the API).
    IF current_user <> 'postgres' AND auth.role() = 'authenticated' THEN
      IF NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Não autorizado a alterar cargo, créditos, assinatura, indicação, e-mail ou chaves diretamente.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_profile_security ON public.user_profiles;
CREATE TRIGGER enforce_profile_security
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.check_user_profile_update();

-- Same rule as before, now explicit: only the row owner, and the row must stay theirs.
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.user_profiles;

-- ---------------------------------------------------------------------------
-- 2. WITH CHECK (true) policies
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Service role can insert audit logs" ON public.admin_audit_logs;

DROP POLICY IF EXISTS "System can create screenshots" ON public.analysis_screenshots;

DROP POLICY IF EXISTS "Anyone can submit feedback" ON public.feedbacks;
CREATE POLICY "Anyone can submit feedback" ON public.feedbacks
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending' AND source IS NULL);

-- ---------------------------------------------------------------------------
-- 3. search_path on SECURITY DEFINER functions
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.is_admin(uuid)',
    'public.is_admin_or_moderator(uuid)',
    'public.handle_new_user()',
    'public.get_active_credits(uuid)',
    'public.consume_credits(uuid, integer, text)',
    'public.add_credits(uuid, integer, text, text)',
    'public.reward_referrer_bonus(uuid, uuid, integer, text)',
    'public.check_and_trigger_referral_signup_bonus(uuid)'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', fn);
    ELSE
      RAISE NOTICE 'Function % not found, skipped', fn;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Storage: curriculum-files and analysis-screenshots
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can upload curriculum files" ON storage.objects;
DROP POLICY IF EXISTS "Users can view own curriculum files" ON storage.objects;
DROP POLICY IF EXISTS "System can upload screenshots" ON storage.objects;
DROP POLICY IF EXISTS "Users can view screenshots" ON storage.objects;

-- ---------------------------------------------------------------------------
-- ROLLBACK (run by hand only if something breaks)
-- ---------------------------------------------------------------------------
-- -- 1. old trigger body (only role and credit columns)
-- CREATE OR REPLACE FUNCTION public.check_user_profile_update()
-- RETURNS TRIGGER AS $$
-- BEGIN
--   IF (OLD.role IS DISTINCT FROM NEW.role OR OLD.credits IS DISTINCT FROM NEW.credits OR OLD.total_credits_used IS DISTINCT FROM NEW.total_credits_used OR OLD.total_credits_purchased IS DISTINCT FROM NEW.total_credits_purchased) THEN
--     IF current_user <> 'postgres' AND auth.role() = 'authenticated' THEN
--       IF NOT public.is_admin(auth.uid()) THEN
--         RAISE EXCEPTION 'Não autorizado a alterar cargo ou créditos diretamente.';
--       END IF;
--     END IF;
--   END IF;
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql;
-- DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
-- CREATE POLICY "Users can update own profile" ON public.user_profiles FOR UPDATE USING (auth.uid() = id);
-- CREATE POLICY "Users can insert own profile" ON public.user_profiles FOR INSERT WITH CHECK (auth.uid() = id);
--
-- -- 2.
-- CREATE POLICY "Service role can insert audit logs" ON public.admin_audit_logs FOR INSERT WITH CHECK (true);
-- CREATE POLICY "System can create screenshots" ON public.analysis_screenshots FOR INSERT WITH CHECK (true);
-- DROP POLICY IF EXISTS "Anyone can submit feedback" ON public.feedbacks;
-- CREATE POLICY "Anyone can submit feedback" ON public.feedbacks FOR INSERT WITH CHECK (true);
--
-- -- 3.
-- ALTER FUNCTION public.is_admin(uuid) RESET search_path;
-- ALTER FUNCTION public.is_admin_or_moderator(uuid) RESET search_path;
-- ALTER FUNCTION public.handle_new_user() RESET search_path;
-- ALTER FUNCTION public.get_active_credits(uuid) RESET search_path;
-- ALTER FUNCTION public.consume_credits(uuid, integer, text) RESET search_path;
-- ALTER FUNCTION public.add_credits(uuid, integer, text, text) RESET search_path;
-- ALTER FUNCTION public.reward_referrer_bonus(uuid, uuid, integer, text) RESET search_path;
-- ALTER FUNCTION public.check_and_trigger_referral_signup_bonus(uuid) RESET search_path;
--
-- -- 4.
-- CREATE POLICY "Users can upload curriculum files" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'curriculum-files' AND auth.role() = 'authenticated');
-- CREATE POLICY "Users can view own curriculum files" ON storage.objects FOR SELECT USING (bucket_id = 'curriculum-files' AND auth.role() = 'authenticated');
-- CREATE POLICY "System can upload screenshots" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'analysis-screenshots');
-- CREATE POLICY "Users can view screenshots" ON storage.objects FOR SELECT USING (bucket_id = 'analysis-screenshots');
