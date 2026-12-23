-- J-50 review draft: private Supabase Storage buckets for 201 files, company documents, and payslips.
-- All uploads, listings, downloads, and deletes go through the application server (`src/lib/supabase/file-storage.ts`)
-- using its server-only secret after verifying authentication, workspace membership, and per-kind access rules.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'employee-201-files',
    'employee-201-files',
    false,
    10485760,
    array[
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  ),
  (
    'company-documents',
    'company-documents',
    false,
    10485760,
    array[
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  ),
  (
    'employee-payslips',
    'employee-payslips',
    false,
    10485760,
    array[
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  )
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  expected_mimes constant text[] := array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/heic',
    'image/heif',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
  bucket_name text;
begin
  foreach bucket_name in array array['employee-201-files', 'company-documents', 'employee-payslips']
  loop
    if not exists (
      select 1
      from storage.buckets
      where id = bucket_name
        and not public
        and file_size_limit = 10485760
        and allowed_mime_types @> expected_mimes
        and allowed_mime_types <@ expected_mimes
    ) then
      raise exception 'Verify that bucket % is private with a 10 MB limit and the required MIME types.', bucket_name;
    end if;
  end loop;
end;
$$;

-- Enforce server-mediated access even if another policy grants broad Storage permissions.
drop policy if exists "J-50 workspace files use the application server" on storage.objects;
create policy "J-50 workspace files use the application server"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id not in ('employee-201-files', 'company-documents', 'employee-payslips'))
  with check (bucket_id not in ('employee-201-files', 'company-documents', 'employee-payslips'));

commit;
