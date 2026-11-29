-- 010: số điện thoại trong hồ sơ; tài khoản tạo bằng form đăng ký lưu luôn họ tên + số điện thoại
alter table public.profiles add column if not exists phone text check (phone is null or phone ~ '^[0-9+ ]{8,15}$');

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_phone text := nullif(regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g'), '');
begin
  insert into public.profiles (id, email, display_name, phone, role, consent_at)
  values (
    new.id, new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    case when v_phone ~ '^[0-9+]{8,15}$' then v_phone end,
    coalesce((select ri.role from public.role_invites ri where ri.email = lower(new.email)), 'user'),
    case when (new.raw_user_meta_data ->> 'consent') = 'true' then now() end
  )
  on conflict (id) do nothing;
  return new;
end; $$;
revoke execute on function public.handle_new_user() from anon, authenticated;
