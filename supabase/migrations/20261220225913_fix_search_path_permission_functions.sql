-- Migration: pin search_path on the three permission helper functions.
--
-- has_permission(text), has_role(app_role) and is_moderator_or_admin() are SECURITY DEFINER
-- (they run with the owner's privileges) and had no search_path. 20261219000000 pinned the
-- other SECURITY DEFINER functions but never listed these three, which come from
-- 20260524235900_sync_schema_drift.sql. Without a fixed search_path, an object with the same
-- name created in a schema earlier in the path could be picked up instead of the real one.
--
-- Their bodies already write public.user_roles, public.role_permissions and auth.uid() with
-- the schema name, and app_role lives in public, so the same setting used by the other
-- functions is enough. Nothing changes in behavior, and no policy or function uses them today.
--
-- Only ALTER FUNCTION: the body, the owner and the grants stay as they are.
-- Rollback: ALTER FUNCTION <function> RESET search_path; for each function below.

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.has_permission(text)',
    'public.has_role(public.app_role)',
    'public.is_moderator_or_admin()'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions, pg_temp', fn);
    ELSE
      RAISE NOTICE 'Function % not found, skipped', fn;
    END IF;
  END LOOP;
END $$;
