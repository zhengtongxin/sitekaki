-- Photo upload for the editor. Additive and idempotent.
--
-- THE OWNER MUST APPLY THIS (Supabase SQL editor or `supabase db push`).
-- Until it is applied, POST /api/sites/[slug]/images answers 501
-- { error: "storage_off" } and the editor tells owners to paste a link instead.
--
-- Creates a public-read bucket `site-images` (2 MB per file, JPEG/PNG/WebP
-- only; no SVG, no GIF). Objects live at `<site slug>/<16 hex>.<jpg|png|webp>`.
-- Public URLs are served without any select policy because the bucket is
-- public. The policies below let a signed-in owner add, see (list, needed for
-- the per-site quota and for delete) and delete objects only in the folders of
-- sites they own. There is no update policy (objects are never overwritten)
-- and no policy for anon, so nobody can list another site's folder.
--
-- Note: `on conflict do nothing` keeps an existing bucket's settings. If a
-- `site-images` bucket was made by hand, check its limits match the ones here.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "site owners upload site images" on storage.objects;
create policy "site owners upload site images" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'site-images'
    and name ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]/[0-9a-f]{16}\.(jpg|png|webp)$'
    and exists (select 1 from public.sites s where s.slug = (storage.foldername(name))[1] and s.owner_id = (select auth.uid()))
  );

drop policy if exists "site owners see their site images" on storage.objects;
create policy "site owners see their site images" on storage.objects for select to authenticated
  using (
    bucket_id = 'site-images'
    and exists (select 1 from public.sites s where s.slug = (storage.foldername(name))[1] and s.owner_id = (select auth.uid()))
  );

drop policy if exists "site owners delete their site images" on storage.objects;
create policy "site owners delete their site images" on storage.objects for delete to authenticated
  using (
    bucket_id = 'site-images'
    and exists (select 1 from public.sites s where s.slug = (storage.foldername(name))[1] and s.owner_id = (select auth.uid()))
  );
