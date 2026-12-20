-- Migration: atomic coupon redemption and no direct client writes to interview_simulations.
--
-- 1. Coupons. The tool did "read the coupon, check the limit, insert the redemption,
--    update used_count, call add_credits" in separate calls. Parallel requests could pass a
--    max_uses limit (used_count + 1 is computed in the application), and the credit went
--    through add_credits, which records a 'purchase', adds to total_credits_purchased and pays
--    the referrer the "first purchase" bonus without any real purchase.
--    redeem_coupon() locks the coupon row, checks the rules, records the redemption, counts the
--    use and credits the user in one transaction. The credit is a 'bonus' valid for 2 months,
--    the same validity add_credits gave before. A failure rolls everything back.
-- 2. interview_simulations. A student could INSERT a row straight through the Supabase REST API
--    and then claim the "first_interview" task reward without spending a credit. Only the backend
--    (service role, which bypasses RLS) creates and updates simulations; the frontend only reads
--    them. The INSERT and UPDATE policies are dropped, like it was already done for
--    curriculum_analysis in 20261219000000. SELECT and DELETE stay as they are.
--
-- Rules followed (see 20261206000000): no DROP FUNCTION, grants in the same file, and
-- SET search_path repeated on the SECURITY DEFINER function.
-- Rollback: DROP FUNCTION public.redeem_coupon(uuid, text); and recreate the two policies:
--   CREATE POLICY "Users can insert their own simulations" ON public.interview_simulations
--     FOR INSERT WITH CHECK (auth.uid() = user_id);
--   CREATE POLICY "Users can update their own simulations" ON public.interview_simulations
--     FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Returns {"status": "ok" | "invalid" | "expired" | "limit" | "already", "credits": n}.
-- Parameters are prefixed with p_ so they do not clash with column names.
CREATE OR REPLACE FUNCTION public.redeem_coupon(p_user_id uuid, p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  c public.coupons%ROWTYPE;
  inserted_rows integer;
BEGIN
  -- Same lock order everywhere: user first, then the coupon.
  PERFORM 1 FROM public.user_profiles WHERE id = p_user_id FOR UPDATE;

  SELECT * INTO c FROM public.coupons WHERE code = p_code FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF c.expires_at IS NOT NULL AND c.expires_at < NOW() THEN
    RETURN jsonb_build_object('status', 'expired');
  END IF;

  IF c.max_uses IS NOT NULL AND c.used_count >= c.max_uses THEN
    RETURN jsonb_build_object('status', 'limit');
  END IF;

  INSERT INTO public.coupon_redemptions (coupon_code, user_id)
  VALUES (c.code, p_user_id)
  ON CONFLICT (user_id, coupon_code) DO NOTHING;

  GET DIAGNOSTICS inserted_rows = ROW_COUNT;
  IF inserted_rows = 0 THEN
    RETURN jsonb_build_object('status', 'already');
  END IF;

  UPDATE public.coupons SET used_count = used_count + 1 WHERE code = c.code;

  INSERT INTO public.credit_transactions (user_id, type, amount, description, expires_at)
  VALUES (p_user_id, 'bonus', c.credits, 'Resgate do cupom promocional: ' || c.code, NOW() + INTERVAL '2 months');

  PERFORM get_active_credits(p_user_id);

  RETURN jsonb_build_object('status', 'ok', 'credits', c.credits);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.redeem_coupon(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_coupon(uuid, text) TO service_role;

-- Simulations are created and updated only by the backend (service role).
DROP POLICY IF EXISTS "Users can insert their own simulations" ON public.interview_simulations;
DROP POLICY IF EXISTS "Users can update their own simulations" ON public.interview_simulations;
