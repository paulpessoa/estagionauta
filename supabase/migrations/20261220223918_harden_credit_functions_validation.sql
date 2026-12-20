-- Migration: validate inputs of the credit functions and make the Stripe payment id unique.
--
-- Found by an independent review of 20261220211305 and 20261220222309. Nothing here changes
-- the credit rules; it makes bad inputs fail loudly instead of corrupting a balance.
-- Only the backend (service role) calls these functions, always with fixed amounts, so none of
-- this was reachable from the outside. It is defense in depth.
--
-- 1. amount must be a positive integer in consume_credits, add_credits, reward_referrer_bonus
--    and claim_task_reward. Before: consume_credits(u, 0) paid the referrer a signup bonus,
--    a negative usage ADDED credits to the FIFO balance, and reward_referrer_bonus(.., NULL, ..)
--    paid up to 15 credits because LEAST() ignores NULL.
-- 2. The user's profile row must exist. PERFORM ... FOR UPDATE finds nothing for a user without a
--    profile, so no lock was taken and the function carried on without any protection.
--    The functions now stop with an error. reward_referrer_bonus only skips a referrer without
--    a profile, so it never aborts the invited user's own action.
-- 3. A coupon with credits <= 0 is treated as invalid.
-- 4. A unique partial index on credit_transactions.stripe_payment_intent_id: the lock on the
--    user row already serializes retries of one payment, the index also covers the same payment
--    id arriving for two different users. add_credits also treats '' as "no payment id".
--    (75 rows, 0 duplicates and 0 empty ids when this was written, so the index builds at once.)
--
-- Rules followed: only CREATE OR REPLACE with the same signatures (grants stay), SET search_path
-- repeated, no DROP FUNCTION.
-- Rollback: re-apply the bodies from 20261220211305 and 20261220222309, and
-- DROP INDEX public.credit_transactions_stripe_payment_intent_uidx;

CREATE UNIQUE INDEX IF NOT EXISTS credit_transactions_stripe_payment_intent_uidx
  ON public.credit_transactions (stripe_payment_intent_id)
  WHERE stripe_payment_intent_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.consume_credits(user_uuid uuid, amount integer, description text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  current_active_credits integer;
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'amount must be a positive integer';
  END IF;

  PERFORM 1 FROM public.user_profiles WHERE id = user_uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found: %', user_uuid;
  END IF;

  current_active_credits := get_active_credits(user_uuid);

  IF current_active_credits < amount THEN
    RETURN FALSE;
  END IF;

  INSERT INTO credit_transactions (user_id, type, amount, description)
  VALUES (user_uuid, 'usage', amount, description);

  PERFORM get_active_credits(user_uuid);

  UPDATE user_profiles
  SET total_credits_used = total_credits_used + amount
  WHERE id = user_uuid;

  -- Trigger signup referral reward check for the referrer
  PERFORM check_and_trigger_referral_signup_bonus(user_uuid);

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_credits(user_uuid uuid, amount integer, description text, stripe_payment_intent_id text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  ref_by_id uuid;
  has_purchased_before boolean;
  user_email text;
  payment_ref text := NULLIF(BTRIM(stripe_payment_intent_id), '');
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'amount must be a positive integer';
  END IF;

  PERFORM 1 FROM public.user_profiles WHERE id = user_uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found: %', user_uuid;
  END IF;

  -- Check for duplicate processing of the same Stripe payment
  IF payment_ref IS NOT NULL AND EXISTS (
    SELECT 1 FROM credit_transactions WHERE credit_transactions.stripe_payment_intent_id = payment_ref
  ) THEN
    -- Already processed, return immediately to ensure idempotency
    RETURN;
  END IF;

  -- Check if they purchased before
  SELECT (total_credits_purchased > 0), email INTO has_purchased_before, user_email
  FROM user_profiles WHERE id = user_uuid;

  -- Insert the purchase transaction (with 2 months expiration)
  INSERT INTO credit_transactions (user_id, type, amount, description, stripe_payment_intent_id, expires_at)
  VALUES (user_uuid, 'purchase', amount, description, payment_ref, NOW() + INTERVAL '2 months');

  PERFORM get_active_credits(user_uuid);

  UPDATE user_profiles
  SET total_credits_purchased = total_credits_purchased + amount
  WHERE id = user_uuid;

  -- If they have a referrer and this is their first purchase, reward the referrer!
  IF NOT has_purchased_before THEN
    SELECT referred_by INTO ref_by_id FROM user_profiles WHERE id = user_uuid;
    IF ref_by_id IS NOT NULL THEN
      -- Reward 5 credits (subject to 15 credits limit)
      PERFORM reward_referrer_bonus(ref_by_id, user_uuid, 5, 'Bônus: Primeira compra do indicado ' || user_email);

      -- Update invite status to active
      UPDATE public.referral_invites
      SET status = 'active', updated_at = NOW()
      WHERE referrer_id = ref_by_id AND email = user_email;
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.reward_referrer_bonus(referrer_uuid uuid, invited_uuid uuid, reward_amount integer, reward_description text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  total_earned integer;
  adjusted_amount integer;
BEGIN
  IF reward_amount IS NULL OR reward_amount <= 0 THEN
    RAISE EXCEPTION 'reward_amount must be a positive integer';
  END IF;

  PERFORM 1 FROM public.user_profiles WHERE id = referrer_uuid FOR UPDATE;
  IF NOT FOUND THEN
    -- A referrer without a profile gets nothing, and must not break the invited user's action.
    RETURN;
  END IF;

  -- Get total referral bonus credits already earned by this referrer (both registration and first purchase rewards)
  SELECT COALESCE(SUM(amount), 0) INTO total_earned
  FROM public.credit_transactions
  WHERE user_id = referrer_uuid
    AND type = 'bonus'
    AND (description LIKE 'Indicação de amigo:%' OR description LIKE 'Bônus: Primeira compra do indicado%');

  IF total_earned >= 15 THEN
    RETURN;
  END IF;

  adjusted_amount := LEAST(reward_amount, 15 - total_earned);

  IF adjusted_amount > 0 THEN
    INSERT INTO public.credit_transactions (user_id, type, amount, description)
    VALUES (referrer_uuid, 'bonus', adjusted_amount, reward_description);

    -- Recalculate referrer balance cache
    PERFORM get_active_credits(referrer_uuid);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_task_reward(p_user_id uuid, p_task_key text, p_amount integer, p_description text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  claimed_rows integer;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'p_amount must be a positive integer';
  END IF;

  PERFORM 1 FROM public.user_profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found: %', p_user_id;
  END IF;

  INSERT INTO public.user_tasks (user_id, task_key, completed, claimed, completed_at, claimed_at)
  VALUES (p_user_id, p_task_key, TRUE, TRUE, NOW(), NOW())
  ON CONFLICT (user_id, task_key) DO UPDATE
    SET completed = TRUE,
        claimed = TRUE,
        completed_at = COALESCE(public.user_tasks.completed_at, NOW()),
        claimed_at = NOW()
    WHERE public.user_tasks.claimed = FALSE;

  GET DIAGNOSTICS claimed_rows = ROW_COUNT;
  IF claimed_rows = 0 THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.credit_transactions (user_id, type, amount, description, expires_at)
  VALUES (p_user_id, 'bonus', p_amount, p_description, NOW() + INTERVAL '2 months');

  PERFORM get_active_credits(p_user_id);

  RETURN TRUE;
END;
$$;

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
  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found: %', p_user_id;
  END IF;

  SELECT * INTO c FROM public.coupons WHERE code = p_code FOR UPDATE;
  IF NOT FOUND OR c.credits IS NULL OR c.credits <= 0 THEN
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
