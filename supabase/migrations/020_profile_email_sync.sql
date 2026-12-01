-- Đổi email: email trong hồ sơ luôn khớp email đăng nhập (cập nhật sau khi người dùng bấm link xác nhận),
-- người dùng không tự sửa thẳng cột email trong hồ sơ được.
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Không có quyền đổi vai trò';
  end if;
  -- Email chỉ đổi theo email đăng nhập (trigger bên dưới), không cho sửa tay
  if new.email is distinct from old.email and coalesce(current_setting('nlv.sync_email', true), '') <> 'on'
     and auth.uid() is not null and not public.is_admin() then
    new.email := old.email;
  end if;
  return new;
end; $$;

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is distinct from old.email then
    perform set_config('nlv.sync_email', 'on', true);
    update public.profiles set email = new.email where id = new.id;
    perform set_config('nlv.sync_email', 'off', true);
  end if;
  return new;
end; $$;
revoke execute on function public.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_profile_email();
