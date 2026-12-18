-- Apply after J-11, J-13, J-28 and J-41. Existing policies remain optional.
BEGIN;

CREATE OR REPLACE FUNCTION public.valid_company_policy_settings(config jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$

DECLARE document_type text; document_rule jsonb; entry jsonb; day jsonb; seen_ids text[] := '{}'; seen_names text[] := '{}'; seen_dates text[] := '{}'; parsed_date date; holiday_date text;

BEGIN

 IF jsonb_typeof(config) IS DISTINCT FROM 'object' THEN RETURN false; END IF;

 IF config - ARRAY['country','region','timeZone','countingMethod','workingDays','excludeHolidays','rules','holidays','leaveDocuments'] <> '{}'::jsonb THEN RETURN false; END IF;

 IF jsonb_typeof(config->'country') IS DISTINCT FROM 'string' OR length(btrim(config->>'country')) NOT BETWEEN 1 AND 100

 OR jsonb_typeof(config->'region') IS DISTINCT FROM 'string' OR length(config->>'region') > 100

 OR jsonb_typeof(config->'timeZone') IS DISTINCT FROM 'string' OR length(config->>'timeZone') NOT BETWEEN 1 AND 100

 OR NOT EXISTS (SELECT FROM pg_catalog.pg_timezone_names WHERE name = config->>'timeZone')

 OR coalesce(config->>'countingMethod','') NOT IN ('working_days','calendar_days')

 OR jsonb_typeof(config->'excludeHolidays') IS DISTINCT FROM 'boolean'

 OR jsonb_typeof(config->'workingDays') IS DISTINCT FROM 'array'

 OR jsonb_typeof(config->'rules') IS DISTINCT FROM 'array'

 OR jsonb_typeof(config->'holidays') IS DISTINCT FROM 'array' THEN RETURN false; END IF;

 IF jsonb_array_length(config->'workingDays') NOT BETWEEN 1 AND 7

 OR jsonb_array_length(config->'rules') > 100 OR jsonb_array_length(config->'holidays') > 500 THEN RETURN false; END IF;

 FOR day IN SELECT value FROM jsonb_array_elements(config->'workingDays') LOOP

   IF jsonb_typeof(day) <> 'number' OR day::text !~ '^[0-6]$' THEN RETURN false; END IF;

 END LOOP;

 IF (SELECT count(DISTINCT value) FROM jsonb_array_elements(config->'workingDays')) <> jsonb_array_length(config->'workingDays') THEN RETURN false; END IF;

 FOR entry IN SELECT value FROM jsonb_array_elements(config->'rules') LOOP

   IF jsonb_typeof(entry) <> 'object' THEN RETURN false; END IF;

   IF entry - ARRAY['id','name','category','value','enabled'] <> '{}'::jsonb

   OR jsonb_typeof(entry->'id') IS DISTINCT FROM 'string' OR coalesce(entry->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'

   OR lower(entry->>'id') = ANY(seen_ids)

   OR jsonb_typeof(entry->'name') IS DISTINCT FROM 'string' OR length(btrim(entry->>'name')) NOT BETWEEN 1 AND 100

   OR lower(btrim(entry->>'name')) = ANY(seen_names)

   OR coalesce(entry->>'category','') NOT IN ('Attendance','Leave','Overtime','Payroll','Other')

   OR jsonb_typeof(entry->'value') IS DISTINCT FROM 'string' OR length(btrim(entry->>'value')) NOT BETWEEN 1 AND 2000

   OR jsonb_typeof(entry->'enabled') IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;

   seen_ids := array_append(seen_ids,lower(entry->>'id')); seen_names := array_append(seen_names,lower(btrim(entry->>'name')));

 END LOOP;

 FOR entry IN SELECT value FROM jsonb_array_elements(config->'holidays') LOOP

   IF jsonb_typeof(entry) <> 'object' THEN RETURN false; END IF;

   IF entry - ARRAY['id','name','date'] <> '{}'::jsonb

   OR jsonb_typeof(entry->'id') IS DISTINCT FROM 'string' OR coalesce(entry->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'

   OR lower(entry->>'id') = ANY(seen_ids)

   OR jsonb_typeof(entry->'name') IS DISTINCT FROM 'string' OR length(btrim(entry->>'name')) NOT BETWEEN 1 AND 100

   OR jsonb_typeof(entry->'date') IS DISTINCT FROM 'string' OR coalesce(entry->>'date','') !~ '^(\d{4}-)?\d{2}-\d{2}$'

   OR entry->>'date' = ANY(seen_dates) THEN RETURN false; END IF;

   holiday_date := entry->>'date';

   IF length(holiday_date) = 5 THEN holiday_date := '2000-' || holiday_date; END IF;

   parsed_date := holiday_date::date;

   IF parsed_date < DATE '1900-01-01' OR to_char(parsed_date,'YYYY-MM-DD') <> holiday_date THEN RETURN false; END IF;

   seen_ids := array_append(seen_ids,lower(entry->>'id')); seen_dates := array_append(seen_dates,entry->>'date');

 END LOOP;

 IF config ? 'leaveDocuments' THEN
   IF jsonb_typeof(config->'leaveDocuments') IS DISTINCT FROM 'object' THEN RETURN false; END IF;
   FOR document_type, document_rule IN SELECT key, value FROM jsonb_each(config->'leaveDocuments') LOOP
     IF document_type NOT IN ('Vacation','Sick','Emergency','Maternity','Paternity','Bereavement','Unpaid','Other')
       OR jsonb_typeof(document_rule) IS DISTINCT FROM 'object'
       OR document_rule - ARRAY['enabled','minimumDays'] <> '{}'::jsonb
       OR jsonb_typeof(document_rule->'enabled') IS DISTINCT FROM 'boolean'
       OR jsonb_typeof(document_rule->'minimumDays') IS DISTINCT FROM 'number'
       OR coalesce(document_rule->>'minimumDays','') !~ '^[0-9]{1,4}$'
       OR (document_rule->>'minimumDays')::integer NOT BETWEEN 1 AND 3661 THEN RETURN false; END IF;
   END LOOP;
 END IF;
 RETURN true;

EXCEPTION WHEN OTHERS THEN RETURN false;

END;

$function$;

-- J-11 shifts override the company working week when an employee has assignments.
CREATE OR REPLACE FUNCTION public.calculate_employee_leave_days()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE policy public.company_policy_settings%ROWTYPE; first_day date; last_day date; day date; total integer := 0;
 v_employee_id uuid; assigned_days integer[];
BEGIN
 IF NEW.request_type <> 'leave' THEN
   NEW.leave_days := NULL; NEW.leave_policy_revision := NULL; RETURN NEW;
 END IF;
 SELECT * INTO policy FROM public.company_policy_settings
   WHERE organization_id = NEW.organization_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Company leave calendar is not configured' USING ERRCODE = 'P0014'; END IF;
 -- The existing shift writers lock the employee row before editing assignments.
 -- Read that same employee's recurring schedule under a shared lock.
 IF policy.settings->>'countingMethod' = 'working_days' THEN
   SELECT e.id INTO v_employee_id
   FROM public.employees e
   LEFT JOIN public.workspace_staff_details d ON (d.organization_id, d.employee_id) = (e.organization_id, e.id)
   WHERE e.organization_id = NEW.organization_id AND e.membership_user_id = NEW.requester_user_id
   ORDER BY coalesce(d.full_name, e.employee_number::text), e.id
   LIMIT 1 FOR SHARE OF e;
   SELECT array_agg(s.weekday::integer % 7) INTO assigned_days
   FROM public.workspace_employee_shifts s
   WHERE s.organization_id = NEW.organization_id AND s.employee_id = v_employee_id;
 END IF;
 first_day := (NEW.details->>'start_date')::date;
 last_day := (NEW.details->>'end_date')::date;
 IF first_day IS NULL OR last_day IS NULL OR first_day < DATE '1900-01-01'
 OR last_day > DATE '9999-12-31' OR last_day < first_day OR last_day - first_day > 3660 THEN
   RAISE EXCEPTION 'Choose a valid leave range of at most ten years' USING ERRCODE = 'P0015';
 END IF;
 FOR day IN SELECT first_day + n FROM generate_series(0, last_day - first_day) AS n LOOP
   IF policy.settings->>'countingMethod' = 'working_days'
     AND NOT (CASE WHEN assigned_days IS NOT NULL
       THEN extract(dow FROM day)::integer = ANY(assigned_days)
       ELSE policy.settings->'workingDays' @> to_jsonb(extract(dow FROM day)::integer) END)
   THEN CONTINUE; END IF;
   IF (policy.settings->>'excludeHolidays')::boolean AND EXISTS (
     SELECT FROM jsonb_array_elements(policy.settings->'holidays') holiday
     WHERE holiday->>'date' IN (to_char(day,'YYYY-MM-DD'), to_char(day,'MM-DD'))
   ) THEN CONTINUE; END IF;
   total := total + 1;
 END LOOP;
 IF total = 0 THEN RAISE EXCEPTION 'Choose a range containing at least one leave day under company policy' USING ERRCODE = 'P0013'; END IF;
 NEW.leave_days := total; NEW.leave_policy_revision := policy.revision;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.calculate_employee_leave_days() FROM PUBLIC, anon, authenticated, service_role;

-- The leave calculation trigger records the authoritative policy revision and leave-day count.
-- Defer the check until commit so J-41 can save verified document metadata in the same transaction.
CREATE OR REPLACE FUNCTION public.enforce_leave_document_requirement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  document_rules jsonb;
  document_rule jsonb;
  leave_type text;
  document_path text;
BEGIN
  SELECT settings->'leaveDocuments' INTO document_rules
  FROM public.company_policy_revisions
  WHERE organization_id = NEW.organization_id AND revision = NEW.leave_policy_revision;
  SELECT type INTO leave_type FROM unnest(ARRAY['Vacation','Sick','Emergency','Maternity','Paternity','Bereavement','Unpaid','Other']) AS type
  WHERE lower(type) = lower(btrim(NEW.details->>'leave_type'));
  document_rule := document_rules->coalesce(leave_type, 'Other');
  IF (document_rule->>'enabled')::boolean IS TRUE
    AND NEW.leave_days >= (document_rule->>'minimumDays')::integer THEN
    SELECT leave_document_storage_path INTO document_path FROM public.employee_requests
    WHERE organization_id = NEW.organization_id AND id = NEW.id;
    IF document_path IS NULL THEN
      RAISE EXCEPTION 'Supporting document required' USING ERRCODE = 'P0043';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS enforce_leave_document_requirement ON public.employee_requests;
CREATE CONSTRAINT TRIGGER enforce_leave_document_requirement
AFTER INSERT ON public.employee_requests DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW WHEN (NEW.request_type = 'leave')
EXECUTE FUNCTION public.enforce_leave_document_requirement();

REVOKE ALL ON FUNCTION public.enforce_leave_document_requirement() FROM PUBLIC, anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
