-- 011: Mô hình Marketplace mới
--  * Bỏ trợ lý hỏi đáp / AI (bảng, hàm RPC, kho tri thức)
--  * Sản phẩm do ADMIN đăng (gắn với nhà cung cấp bằng supplier_id ẩn); người bán không tự đăng
--  * Đơn hàng: khách đặt → chia theo nhà cung cấp → admin chuyển trạng thái → NCC xem đơn của mình
--  * Yêu cầu hợp tác từ nhà cung cấp; admin tạo tài khoản cho NCC

-- ========== 1. Bỏ AI ==========
drop function if exists public.search_knowledge(text[], integer) cascade;
drop function if exists public.ai_find_cached(text, text) cascade;
drop function if exists public.ai_store_answer(jsonb) cascade;
drop function if exists public.ai_register_hit(bigint) cascade;
drop function if exists public.ai_feedback(bigint, boolean) cascade;
drop function if exists public.log_ai_query(text, integer, bigint) cascade;
drop function if exists public.rebuild_knowledge() cascade;
drop table if exists public.ai_queries cascade;
drop table if exists public.ai_eval_cases cascade;
drop table if exists public.ai_answers cascade;
drop table if exists public.knowledge_chunks cascade;
drop function if exists public.chunk_norm() cascade;
-- Liên hệ trực tiếp Zalo/điện thoại không còn dùng (đặt hàng qua nền tảng)
drop function if exists public.log_lead(bigint, text, uuid) cascade;
drop function if exists public.seller_stats(bigint) cascade;

-- ========== 2. Nhà cung cấp ==========
alter table public.suppliers add column if not exists email text;
alter table public.suppliers add column if not exists branches jsonb not null default '[]';
alter table public.suppliers add column if not exists logo_url text;
alter table public.suppliers add column if not exists cover_url text;
alter table public.suppliers add column if not exists contact_name text;

-- Chỉ admin tạo / sửa nhà cung cấp; NCC chỉ xem thông tin của mình
drop policy if exists suppliers_insert on public.suppliers;
drop policy if exists suppliers_update on public.suppliers;
create policy suppliers_insert on public.suppliers for insert to authenticated with check ((select public.is_admin()));
create policy suppliers_update on public.suppliers for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
-- Ẩn thông tin liên hệ riêng của NCC với khách: khách đọc qua view công khai
-- (bảng gốc vẫn đọc được các cột chung; email/sđt chỉ hiển thị trong trang quản trị)

-- ========== 3. Sản phẩm (admin đăng) ==========
alter table public.supplier_products add column if not exists slug text;
alter table public.supplier_products add column if not exists category text;
alter table public.supplier_products add column if not exists description text;
alter table public.supplier_products add column if not exists images text[] not null default '{}';
alter table public.supplier_products add column if not exists specs jsonb not null default '[]';
alter table public.supplier_products add column if not exists options jsonb not null default '[]';
alter table public.supplier_products add column if not exists featured boolean not null default false;
alter table public.supplier_products add column if not exists created_at timestamptz not null default now();
update public.supplier_products set slug = 'sp-' || id where slug is null;
alter table public.supplier_products alter column slug set not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'supplier_products_slug_key') then
    alter table public.supplier_products add constraint supplier_products_slug_key unique (slug);
  end if;
end $$;
create index if not exists supplier_products_category_idx on public.supplier_products (category);

drop policy if exists products_ins on public.supplier_products;
drop policy if exists products_upd on public.supplier_products;
drop policy if exists products_del on public.supplier_products;
drop policy if exists products_write on public.supplier_products;
create policy products_ins on public.supplier_products for insert to authenticated with check ((select public.is_admin()));
create policy products_upd on public.supplier_products for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy products_del on public.supplier_products for delete to authenticated using ((select public.is_admin()));

alter table public.favorites drop constraint if exists favorites_kind_check;
alter table public.favorites add constraint favorites_kind_check check (kind in ('supplier', 'item', 'ritual', 'article', 'product'));

-- ========== 4. Đơn hàng ==========
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  supplier_id bigint not null references public.suppliers (id) on delete restrict,
  status text not null default 'moi' check (status in ('moi', 'da_xac_nhan', 'dang_giao', 'hoan_thanh', 'da_huy')),
  customer_name text not null,
  phone text not null,
  address text not null,
  deliver_on date,
  deliver_time text,
  note text,
  subtotal bigint not null default 0,
  total bigint not null default 0,
  notified_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_supplier_idx on public.orders (supplier_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.order_items (
  id bigint generated by default as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id bigint references public.supplier_products (id) on delete set null,
  name text not null,
  option_name text,
  unit text,
  unit_price bigint not null,
  qty integer not null check (qty between 1 and 99),
  image_url text
);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);

create table if not exists public.order_events (
  id bigint generated by default as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null,
  note text,
  by_user uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id);
create index if not exists order_events_by_idx on public.order_events (by_user);

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;

create or replace function public.can_see_order(p_order_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o
    left join public.suppliers s on s.id = o.supplier_id
    where o.id = p_order_id and (o.user_id = auth.uid() or s.owner_id = auth.uid() or public.is_admin())
  );
$$;

drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select to authenticated using (
  user_id = (select auth.uid())
  or (select public.is_admin())
  or exists (select 1 from public.suppliers s where s.id = supplier_id and s.owner_id = (select auth.uid()))
);
drop policy if exists order_items_read on public.order_items;
create policy order_items_read on public.order_items for select to authenticated using ((select public.can_see_order(order_id)));
drop policy if exists order_events_read on public.order_events;
create policy order_events_read on public.order_events for select to authenticated using ((select public.can_see_order(order_id)));

-- Đặt hàng: giá lấy từ CSDL (không tin giá gửi lên), tự chia đơn theo nhà cung cấp
create or replace function public.place_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb; v_prod record; v_price bigint; v_opt text; v_qty int;
  v_order uuid; v_code text; v_out jsonb := '[]'; v_sup bigint;
begin
  if v_uid is null then raise exception 'Bạn cần đăng nhập để đặt hàng'; end if;
  if coalesce(length(trim(p ->> 'customer_name')), 0) < 2 then raise exception 'Thiếu họ tên người nhận'; end if;
  if coalesce(p ->> 'phone', '') !~ '^\+?[0-9]{9,14}$' then raise exception 'Số điện thoại chưa đúng'; end if;
  if coalesce(length(trim(p ->> 'address')), 0) < 6 then raise exception 'Thiếu địa chỉ giao hàng'; end if;
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') = 0 then raise exception 'Giỏ hàng trống'; end if;
  if jsonb_array_length(p -> 'items') > 40 then raise exception 'Giỏ hàng quá nhiều món'; end if;

  for v_sup in
    select distinct sp.supplier_id from jsonb_array_elements(p -> 'items') e
    join public.supplier_products sp on sp.id = (e ->> 'product_id')::bigint
  loop
    v_code := 'NLV' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
    insert into public.orders (code, user_id, supplier_id, customer_name, phone, address, deliver_on, deliver_time, note)
    values (v_code, v_uid, v_sup, left(trim(p ->> 'customer_name'), 120), p ->> 'phone', left(trim(p ->> 'address'), 300),
            nullif(p ->> 'deliver_on', '')::date, left(nullif(p ->> 'deliver_time', ''), 40), left(nullif(trim(p ->> 'note'), ''), 1000))
    returning id into v_order;

    for v_item in select e from jsonb_array_elements(p -> 'items') e
      join public.supplier_products sp on sp.id = (e ->> 'product_id')::bigint and sp.supplier_id = v_sup
    loop
      select sp.*, s.status as sup_status into v_prod from public.supplier_products sp join public.suppliers s on s.id = sp.supplier_id
       where sp.id = (v_item ->> 'product_id')::bigint;
      if v_prod.status <> 'approved' or v_prod.sup_status <> 'approved' or not v_prod.in_stock then
        raise exception 'Sản phẩm "%" hiện không bán', v_prod.name;
      end if;
      v_qty := greatest(1, least(99, coalesce((v_item ->> 'qty')::int, 1)));
      v_opt := nullif(v_item ->> 'option', '');
      v_price := v_prod.price_low;
      if v_opt is not null then
        v_price := null;
        select (o ->> 'price')::bigint into v_price from jsonb_array_elements(v_prod.options) o where o ->> 'name' = v_opt;
        if v_price is null and jsonb_array_length(v_prod.options) > 0 then raise exception 'Quy cách "%" không có', v_opt; end if;
        v_price := coalesce(v_price, v_prod.price_low);
      end if;
      insert into public.order_items (order_id, product_id, name, option_name, unit, unit_price, qty, image_url)
      values (v_order, v_prod.id, v_prod.name, v_opt, v_prod.unit, v_price, v_qty, v_prod.images[1]);
    end loop;

    update public.orders set subtotal = (select sum(unit_price * qty) from public.order_items where order_id = v_order),
                             total = (select sum(unit_price * qty) from public.order_items where order_id = v_order)
     where id = v_order;
    insert into public.order_events (order_id, status, note, by_user) values (v_order, 'moi', 'Khách đặt hàng', v_uid);
    v_out := v_out || jsonb_build_object('id', v_order, 'code', v_code, 'supplier_id', v_sup);
  end loop;
  if jsonb_array_length(v_out) = 0 then raise exception 'Không tìm thấy sản phẩm trong giỏ'; end if;
  return v_out;
end; $$;

-- Thông tin để gửi email báo đơn cho NCC (chỉ người đặt hoặc admin gọi được)
create or replace function public.order_notify_info(p_order_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'order', to_jsonb(o) - 'admin_note',
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from public.order_items i where i.order_id = o.id), '[]'),
    'supplier', jsonb_build_object('name', s.name, 'email', s.email, 'contact_name', s.contact_name)
  )
  from public.orders o join public.suppliers s on s.id = o.supplier_id
  where o.id = p_order_id and (o.user_id = auth.uid() or public.is_admin());
$$;
create or replace function public.mark_order_notified(p_order_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.orders set notified_at = now()
  where id = p_order_id and (user_id = auth.uid() or public.is_admin());
$$;

-- Admin đổi trạng thái đơn
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên được đổi trạng thái đơn'; end if;
  if p_status not in ('moi', 'da_xac_nhan', 'dang_giao', 'hoan_thanh', 'da_huy') then raise exception 'Trạng thái không hợp lệ'; end if;
  update public.orders set status = p_status where id = p_order_id;
  if not found then raise exception 'Không tìm thấy đơn'; end if;
  insert into public.order_events (order_id, status, note, by_user) values (p_order_id, p_status, left(p_note, 500), auth.uid());
end; $$;

-- Khách tự hủy khi đơn còn "Mới"
create or replace function public.cancel_my_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'da_huy' where id = p_order_id and user_id = auth.uid() and status = 'moi';
  if not found then raise exception 'Đơn đã được xác nhận, vui lòng liên hệ hỗ trợ để hủy'; end if;
  insert into public.order_events (order_id, status, note, by_user) values (p_order_id, 'da_huy', 'Khách hủy đơn', auth.uid());
end; $$;

-- ========== 5. Yêu cầu hợp tác của nhà cung cấp ==========
create table if not exists public.partner_requests (
  id bigint generated by default as identity primary key,
  business_name text not null,
  contact_name text,
  email text not null,
  phone text not null,
  province text,
  branches text,
  categories text[] not null default '{}',
  message text,
  status text not null default 'moi' check (status in ('moi', 'da_lien_he', 'da_tao', 'tu_choi')),
  supplier_id bigint references public.suppliers (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists partner_requests_supplier_idx on public.partner_requests (supplier_id);
alter table public.partner_requests enable row level security;
drop policy if exists partner_requests_admin on public.partner_requests;
drop policy if exists partner_requests_admin_read on public.partner_requests;
drop policy if exists partner_requests_admin_update on public.partner_requests;
create policy partner_requests_admin_read on public.partner_requests for select to authenticated using ((select public.is_admin()));
create policy partner_requests_admin_update on public.partner_requests for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.submit_partner_request(p jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if coalesce(length(trim(p ->> 'business_name')), 0) < 2 then raise exception 'Thiếu tên cửa hàng'; end if;
  if coalesce(p ->> 'email', '') !~ '^\S+@\S+\.\S+$' then raise exception 'Email chưa đúng'; end if;
  if coalesce(p ->> 'phone', '') !~ '^\+?[0-9]{9,14}$' then raise exception 'Số điện thoại chưa đúng'; end if;
  insert into public.partner_requests (business_name, contact_name, email, phone, province, branches, categories, message)
  values (left(trim(p ->> 'business_name'), 160), left(p ->> 'contact_name', 120), lower(trim(p ->> 'email')), p ->> 'phone',
          left(p ->> 'province', 80), left(p ->> 'branches', 2000),
          coalesce((select array_agg(left(x, 60)) from jsonb_array_elements_text(coalesce(p -> 'categories', '[]')) x), '{}'),
          left(p ->> 'message', 2000))
  returning id into v_id;
  return v_id;
end; $$;

-- ========== 6. Admin tạo tài khoản (cho nhà cung cấp hoặc người dùng) ==========
create or replace function public.admin_create_account(p_email text, p_password text, p_full_name text, p_role text default 'seller', p_supplier_id bigint default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid := gen_random_uuid(); v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên được tạo tài khoản'; end if;
  if v_email !~ '^\S+@\S+\.\S+$' then raise exception 'Email chưa đúng'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Mật khẩu cần ít nhất 6 ký tự'; end if;
  if p_role not in ('user', 'seller', 'editor', 'admin') then raise exception 'Vai trò không hợp lệ'; end if;
  if exists (select 1 from auth.users where email = v_email) then raise exception 'Email này đã có tài khoản'; end if;

  insert into public.role_invites (email, role, note) values (v_email, p_role, 'Tạo bởi quản trị viên')
  on conflict (email) do update set role = excluded.role;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email, crypt(p_password, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_full_name), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid, v_uid::text, jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  if p_supplier_id is not null then update public.suppliers set owner_id = v_uid where id = p_supplier_id; end if;
  return v_uid;
end; $$;

create or replace function public.admin_set_password(p_user_id uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên được đặt lại mật khẩu'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Mật khẩu cần ít nhất 8 ký tự'; end if;
  if exists (select 1 from public.profiles where id = p_user_id and role = 'admin') then raise exception 'Không đặt lại mật khẩu của quản trị viên khác tại đây'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_user_id;
end; $$;

-- ========== 7. Thống kê ==========
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Không có quyền'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'plans', (select count(*) from public.plans),
    'events', (select count(*) from public.events),
    'suppliers', (select count(*) from public.suppliers where status = 'approved'),
    'products', (select count(*) from public.supplier_products where status = 'approved'),
    'orders_new', (select count(*) from public.orders where status = 'moi'),
    'orders_active', (select count(*) from public.orders where status in ('da_xac_nhan', 'dang_giao')),
    'orders_30d', (select count(*) from public.orders where created_at > now() - interval '30 days'),
    'revenue_30d', (select coalesce(sum(total), 0) from public.orders where status = 'hoan_thanh' and created_at > now() - interval '30 days'),
    'partner_new', (select count(*) from public.partner_requests where status = 'moi'),
    'open_reports', (select count(*) from public.content_reports where status = 'open')
  );
end; $$;

create or replace function public.seller_overview(p_supplier_id bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.suppliers where id = p_supplier_id and (owner_id = auth.uid() or public.is_admin())) then
    raise exception 'Không có quyền';
  end if;
  return jsonb_build_object(
    'by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.orders where supplier_id = p_supplier_id group by status) x),
    'orders_30d', (select count(*) from public.orders where supplier_id = p_supplier_id and created_at > now() - interval '30 days'),
    'revenue_30d', (select coalesce(sum(total), 0) from public.orders where supplier_id = p_supplier_id and status = 'hoan_thanh' and created_at > now() - interval '30 days')
  );
end; $$;

-- ========== 8. Quyền gọi hàm ==========
revoke execute on function public.place_order(jsonb), public.order_notify_info(uuid), public.mark_order_notified(uuid),
  public.admin_set_order_status(uuid, text, text), public.cancel_my_order(uuid), public.admin_create_account(text, text, text, text, bigint),
  public.admin_set_password(uuid, text), public.admin_overview(), public.seller_overview(bigint), public.can_see_order(uuid) from public, anon;
grant execute on function public.place_order(jsonb), public.order_notify_info(uuid), public.mark_order_notified(uuid),
  public.admin_set_order_status(uuid, text, text), public.cancel_my_order(uuid), public.admin_create_account(text, text, text, text, bigint),
  public.admin_set_password(uuid, text), public.admin_overview(), public.seller_overview(bigint), public.can_see_order(uuid) to authenticated;
grant execute on function public.submit_partner_request(jsonb) to anon, authenticated;
