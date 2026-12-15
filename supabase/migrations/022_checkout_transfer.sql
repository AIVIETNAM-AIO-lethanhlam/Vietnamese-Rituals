-- 022: Thông tin chuyển khoản của Nghi Lễ Việt (khách chuyển tiền cho Nghi Lễ Việt)
--      và cho khách hủy / sửa đơn khi chưa thanh toán.

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.app_settings enable row level security;

-- Tài khoản nhận tiền của Nghi Lễ Việt là thông tin công khai cho khách chuyển khoản
drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select using (key = 'payment' or (select public.is_admin()));
drop policy if exists settings_ins on public.app_settings;
create policy settings_ins on public.app_settings for insert to authenticated with check ((select public.is_admin()));
drop policy if exists settings_upd on public.app_settings;
create policy settings_upd on public.app_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

insert into public.app_settings (key, value) values ('payment', '{}'::jsonb) on conflict (key) do nothing;

-- Khách hủy đơn: được hủy khi đơn chưa giao và CHƯA thanh toán
drop function if exists public.cancel_my_order(uuid);
create or replace function public.cancel_my_order(p_order_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'da_huy', updated_at = now()
  where id = p_order_id and user_id = auth.uid() and status in ('moi', 'da_xac_nhan') and payment_status <> 'da_thanh_toan';
  if not found then raise exception 'Đơn đã thanh toán hoặc đang giao, vui lòng liên hệ hỗ trợ để hủy'; end if;
  insert into public.order_events (order_id, status, note, by_user) values (p_order_id, 'da_huy', coalesce(left(p_note, 200), 'Khách hủy đơn'), auth.uid());
end; $$;
revoke all on function public.cancel_my_order(uuid, text) from public, anon;
grant execute on function public.cancel_my_order(uuid, text) to authenticated;
