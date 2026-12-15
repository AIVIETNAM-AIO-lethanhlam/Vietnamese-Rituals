-- 021: Thông tin riêng của nhà cung cấp (chủ shop, số điện thoại thêm, tài khoản nhận tiền, % phí)
--      và bảng đối soát chuyển tiền hằng ngày cho nhà cung cấp.
-- Thông tin ngân hàng KHÔNG để trong bảng suppliers (bảng đó ai cũng đọc được), mà để ở bảng riêng.

create table if not exists public.supplier_private (
  supplier_id bigint primary key references public.suppliers(id) on delete cascade,
  owner_name text,
  owner_email text,
  phones jsonb not null default '[]'::jsonb,         -- số điện thoại 2, 3, 4…
  bank_name text,
  bank_account text,
  bank_holder text,
  bank_qr text,                                      -- ảnh mã QR (data URL nén nhỏ hoặc đường dẫn ảnh)
  commission_rate numeric(5,2) not null default 10 check (commission_rate >= 0 and commission_rate <= 100),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.supplier_private enable row level security;

drop policy if exists sp_private_read on public.supplier_private;
create policy sp_private_read on public.supplier_private for select to authenticated using (
  (select public.is_admin()) or exists (select 1 from public.suppliers s where s.id = supplier_private.supplier_id and s.owner_id = (select auth.uid()))
);
drop policy if exists sp_private_ins on public.supplier_private;
create policy sp_private_ins on public.supplier_private for insert to authenticated with check ((select public.is_admin()));
drop policy if exists sp_private_upd on public.supplier_private;
create policy sp_private_upd on public.supplier_private for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists sp_private_del on public.supplier_private;
create policy sp_private_del on public.supplier_private for delete to authenticated using ((select public.is_admin()));

-- Nhà cung cấp tự cập nhật thông tin nhận tiền của mình (không được đổi % phí)
create or replace function public.seller_update_bank(p_supplier_id bigint, p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.supplier_private;
begin
  if not exists (select 1 from public.suppliers where id = p_supplier_id and (owner_id = auth.uid() or public.is_admin())) then
    raise exception 'Không có quyền';
  end if;
  if length(coalesce(p ->> 'bank_qr', '')) > 600000 then raise exception 'Ảnh QR quá lớn'; end if;
  insert into public.supplier_private as sp (supplier_id, bank_name, bank_account, bank_holder, bank_qr, updated_at, updated_by)
  values (p_supplier_id, nullif(trim(p ->> 'bank_name'), ''), nullif(regexp_replace(coalesce(p ->> 'bank_account', ''), '\s', '', 'g'), ''),
          nullif(upper(trim(p ->> 'bank_holder')), ''), nullif(p ->> 'bank_qr', ''), now(), auth.uid())
  on conflict (supplier_id) do update set bank_name = excluded.bank_name, bank_account = excluded.bank_account, bank_holder = excluded.bank_holder,
    bank_qr = excluded.bank_qr, updated_at = now(), updated_by = auth.uid()
  returning * into r;
  return to_jsonb(r);
end $$;
revoke all on function public.seller_update_bank(bigint, jsonb) from public, anon;
grant execute on function public.seller_update_bank(bigint, jsonb) to authenticated;

-- Đối soát: mỗi nhà cung cấp, mỗi ngày một dòng khi quản trị viên đánh dấu đã chuyển tiền
create table if not exists public.supplier_settlements (
  id bigint generated always as identity primary key,
  supplier_id bigint not null references public.suppliers(id) on delete cascade,
  day date not null,
  orders_count int not null default 0,
  gross bigint not null default 0,
  commission_rate numeric(5,2) not null default 10,
  fee bigint not null default 0,
  payout bigint not null default 0,
  paid_at timestamptz,
  paid_by uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, day)
);
create index if not exists supplier_settlements_day_idx on public.supplier_settlements(day);
alter table public.supplier_settlements enable row level security;

drop policy if exists settle_read on public.supplier_settlements;
create policy settle_read on public.supplier_settlements for select to authenticated using (
  (select public.is_admin()) or exists (select 1 from public.suppliers s where s.id = supplier_settlements.supplier_id and s.owner_id = (select auth.uid()))
);
drop policy if exists settle_ins on public.supplier_settlements;
create policy settle_ins on public.supplier_settlements for insert to authenticated with check ((select public.is_admin()));
drop policy if exists settle_upd on public.supplier_settlements;
create policy settle_upd on public.supplier_settlements for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists settle_del on public.supplier_settlements;
create policy settle_del on public.supplier_settlements for delete to authenticated using ((select public.is_admin()));

-- Dữ liệu mẫu: % phí mặc định cho các nhà cung cấp hiện có
insert into public.supplier_private (supplier_id, owner_name, owner_email)
select id, contact_name, email from public.suppliers
on conflict (supplier_id) do nothing;
