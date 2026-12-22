-- Apply after J-41 and J-42 leave supporting document migrations.
BEGIN;

ALTER TABLE public.employee_requests
  ADD COLUMN IF NOT EXISTS leave_document_requested_at timestamptz;

CREATE OR REPLACE FUNCTION public.request_leave_supporting_document(
  p_organization_id uuid, p_request_id uuid
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  request_row public.employee_requests%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.organization_memberships AS membership
  WHERE membership.organization_id = p_organization_id AND membership.user_id = auth.uid()
    AND membership.workspace_role = 'HR' AND membership.state = 'Active'
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active HR membership required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO request_row FROM public.employee_requests AS request
  WHERE request.organization_id = p_organization_id AND request.id = p_request_id
    AND request.request_type = 'leave'
  FOR UPDATE;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF request_row.status <> 'Pending' THEN RETURN 'not_pending'; END IF;
  IF request_row.leave_document_storage_path IS NOT NULL THEN RETURN 'document_attached'; END IF;
  IF request_row.leave_document_requested_at IS NOT NULL THEN RETURN 'already_requested'; END IF;

  UPDATE public.employee_requests SET leave_document_requested_at = pg_catalog.clock_timestamp()
  WHERE organization_id = p_organization_id AND id = p_request_id;
  RETURN 'requested';
END;
$$;

CREATE OR REPLACE FUNCTION public.list_leave_document_requests(p_organization_id uuid, p_request_ids uuid[])
RETURNS TABLE (request_id uuid, requested_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT request.id, request.leave_document_requested_at
  FROM public.employee_requests AS request
  WHERE request.organization_id = p_organization_id AND request.id = ANY(p_request_ids)
    AND request.request_type = 'leave' AND request.leave_document_requested_at IS NOT NULL
    AND cardinality(p_request_ids) BETWEEN 1 AND 20
    AND EXISTS (
      SELECT 1 FROM public.organization_memberships AS membership
      WHERE membership.organization_id = request.organization_id
        AND membership.user_id = (SELECT auth.uid()) AND membership.state = 'Active'
        AND (membership.workspace_role = 'HR'
          OR (membership.workspace_role = 'Employee' AND request.requester_user_id = membership.user_id))
    );
$$;

CREATE OR REPLACE FUNCTION public.enforce_requested_leave_document_before_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.request_type = 'leave' AND OLD.status = 'Pending' AND NEW.status = 'Approved'
    AND NEW.leave_document_requested_at IS NOT NULL AND NEW.leave_document_storage_path IS NULL THEN
    RAISE EXCEPTION 'Requested supporting document is missing' USING ERRCODE = 'P0044';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_requested_leave_document_before_approval ON public.employee_requests;
CREATE TRIGGER enforce_requested_leave_document_before_approval
  BEFORE UPDATE OF status ON public.employee_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_requested_leave_document_before_approval();

REVOKE ALL ON FUNCTION public.request_leave_supporting_document(uuid, uuid),
  public.list_leave_document_requests(uuid, uuid[]),
  public.enforce_requested_leave_document_before_approval()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_leave_supporting_document(uuid, uuid),
  public.list_leave_document_requests(uuid, uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
