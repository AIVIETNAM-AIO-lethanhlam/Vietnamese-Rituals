-- 015: Soạn bài viết trong trang quản trị – ảnh bìa + kho ảnh bài viết (Supabase Storage)
alter table public.articles add column if not exists cover_url text;
alter table public.articles add column if not exists created_at timestamptz not null default now();

-- Kho ảnh công khai cho bài viết: ai cũng xem được, chỉ biên tập viên/quản trị viên tải lên, sửa, xóa
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('article-images', 'article-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists article_images_insert on storage.objects;
drop policy if exists article_images_update on storage.objects;
drop policy if exists article_images_delete on storage.objects;
create policy article_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'article-images' and (select public.is_editor()));
create policy article_images_update on storage.objects for update to authenticated
  using (bucket_id = 'article-images' and (select public.is_editor()))
  with check (bucket_id = 'article-images' and (select public.is_editor()));
create policy article_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'article-images' and (select public.is_editor()));
