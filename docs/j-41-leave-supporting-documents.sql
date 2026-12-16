-- Apply after the Employee Requests migrations, including submit_leave_request.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('leave-supporting-documents', 'leave-supporting-documents', false, 3145728,
  array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "J-41 documents use the application server" on storage.objects;
create policy "J-41 documents use the application server"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'leave-supporting-documents')
  with check (bucket_id <> 'leave-supporting-documents');

-- Keep metadata on the request row, as with reimbursement receipts.
-- This works whether the request ID is unique on its own or tenant-qualified.
alter table public.employee_requests
  add column if not exists leave_document_storage_path text,
  add column if not exists leave_document_mime_type text,
  add column if not exists leave_document_size_bytes integer;

alter table public.employee_requests drop constraint if exists leave_document_metadata;
alter table public.employee_requests add constraint leave_document_metadata check (
  (leave_document_storage_path is null and leave_document_mime_type is null and leave_document_size_bytes is null)
  or (
    request_type = 'leave'
    and leave_document_storage_path is not null
    and (
      leave_document_storage_path ~ ('^' || organization_id::text || '/' || requester_user_id::text
        || '/submission/' || submission_id::text || '/[0-9a-f]{64}$')
      or leave_document_storage_path ~ ('^' || organization_id::text || '/' || requester_user_id::text
        || '/update/' || id::text || '/[0-9a-f]{64}$')
    ) is true
    and leave_document_mime_type is not null and leave_document_mime_type in ('application/pdf', 'image/jpeg', 'image/png')
    and leave_document_size_bytes is not null and leave_document_size_bytes between 1 and 3145728
  )
);

create or replace function public.save_leave_document(
  p_organization_id uuid, p_request_id uuid, p_document_hash text, p_initial boolean
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  requester uuid := auth.uid();
  request_status text;
  submission uuid;
  current_path text;
  object_path text;
  object_mime text;
  object_size text;
begin
  if p_document_hash is null or p_document_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid document upload' using errcode = 'P0041';
  end if;

  -- Serialize attachment changes with approval and decline on the same request.
  select request.status, request.submission_id, request.leave_document_storage_path
  into request_status, submission, current_path
  from public.employee_requests as request
  where request.id = p_request_id and request.organization_id = p_organization_id
    and request.request_type = 'leave' and request.requester_user_id = requester
    and exists (
      select 1 from public.organization_memberships as membership
      where membership.organization_id = p_organization_id and membership.user_id = requester
        and membership.workspace_role = 'Employee' and membership.state = 'Active'
    )
  for update of request;
  if not found then
    raise exception 'Leave request is unavailable' using errcode = '42501';
  end if;

  object_path := p_organization_id::text || '/' || requester::text || '/'
    || case when p_initial then 'submission/' || submission::text else 'update/' || p_request_id::text end
    || '/' || p_document_hash;

  -- A retry of the same initial submission can succeed after HR makes a decision.
  if p_initial and current_path = object_path then
    return;
  end if;
  if request_status is distinct from 'Pending' then
    raise exception 'Leave request is no longer pending' using errcode = '42501';
  end if;

  select object.metadata->>'mimetype', object.metadata->>'size'
  into object_mime, object_size
  from storage.objects as object
  where object.bucket_id = 'leave-supporting-documents' and object.name = object_path;
  if not found or object_mime is null or object_mime not in ('application/pdf', 'image/jpeg', 'image/png')
    or object_size is null or object_size !~ '^[0-9]{1,7}$' then
    raise exception 'Document upload could not be verified' using errcode = 'P0041';
  end if;
  if object_size::integer not between 1 and 3145728 then
    raise exception 'Invalid document size' using errcode = 'P0041';
  end if;

  if p_initial and current_path is not null then
    raise exception 'This submission already has a document' using errcode = 'P0042';
  end if;
  update public.employee_requests as request
  set leave_document_storage_path = object_path, leave_document_mime_type = object_mime,
    leave_document_size_bytes = object_size::integer
  where request.organization_id = p_organization_id and request.id = p_request_id
    and request.requester_user_id = requester and request.request_type = 'leave';
end;
$$;

create or replace function public.submit_leave_with_document(
  p_organization_id uuid, p_details jsonb, p_submission_id uuid, p_document_hash text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  submitted_id uuid;
begin
  submitted_id := public.submit_leave_request(p_organization_id, p_details, p_submission_id);
  perform public.save_leave_document(p_organization_id, submitted_id, p_document_hash, true);
  return submitted_id;
end;
$$;

create or replace function public.update_leave_document(p_organization_id uuid, p_request_id uuid, p_document_hash text)
returns void language sql security definer set search_path = '' as $$
  select public.save_leave_document(p_organization_id, p_request_id, p_document_hash, false);
$$;

create or replace function public.list_leave_documents(p_organization_id uuid, p_request_ids uuid[])
returns table (request_id uuid, storage_path text, mime_type text, size_bytes integer)
language sql stable security definer set search_path = '' as $$
  select request.id, request.leave_document_storage_path, request.leave_document_mime_type, request.leave_document_size_bytes
  from public.employee_requests as request
  where request.organization_id = p_organization_id and request.id = any(p_request_ids)
    and request.request_type = 'leave' and request.leave_document_storage_path is not null
    and cardinality(p_request_ids) between 1 and 20
    and exists (
      select 1 from public.organization_memberships as membership
      where membership.organization_id = request.organization_id
        and membership.user_id = (select auth.uid()) and membership.state = 'Active'
        and (membership.workspace_role = 'HR'
          or (membership.workspace_role = 'Employee' and request.requester_user_id = membership.user_id))
    );
$$;

revoke all on function public.save_leave_document(uuid, uuid, text, boolean),
  public.submit_leave_with_document(uuid, jsonb, uuid, text),
  public.update_leave_document(uuid, uuid, text), public.list_leave_documents(uuid, uuid[])
  from public, anon, authenticated;
grant execute on function public.submit_leave_with_document(uuid, jsonb, uuid, text),
  public.update_leave_document(uuid, uuid, text), public.list_leave_documents(uuid, uuid[]) to authenticated;

notify pgrst, 'reload schema';
commit;
