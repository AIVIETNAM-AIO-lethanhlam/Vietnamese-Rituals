-- 009: gán sẵn vai trò theo email. Khi người dùng đăng nhập lần đầu bằng email đó,
-- hồ sơ được tạo với vai trò đã gán (admin / editor / seller). Bảng chỉ quản lý bằng SQL Editor.
create table if not exists public.role_invites (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('user', 'seller', 'editor', 'admin')),
  note text,
  created_at timestamptz not null default now()
);
alter table public.role_invites enable row level security; -- không có policy: khách và người dùng không đọc/ghi được

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce((select ri.role from public.role_invites ri where ri.email = lower(new.email)), 'user')
  )
  on conflict (id) do nothing;
  return new;
end; $$;
revoke execute on function public.handle_new_user() from anon, authenticated;
