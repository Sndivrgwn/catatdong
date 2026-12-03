-- ============================================================================
-- Migration 0005: Private Storage Bucket `receipts` & Storage RLS Policies
-- Path objek wajib berformat: {workspace_id}/{transaction_id}/{uuid}.{ext}
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Baca struk: owner, editor, viewer workspace terkait
drop policy if exists "read workspace receipts" on storage.objects;
create policy "read workspace receipts" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.has_workspace_role(
      (storage.foldername(name))[1]::uuid,
      array['owner','editor','viewer']::public.workspace_role[]
    )
  );

-- Unggah struk: hanya owner & editor workspace terkait
drop policy if exists "upload workspace receipts" on storage.objects;
create policy "upload workspace receipts" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.has_workspace_role(
      (storage.foldername(name))[1]::uuid,
      array['owner','editor']::public.workspace_role[]
    )
  );

-- Hapus struk: hanya owner & editor workspace terkait
drop policy if exists "delete workspace receipts" on storage.objects;
create policy "delete workspace receipts" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.has_workspace_role(
      (storage.foldername(name))[1]::uuid,
      array['owner','editor']::public.workspace_role[]
    )
  );
