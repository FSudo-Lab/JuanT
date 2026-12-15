-- Apply after j-33-reimbursements.sql. Existing minimums become PHP minimums.
BEGIN;

ALTER TABLE public.reimbursement_settings
  ADD COLUMN currency text NOT NULL DEFAULT 'PHP' CHECK (currency IN ('PHP', 'USD', 'EUR', 'SGD', 'AUD')),
  DROP CONSTRAINT reimbursement_settings_pkey,
  ADD PRIMARY KEY (organization_id, currency);

DROP FUNCTION public.save_reimbursement_minimum(uuid, numeric);

CREATE FUNCTION public.save_reimbursement_minimums(p_organization_id uuid, p_changes jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.organization_memberships m
    WHERE m.organization_id = p_organization_id AND m.user_id = auth.uid()
      AND m.state = 'Active' AND m.workspace_role = 'HR'
    FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active HR membership required' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_changes) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid reimbursement settings' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_each(p_changes) AS change
    WHERE change.key NOT IN ('PHP', 'USD', 'EUR', 'SGD', 'AUD')
      OR jsonb_typeof(change.value) NOT IN ('number', 'null')
  ) THEN
    RAISE EXCEPTION 'Invalid currency or amount' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('reimbursement:' || p_organization_id::text, 0));
  DELETE FROM public.reimbursement_settings s
    USING jsonb_each(p_changes) AS change
    WHERE s.organization_id = p_organization_id AND s.currency = change.key
      AND change.value = 'null'::jsonb;

  INSERT INTO public.reimbursement_settings (organization_id, currency, minimum_amount)
    SELECT p_organization_id, change.key, change.value::numeric
    FROM jsonb_each(p_changes) AS change
    WHERE jsonb_typeof(change.value) = 'number'
  ON CONFLICT (organization_id, currency) DO UPDATE SET minimum_amount = EXCLUDED.minimum_amount;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_reimbursement_minimum()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_minimum numeric;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock_shared(
    pg_catalog.hashtextextended('reimbursement:' || NEW.organization_id::text, 0));
  SELECT minimum_amount INTO v_minimum FROM public.reimbursement_settings
    WHERE organization_id = NEW.organization_id AND currency = NEW.details->>'currency';
  IF v_minimum IS NOT NULL AND coalesce((NEW.details->>'amount')::numeric, 0) < v_minimum THEN
    RAISE EXCEPTION 'Reimbursement minimum applies' USING ERRCODE = 'P0034', DETAIL = v_minimum::text;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.save_reimbursement_minimums(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_reimbursement_minimums(uuid, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
