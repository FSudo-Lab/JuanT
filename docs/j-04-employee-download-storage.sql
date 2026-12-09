-- J-04 review draft. Run in the approved test project after reviewing existing Storage policies.
-- Upload approved PDFs through the Storage API or Dashboard as an authorized administrator.
-- Keys:
--   <organization_id>/<auth_user_id>/documents/<catalog-file-name>.pdf
--   <organization_id>/<auth_user_id>/released-payslips/payslip-YYYY-MM-DD_to_YYYY-MM-DD.pdf

begin;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('employee-downloads', 'employee-downloads', false, array['application/pdf'])
on conflict (id) do nothing;

do $$
begin
  if exists (select 1 from storage.buckets where id = 'employee-downloads' and public) then
    raise exception 'The employee-downloads bucket must be private.';
  end if;
end;
$$;

drop policy if exists "J-04 own employee downloads" on storage.objects;
create policy "J-04 own employee downloads"
  on storage.objects as restrictive for select to authenticated
  using (
    bucket_id <> 'employee-downloads'
    or (
      (select auth.uid()) is not null
      and cardinality(storage.foldername(name)) = 3
      and (storage.foldername(name))[2] = (select auth.uid())::text
      and (storage.foldername(name))[3] in ('documents', 'released-payslips')
      and exists (
        select 1
        from public.organization_memberships m
        where m.organization_id::text = (storage.foldername(name))[1]
          and m.user_id = (select auth.uid())
          and m.workspace_role = 'Employee'
          and m.state = 'Active'
      )
    )
  );

drop policy if exists "J-04 block anonymous downloads" on storage.objects;
create policy "J-04 block anonymous downloads"
  on storage.objects as restrictive for select to anon
  using (bucket_id <> 'employee-downloads');

drop policy if exists "J-04 employee downloads select" on storage.objects;
create policy "J-04 employee downloads select"
  on storage.objects for select to authenticated
  using (bucket_id = 'employee-downloads');

-- Publishing is an administrator operation. Keep access to other buckets as configured.
drop policy if exists "J-04 block download uploads" on storage.objects;
create policy "J-04 block download uploads"
  on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'employee-downloads');

drop policy if exists "J-04 block download updates" on storage.objects;
create policy "J-04 block download updates"
  on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'employee-downloads')
  with check (bucket_id <> 'employee-downloads');

drop policy if exists "J-04 block download deletes" on storage.objects;
create policy "J-04 block download deletes"
  on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'employee-downloads');

commit;
