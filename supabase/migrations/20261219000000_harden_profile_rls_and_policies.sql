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
-- 5-8. Same class of hole in other tables (see each section): agency creators
--    approving/verifying themselves, review authors approving their own
--    review, analysis owners rewriting user_id/email/status or inserting fake
--    analyses, and any logged-in user uploading to agency-logos.
--
-- 9. user_tasks / referral_invites had FOR ALL policies: a student could delete
--    their claimed task row and claim the reward again (claim_task_reward),
--    or insert an invite already 'registered'. Only the API writes them.
--
-- Idempotent: CREATE OR REPLACE, DROP ... IF EXISTS, ALTER FUNCTION guarded by
-- to_regprocedure. Safe to run twice. All or nothing: wrapped in a transaction.
--
-- Apply ONLY through the SQL Editor, then mark it applied with
-- `supabase migration repair --status applied 20261219000000`.
-- Never `supabase db push` on this project: it can re-run the baseline.

BEGIN;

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

-- Client inserts (anon or authenticated) always become 'pending' without a
-- source. A BEFORE trigger sets them, so the public form keeps working even if
-- production has no default on feedbacks.status. The API (service role) keeps
-- its own status/source (Jotform).
CREATE OR REPLACE FUNCTION public.check_feedback_insert()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user <> 'postgres' AND auth.role() IN ('anon', 'authenticated') THEN
    NEW.status := 'pending';
    NEW.source := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_feedback_insert ON public.feedbacks;
CREATE TRIGGER enforce_feedback_insert
  BEFORE INSERT ON public.feedbacks
  FOR EACH ROW EXECUTE FUNCTION public.check_feedback_insert();

DROP POLICY IF EXISTS "Anyone can submit feedback" ON public.feedbacks;
CREATE POLICY "Anyone can submit feedback" ON public.feedbacks
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND source IS NULL
    -- The front has no maxLength today; these limits are far above real use
    -- and only stop anonymous bulk payloads.
    AND char_length(email) <= 320
    AND (comment IS NULL OR char_length(comment) <= 5000)
  );

-- ---------------------------------------------------------------------------
-- 3. search_path on SECURITY DEFINER functions
-- ---------------------------------------------------------------------------
-- `extensions` is included because on Supabase uuid-ossp/pgcrypto live there;
-- a production body of handle_new_user that calls them unqualified keeps working.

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
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions, pg_temp', fn);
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
-- 5. agencies: creators cannot approve or verify themselves
-- ---------------------------------------------------------------------------
-- Moderation is done by admins/moderators from the client
-- (src/pages/admin/ModeracaoAgencias.tsx), so they keep full access, matching
-- the "Admins can manage all agencies" policy. Students insert with
-- status 'pending' (AddAgencyModal, CadastroAgencia); the trigger forces the
-- moderation columns on insert and blocks changing them on update.
-- rating/total_reviews may change when called from update_agency_rating
-- (a nested trigger, recomputed from approved reviews), never directly.

CREATE OR REPLACE FUNCTION public.check_agency_write()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user = 'postgres' OR auth.role() IS DISTINCT FROM 'authenticated'
     OR public.is_admin_or_moderator(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.is_verified := false;
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
    NEW.rating := 0;
    NEW.total_reviews := 0;
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status OR
     OLD.is_verified IS DISTINCT FROM NEW.is_verified OR
     OLD.verified_by IS DISTINCT FROM NEW.verified_by OR
     OLD.verified_at IS DISTINCT FROM NEW.verified_at OR
     OLD.created_by IS DISTINCT FROM NEW.created_by OR
     (pg_trigger_depth() = 1 AND (
       OLD.rating IS DISTINCT FROM NEW.rating OR
       OLD.total_reviews IS DISTINCT FROM NEW.total_reviews))
  THEN
    RAISE EXCEPTION 'Não autorizado a aprovar, verificar ou alterar a nota da agência.';
  END IF;

  -- Public data of an approved agency changed by its creator: back to moderation.
  IF OLD.status = 'approved' AND (
     OLD.name IS DISTINCT FROM NEW.name OR
     OLD.description IS DISTINCT FROM NEW.description OR
     OLD.email IS DISTINCT FROM NEW.email OR
     OLD.phone IS DISTINCT FROM NEW.phone OR
     OLD.website IS DISTINCT FROM NEW.website OR
     OLD.instagram IS DISTINCT FROM NEW.instagram OR
     OLD.address IS DISTINCT FROM NEW.address OR
     OLD.city IS DISTINCT FROM NEW.city OR
     OLD.state IS DISTINCT FROM NEW.state OR
     OLD.logo_url IS DISTINCT FROM NEW.logo_url)
  THEN
    NEW.status := 'pending';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_agency_security ON public.agencies;
CREATE TRIGGER enforce_agency_security
  BEFORE INSERT OR UPDATE ON public.agencies
  FOR EACH ROW EXECUTE FUNCTION public.check_agency_write();

DROP POLICY IF EXISTS "Authenticated users can create agencies" ON public.agencies;
CREATE POLICY "Authenticated users can create agencies" ON public.agencies
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Users can update own agencies" ON public.agencies;
CREATE POLICY "Users can update own agencies" ON public.agencies
  FOR UPDATE TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

-- ---------------------------------------------------------------------------
-- 6. agency_reviews: authors cannot approve their own review
-- ---------------------------------------------------------------------------
-- AgencyReviewModal inserts with status 'pending'; the API (service role)
-- also inserts pending. Moderators approve from ModeracaoAgencias. For other
-- users: insert is forced to pending, moderation columns and ownership cannot
-- change, and editing the content sends the review back to moderation.

CREATE OR REPLACE FUNCTION public.check_agency_review_write()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user = 'postgres' OR auth.role() IS DISTINCT FROM 'authenticated'
     OR public.is_admin_or_moderator(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.is_moderated := false;
    NEW.moderated_by := NULL;
    NEW.moderated_at := NULL;
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status OR
     OLD.is_moderated IS DISTINCT FROM NEW.is_moderated OR
     OLD.moderated_by IS DISTINCT FROM NEW.moderated_by OR
     OLD.moderated_at IS DISTINCT FROM NEW.moderated_at OR
     OLD.user_id IS DISTINCT FROM NEW.user_id OR
     OLD.agency_id IS DISTINCT FROM NEW.agency_id
  THEN
    RAISE EXCEPTION 'Não autorizado a moderar ou transferir a avaliação.';
  END IF;

  IF OLD.rating IS DISTINCT FROM NEW.rating OR
     OLD.comment IS DISTINCT FROM NEW.comment OR
     OLD.justification IS DISTINCT FROM NEW.justification OR
     OLD.title IS DISTINCT FROM NEW.title
  THEN
    NEW.status := 'pending';
    NEW.is_moderated := false;
    NEW.moderated_by := NULL;
    NEW.moderated_at := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_agency_review_security ON public.agency_reviews;
CREATE TRIGGER enforce_agency_review_security
  BEFORE INSERT OR UPDATE ON public.agency_reviews
  FOR EACH ROW EXECUTE FUNCTION public.check_agency_review_write();

DROP POLICY IF EXISTS "Users can update own reviews" ON public.agency_reviews;
CREATE POLICY "Users can update own reviews" ON public.agency_reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 7. curriculum_analysis: owner may only rename
-- ---------------------------------------------------------------------------
-- The only client write is the title (ResultadoCurriculo.tsx updates `name`).
-- Analyses are created by the API with the service role, so the client
-- INSERT policy is dropped: it let a user insert a fake analysis (any e-mail,
-- or user_id NULL) and claim the "first_analysis" task reward.
-- The trigger compares the whole row minus `name`, so new columns are
-- protected by default.

CREATE OR REPLACE FUNCTION public.check_curriculum_analysis_update()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user = 'postgres' OR auth.role() IS DISTINCT FROM 'authenticated' THEN
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - 'name') IS DISTINCT FROM (to_jsonb(OLD) - 'name') THEN
    RAISE EXCEPTION 'Só é permitido alterar o título da análise.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_curriculum_analysis_security ON public.curriculum_analysis;
CREATE TRIGGER enforce_curriculum_analysis_security
  BEFORE UPDATE ON public.curriculum_analysis
  FOR EACH ROW EXECUTE FUNCTION public.check_curriculum_analysis_update();

DROP POLICY IF EXISTS "Users can update own analyses" ON public.curriculum_analysis;
CREATE POLICY "Users can update own analyses" ON public.curriculum_analysis
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR auth.email() = email)
  WITH CHECK (auth.uid() = user_id OR auth.email() = email);

DROP POLICY IF EXISTS "Users can create analyses" ON public.curriculum_analysis;

-- ---------------------------------------------------------------------------
-- 8. Storage agency-logos: only admins/moderators upload
-- ---------------------------------------------------------------------------
-- The only client upload is EditAgencyModal (upsert: false), opened from the
-- admin moderation page. Public read stays.

DROP POLICY IF EXISTS "Users can upload agency logos" ON storage.objects;
CREATE POLICY "Users can upload agency logos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'agency-logos' AND
    public.is_admin_or_moderator(auth.uid())
  );

-- ---------------------------------------------------------------------------
-- 9. user_tasks and referral_invites: read-only for the owner
-- ---------------------------------------------------------------------------
-- The front never touches these tables; the API writes them with the service
-- role (claim_task_reward, list_available_tasks, invite_friend, referral routes).

DROP POLICY IF EXISTS "Users can manage their own tasks" ON public.user_tasks;
DROP POLICY IF EXISTS "Users can view their own tasks" ON public.user_tasks;
CREATE POLICY "Users can view their own tasks" ON public.user_tasks
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can manage their own referral invites" ON public.referral_invites;
DROP POLICY IF EXISTS "Users can view their own referral invites" ON public.referral_invites;
CREATE POLICY "Users can view their own referral invites" ON public.referral_invites
  FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id);

-- ---------------------------------------------------------------------------
-- 10. Policies found only in production (pre-check of 2026-12-20)
-- ---------------------------------------------------------------------------
-- feedbacks: the open insert policy in production has another name, and a read
-- policy let any anonymous visitor read every row (e-mails included). The
-- client never reads its own feedback; admins keep their own SELECT policy.
DROP POLICY IF EXISTS "Anyone can insert feedback" ON public.feedbacks;
DROP POLICY IF EXISTS "Users can read their own feedback" ON public.feedbacks;

-- user-avatars: any logged-in user could overwrite or delete any avatar. The
-- front uploads "<uid>-<timestamp>.<ext>" at the bucket root.
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete avatars" ON storage.objects;

DROP POLICY IF EXISTS "Users can upload own avatar file" ON storage.objects;
CREATE POLICY "Users can upload own avatar file" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'user-avatars' AND name LIKE auth.uid()::text || '-%');
DROP POLICY IF EXISTS "Users can update own avatar file" ON storage.objects;
CREATE POLICY "Users can update own avatar file" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'user-avatars' AND name LIKE auth.uid()::text || '-%');
DROP POLICY IF EXISTS "Users can delete own avatar file" ON storage.objects;
CREATE POLICY "Users can delete own avatar file" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'user-avatars' AND name LIKE auth.uid()::text || '-%');

COMMIT;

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
-- DROP TRIGGER IF EXISTS enforce_feedback_insert ON public.feedbacks;
-- DROP FUNCTION IF EXISTS public.check_feedback_insert();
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
--
-- -- 5.
-- DROP TRIGGER IF EXISTS enforce_agency_security ON public.agencies;
-- DROP FUNCTION IF EXISTS public.check_agency_write();
-- DROP POLICY IF EXISTS "Authenticated users can create agencies" ON public.agencies;
-- CREATE POLICY "Authenticated users can create agencies" ON public.agencies FOR INSERT WITH CHECK (auth.role() = 'authenticated');
-- DROP POLICY IF EXISTS "Users can update own agencies" ON public.agencies;
-- CREATE POLICY "Users can update own agencies" ON public.agencies FOR UPDATE USING (auth.uid() = created_by);
--
-- -- 6.
-- DROP TRIGGER IF EXISTS enforce_agency_review_security ON public.agency_reviews;
-- DROP FUNCTION IF EXISTS public.check_agency_review_write();
-- DROP POLICY IF EXISTS "Users can update own reviews" ON public.agency_reviews;
-- CREATE POLICY "Users can update own reviews" ON public.agency_reviews FOR UPDATE USING (auth.uid() = user_id);
--
-- -- 7.
-- DROP TRIGGER IF EXISTS enforce_curriculum_analysis_security ON public.curriculum_analysis;
-- DROP FUNCTION IF EXISTS public.check_curriculum_analysis_update();
-- DROP POLICY IF EXISTS "Users can update own analyses" ON public.curriculum_analysis;
-- CREATE POLICY "Users can update own analyses" ON public.curriculum_analysis FOR UPDATE USING (auth.uid() = user_id OR auth.email() = email);
-- CREATE POLICY "Users can create analyses" ON public.curriculum_analysis FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
--
-- -- 8.
-- DROP POLICY IF EXISTS "Users can upload agency logos" ON storage.objects;
-- CREATE POLICY "Users can upload agency logos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'agency-logos' AND auth.role() = 'authenticated');
--
-- -- 9.
-- DROP POLICY IF EXISTS "Users can view their own tasks" ON public.user_tasks;
-- CREATE POLICY "Users can manage their own tasks" ON public.user_tasks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
-- DROP POLICY IF EXISTS "Users can view their own referral invites" ON public.referral_invites;
-- CREATE POLICY "Users can manage their own referral invites" ON public.referral_invites FOR ALL USING (auth.uid() = referrer_id) WITH CHECK (auth.uid() = referrer_id);
--
-- -- 10.
-- CREATE POLICY "Anyone can insert feedback" ON public.feedbacks FOR INSERT WITH CHECK (true);
-- CREATE POLICY "Users can read their own feedback" ON public.feedbacks FOR SELECT USING ((auth.jwt() ->> 'email') = email OR auth.role() = 'anon');
-- DROP POLICY IF EXISTS "Users can upload own avatar file" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can update own avatar file" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can delete own avatar file" ON storage.objects;
-- CREATE POLICY "Authenticated users can upload avatars" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'user-avatars' AND auth.role() = 'authenticated');
-- CREATE POLICY "Authenticated users can update avatars" ON storage.objects FOR UPDATE USING (bucket_id = 'user-avatars' AND auth.role() = 'authenticated');
-- CREATE POLICY "Authenticated users can delete avatars" ON storage.objects FOR DELETE USING (bucket_id = 'user-avatars' AND auth.role() = 'authenticated');
