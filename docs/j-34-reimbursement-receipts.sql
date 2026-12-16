-- J-34 review draft. Apply after the Employee Requests and J-33 migrations.
-- The application uploads through the Storage API using its existing server-only secret.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reimbursement-receipts', 'reimbursement-receipts', false, 3145728, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'reimbursement-receipts' and not public and file_size_limit = 3145728
      and allowed_mime_types @> array['application/pdf', 'image/jpeg', 'image/png']
      and allowed_mime_types <@ array['application/pdf', 'image/jpeg', 'image/png']
  ) then
    raise exception 'Verify that the reimbursement receipt bucket is private and has the required upload limits.';
  end if;
end;
$$;

-- These restrictions apply even if another policy grants broad access to Storage.
drop policy if exists "J-34 receipts use the application server" on storage.objects;
create policy "J-34 receipts use the application server"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'reimbursement-receipts')
  with check (bucket_id <> 'reimbursement-receipts');

alter table public.employee_requests
  add column if not exists receipt_storage_path text,
  add column if not exists receipt_mime_type text,
  add column if not exists receipt_size_bytes integer;

alter table public.employee_requests drop constraint if exists reimbursement_receipt_metadata;
alter table public.employee_requests add constraint reimbursement_receipt_metadata check (
  (receipt_storage_path is null and receipt_mime_type is null and receipt_size_bytes is null)
  or (
    request_type = 'reimbursement'
    and receipt_storage_path is not null
    and receipt_storage_path ~ ('^' || organization_id::text || '/' || requester_user_id::text || '/' || submission_id::text || '/[0-9a-f]{64}$')
    and receipt_mime_type is not null and receipt_mime_type in ('application/pdf', 'image/jpeg', 'image/png')
    and receipt_size_bytes is not null and receipt_size_bytes between 1 and 3145728
  )
);

create or replace function public.require_reimbursement_receipt()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.employee_requests as request
    where request.organization_id = new.organization_id and request.id = new.id
      and request.receipt_storage_path is not null
  ) then
    raise exception 'A reimbursement receipt is required' using errcode = 'P0036';
  end if;
  return null;
end;
$$;

-- Require an attachment on new requests without invalidating existing history.
drop trigger if exists require_reimbursement_receipt on public.employee_requests;
create constraint trigger require_reimbursement_receipt
  after insert on public.employee_requests deferrable initially deferred
  for each row when (new.request_type = 'reimbursement')
  execute function public.require_reimbursement_receipt();

create or replace function public.submit_reimbursement_with_receipt(
  p_organization_id uuid, p_details jsonb, p_submission_id uuid, p_receipt_hash text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  requester uuid := auth.uid();
  submitted_id uuid;
  object_path text;
  object_mime text;
  object_size text;
begin
  if p_receipt_hash is null or p_receipt_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'A reimbursement receipt is required' using errcode = 'P0036';
  end if;

  -- Preserve membership checks, minimums, and the existing idempotency lock.
  submitted_id := public.submit_employee_request(p_organization_id, 'reimbursement', p_details, p_submission_id);
  object_path := p_organization_id::text || '/' || requester::text || '/' || p_submission_id::text || '/' || p_receipt_hash;

  select object.metadata->>'mimetype', object.metadata->>'size'
  into object_mime, object_size
  from storage.objects as object
  where object.bucket_id = 'reimbursement-receipts' and object.name = object_path;

  if not found or object_mime is null or object_mime not in ('application/pdf', 'image/jpeg', 'image/png')
    or object_size is null or object_size !~ '^[0-9]{1,7}$' then
    raise exception 'Receipt upload could not be verified' using errcode = 'P0036';
  end if;
  if object_size::integer not between 1 and 3145728 then
    raise exception 'Receipt exceeds the allowed size' using errcode = 'P0036';
  end if;

  update public.employee_requests as request
    set receipt_storage_path = object_path, receipt_mime_type = object_mime, receipt_size_bytes = object_size::integer
    where request.organization_id = p_organization_id and request.id = submitted_id
      and request.requester_user_id = requester and request.receipt_storage_path is null;

  if not found and not exists (
    select 1 from public.employee_requests as request
    where request.organization_id = p_organization_id and request.id = submitted_id
      and request.requester_user_id = requester and request.receipt_storage_path = object_path
  ) then
    raise exception 'A different receipt is already attached to this submission' using errcode = 'P0037';
  end if;

  return submitted_id;
end;
$$;

create or replace function public.list_reimbursement_receipts(p_organization_id uuid, p_request_ids uuid[])
returns table (request_id uuid, storage_path text, mime_type text, size_bytes integer)
language sql stable security definer set search_path = '' as $$
  select request.id, request.receipt_storage_path, request.receipt_mime_type, request.receipt_size_bytes
  from public.employee_requests as request
  where request.organization_id = p_organization_id and request.id = any(p_request_ids)
    and cardinality(p_request_ids) between 1 and 20
    and request.request_type = 'reimbursement' and request.receipt_storage_path is not null
    and exists (
      select 1 from public.organization_memberships as membership
      where membership.organization_id = request.organization_id
        and membership.user_id = (select auth.uid()) and membership.state = 'Active'
        and (membership.workspace_role = 'HR'
          or (membership.workspace_role = 'Employee' and request.requester_user_id = membership.user_id))
    );
$$;

revoke all on function public.require_reimbursement_receipt(),
  public.submit_reimbursement_with_receipt(uuid, jsonb, uuid, text),
  public.list_reimbursement_receipts(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.submit_reimbursement_with_receipt(uuid, jsonb, uuid, text),
  public.list_reimbursement_receipts(uuid, uuid[]) to authenticated;

notify pgrst, 'reload schema';
commit;
