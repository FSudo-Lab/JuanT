-- J-31: The existing submission RPC retains its grants and accepts a validated shift snapshot.
BEGIN;

CREATE OR REPLACE FUNCTION public.submit_employee_request(p_organization_id uuid, p_request_type text, p_details jsonb, p_submission_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_employee uuid;
  v_id uuid;
  v_existing public.employee_requests%ROWTYPE;
  v_required text[];
  v_allowed text[];
  v_key text;
  v_schedule_date date;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Sign in before submitting a request' USING ERRCODE = '42501';
  END IF;
  IF p_submission_id IS NULL THEN
    RAISE EXCEPTION 'Submission identity required' USING ERRCODE = '22023';
  END IF;

  -- Locks keep membership and employee association stable during submission.
  PERFORM 1 FROM public.organization_memberships m
    WHERE m.organization_id = p_organization_id AND m.user_id = v_user
      AND m.workspace_role = 'Employee' AND m.state = 'Active'
    FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active employee membership required' USING ERRCODE = '42501';
  END IF;
  SELECT e.id INTO v_employee FROM public.employees e
    WHERE e.organization_id = p_organization_id AND e.membership_user_id = v_user
    FOR SHARE;

  IF p_details IS NULL OR jsonb_typeof(p_details) <> 'object'
    OR octet_length(p_details::text) > 16384 THEN
    RAISE EXCEPTION 'Invalid request details' USING ERRCODE = '22023';
  END IF;
  CASE p_request_type
    WHEN 'leave' THEN
      v_required := ARRAY['leave_type','start_date','end_date','reason'];
    WHEN 'overtime' THEN
      v_required := ARRAY['starts_at','ends_at','reason'];
    WHEN 'attendance_correction' THEN
      v_required := ARRAY['attendance_date','reason'];
    WHEN 'schedule_change' THEN
      v_required := ARRAY['starts_at','ends_at','reason'];
    WHEN 'certificate_of_employment' THEN
      v_required := ARRAY['purpose','date_needed'];
    WHEN 'reimbursement' THEN
      v_required := ARRAY['expense_date','category','description','amount','currency'];
    ELSE
      RAISE EXCEPTION 'Unsupported request type' USING ERRCODE = '22023';
  END CASE;
  v_allowed := v_required;
  IF p_request_type = 'schedule_change' THEN
    v_allowed := v_allowed || ARRAY['current_schedule'];
  ELSIF p_request_type = 'attendance_correction' THEN
    v_allowed := v_allowed || ARRAY['corrected_time_in','corrected_time_out'];
  ELSIF p_request_type = 'certificate_of_employment' THEN
    v_allowed := v_allowed || ARRAY['remarks'];
  END IF;

  FOR v_key IN SELECT jsonb_object_keys(p_details) LOOP
    IF NOT (v_key = ANY(v_allowed)) THEN
      RAISE EXCEPTION 'Unexpected request field: %', v_key USING ERRCODE = '22023';
    END IF;
    IF v_key <> 'amount' AND (
      jsonb_typeof(p_details->v_key) <> 'string'
      OR length(p_details->>v_key) > 2000
      OR (p_details->>v_key) ~ '^[[:space:]]*$'
    ) THEN
      RAISE EXCEPTION 'Invalid field: %', v_key USING ERRCODE = '22023';
    END IF;
  END LOOP;
  FOREACH v_key IN ARRAY v_required LOOP
    IF NOT (p_details ? v_key) THEN
      RAISE EXCEPTION 'Required field: %', v_key USING ERRCODE = '22023';
    END IF;
  END LOOP;

  FOREACH v_key IN ARRAY ARRAY['start_date','end_date','attendance_date','date_needed','expense_date'] LOOP
    IF p_details ? v_key THEN
      IF (p_details->>v_key) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
        RAISE EXCEPTION 'Invalid date: %', v_key USING ERRCODE = '22023';
      END IF;
      PERFORM (p_details->>v_key)::date;
    END IF;
  END LOOP;
  IF p_request_type = 'leave' AND
    (p_details->>'end_date')::date < (p_details->>'start_date')::date THEN
    RAISE EXCEPTION 'End date precedes start date' USING ERRCODE = '22023';
  END IF;
  IF p_request_type = 'attendance_correction' AND NOT
    (p_details ? 'corrected_time_in' OR p_details ? 'corrected_time_out') THEN
    RAISE EXCEPTION 'Provide at least one corrected time' USING ERRCODE = '22023';
  END IF;
  FOREACH v_key IN ARRAY ARRAY['starts_at','ends_at','corrected_time_in','corrected_time_out'] LOOP
    IF p_details ? v_key THEN
      IF (p_details->>v_key) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$' THEN
        RAISE EXCEPTION 'Timestamp requires an explicit timezone' USING ERRCODE = '22023';
      END IF;
      PERFORM (p_details->>v_key)::timestamptz;
    END IF;
  END LOOP;
  IF p_request_type IN ('overtime','schedule_change') THEN
    IF (p_details->>'ends_at')::timestamptz <= (p_details->>'starts_at')::timestamptz THEN
      RAISE EXCEPTION 'End must follow start' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF p_request_type = 'attendance_correction'
    AND p_details ? 'corrected_time_in' AND p_details ? 'corrected_time_out'
    AND (p_details->>'corrected_time_out')::timestamptz <= (p_details->>'corrected_time_in')::timestamptz THEN
    RAISE EXCEPTION 'Time-out must follow time-in' USING ERRCODE = '22023';
  END IF;
  IF p_request_type = 'reimbursement' THEN
    IF jsonb_typeof(p_details->'amount') <> 'number'
      OR (p_details->>'amount')::numeric <= 0
      OR (p_details->>'amount')::numeric > 9999999999.99
      OR (p_details->>'amount')::numeric <> round((p_details->>'amount')::numeric, 2)
      OR (p_details->>'currency') !~ '^[A-Z]{3}$' THEN
      RAISE EXCEPTION 'Invalid amount or currency' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Serialize retries for this caller and key; unrelated keys can proceed.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    p_organization_id::text || ':' || v_user::text || ':' || p_submission_id::text, 0));
  SELECT * INTO v_existing FROM public.employee_requests
    WHERE organization_id = p_organization_id AND requester_user_id = v_user
      AND submission_id = p_submission_id;
  IF FOUND THEN
    IF v_existing.request_type IS DISTINCT FROM p_request_type OR v_existing.details IS DISTINCT FROM p_details THEN
      RAISE EXCEPTION 'Submission key already used with different details' USING ERRCODE = '22023';
    END IF;
    RETURN v_existing.id;
  END IF;

  IF p_request_type = 'schedule_change' THEN
    IF ((p_details->>'starts_at')::timestamptz AT TIME ZONE 'Asia/Manila')::date
       <= (pg_catalog.now() AT TIME ZONE 'Asia/Manila')::date THEN
      RAISE EXCEPTION 'Proposed shift start must be after today' USING ERRCODE = 'P0032';
    END IF;
    IF ((p_details->>'ends_at')::timestamptz AT TIME ZONE 'Asia/Manila')::date
       <= (pg_catalog.now() AT TIME ZONE 'Asia/Manila')::date THEN
      RAISE EXCEPTION 'Proposed shift end must be after today' USING ERRCODE = 'P0033';
    END IF;
  END IF;

  -- Look up the recurring assignment for the requested Manila date.
  -- An already submitted request above retains its original shift on retry.
  IF p_request_type = 'schedule_change' AND p_details ? 'current_schedule' THEN
    IF (p_details->>'current_schedule') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} ' THEN
      RAISE EXCEPTION 'Current schedule is unavailable' USING ERRCODE = 'P0031';
    END IF;
    v_schedule_date := left(p_details->>'current_schedule', 10)::date;
    PERFORM 1
      FROM public.workspace_employee_shifts AS s
      WHERE s.organization_id = p_organization_id AND s.employee_id = v_employee
        AND v_schedule_date > (pg_catalog.now() AT TIME ZONE 'Asia/Manila')::date
        AND s.weekday = extract(isodow FROM v_schedule_date)
        AND p_details->>'current_schedule' = pg_catalog.to_char(v_schedule_date, 'YYYY-MM-DD') || ' '
          || pg_catalog.to_char(date '2000-01-01' + s.starts_at, 'HH24:MI') || pg_catalog.chr(8211)
          || pg_catalog.to_char(date '2000-01-01' + s.ends_at, 'HH24:MI')
          || CASE WHEN s.ends_at < s.starts_at THEN ' (+1 day)' ELSE '' END
      FOR SHARE OF s;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Current schedule is unavailable' USING ERRCODE = 'P0031';
    END IF;
  END IF;
  INSERT INTO public.employee_requests
    (organization_id, employee_id, requester_user_id, submission_id, request_type, details, status, approver_user_id)
  VALUES (p_organization_id, v_employee, v_user, p_submission_id, p_request_type, p_details, 'Pending', NULL)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

COMMIT;
