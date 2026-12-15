-- Requires employee requests and the J-03 approval RPCs.
BEGIN;

CREATE TABLE public.reimbursement_settings (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  minimum_amount numeric NOT NULL CHECK (
    minimum_amount BETWEEN 0.01 AND 9999999999.99 AND minimum_amount = round(minimum_amount, 2)
  )
);

ALTER TABLE public.reimbursement_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reimbursement_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.reimbursement_settings TO authenticated;
CREATE POLICY reimbursement_settings_member_read ON public.reimbursement_settings
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.organization_memberships m
    WHERE m.organization_id = reimbursement_settings.organization_id
      AND m.user_id = (SELECT auth.uid()) AND m.state = 'Active'
      AND m.workspace_role IN ('HR', 'Employee')
  ));

CREATE FUNCTION public.save_reimbursement_minimum(p_organization_id uuid, p_minimum_amount numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.organization_memberships m
    WHERE m.organization_id = p_organization_id AND m.user_id = auth.uid()
      AND m.state = 'Active' AND m.workspace_role = 'HR'
    FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active HR membership required' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('reimbursement:' || p_organization_id::text, 0));
  INSERT INTO public.reimbursement_settings (organization_id, minimum_amount)
  VALUES (p_organization_id, p_minimum_amount)
  ON CONFLICT (organization_id) DO UPDATE SET minimum_amount = EXCLUDED.minimum_amount;
END;
$$;

CREATE FUNCTION public.enforce_reimbursement_minimum()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_minimum numeric;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock_shared(
    pg_catalog.hashtextextended('reimbursement:' || NEW.organization_id::text, 0));
  SELECT minimum_amount INTO v_minimum FROM public.reimbursement_settings
    WHERE organization_id = NEW.organization_id;
  IF v_minimum IS NOT NULL AND (
    NEW.details->>'currency' IS DISTINCT FROM 'PHP'
    OR coalesce((NEW.details->>'amount')::numeric, 0) < v_minimum
  ) THEN
    RAISE EXCEPTION 'Reimbursement minimum applies' USING ERRCODE = 'P0034', DETAIL = v_minimum::text;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_reimbursement_minimum BEFORE INSERT ON public.employee_requests
  FOR EACH ROW WHEN (NEW.request_type = 'reimbursement')
  EXECUTE FUNCTION public.enforce_reimbursement_minimum();

ALTER TABLE public.employee_requests ADD COLUMN decline_reason text;
GRANT SELECT (decline_reason) ON public.employee_requests TO authenticated;

CREATE FUNCTION public.require_reimbursement_decline_reason()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.decline_reason IS NULL OR NEW.decline_reason !~ '[^[:space:]]'
    OR char_length(NEW.decline_reason) > 2000 THEN
    RAISE EXCEPTION 'Enter a decline reason' USING ERRCODE = 'P0035';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER require_reimbursement_decline_reason BEFORE UPDATE OF status ON public.employee_requests
  FOR EACH ROW WHEN (NEW.request_type = 'reimbursement' AND OLD.status = 'Pending' AND NEW.status = 'Declined')
  EXECUTE FUNCTION public.require_reimbursement_decline_reason();

CREATE FUNCTION public.decline_reimbursement_request(p_organization_id uuid, p_request_id uuid, p_reason text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_status text;
  v_result text;
BEGIN
  PERFORM 1 FROM public.organization_memberships m
    WHERE m.organization_id = p_organization_id AND m.user_id = auth.uid()
      AND m.state = 'Active' AND m.workspace_role = 'HR'
    FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active HR membership required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR p_reason !~ '[^[:space:]]' OR char_length(p_reason) > 2000 THEN
    RAISE EXCEPTION 'Enter a decline reason' USING ERRCODE = 'P0035';
  END IF;

  SELECT status INTO v_status FROM public.employee_requests
    WHERE organization_id = p_organization_id AND id = p_request_id AND request_type = 'reimbursement'
    FOR UPDATE;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF v_status <> 'Pending' THEN RETURN 'already_decided'; END IF;

  UPDATE public.employee_requests SET decline_reason = trim(p_reason)
    WHERE organization_id = p_organization_id AND id = p_request_id;
  SELECT public.decide_employee_request(p_organization_id, p_request_id, 'Declined') INTO v_result;
  IF v_result IS DISTINCT FROM 'saved' THEN
    RAISE EXCEPTION 'Reimbursement decision could not be saved';
  END IF;
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.save_reimbursement_minimum(uuid, numeric),
  public.decline_reimbursement_request(uuid, uuid, text),
  public.enforce_reimbursement_minimum(), public.require_reimbursement_decline_reason()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_reimbursement_minimum(uuid, numeric),
  public.decline_reimbursement_request(uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
