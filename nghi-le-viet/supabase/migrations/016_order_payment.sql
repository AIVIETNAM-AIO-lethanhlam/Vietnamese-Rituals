-- 016: Trạng thái thanh toán của đơn + shop (chủ nhà cung cấp) tự cập nhật đơn của mình
alter table public.orders add column if not exists payment_status text not null default 'cod';
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check check (payment_status in ('cod', 'chuyen_khoan', 'da_thanh_toan'));
create index if not exists orders_payment_idx on public.orders (payment_status);

-- Đặt hàng: khách chọn thanh toán khi nhận hàng (cod) hoặc chuyển khoản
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
    insert into public.orders (code, user_id, supplier_id, payment_status, customer_name, phone, address, deliver_on, deliver_time, note)
    values (v_code, v_uid, v_sup, case when p ->> 'payment' = 'chuyen_khoan' then 'chuyen_khoan' else 'cod' end, left(trim(p ->> 'customer_name'), 120), p ->> 'phone', left(trim(p ->> 'address'), 300),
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

-- Cập nhật đơn: quản trị viên hoặc chủ cửa hàng của đơn đó. Đổi giao hàng và/hoặc thanh toán, có ghi lịch sử.
create or replace function public.update_order(p_order_id uuid, p_status text default null, p_payment text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_o public.orders;
begin
  select * into v_o from public.orders where id = p_order_id;
  if not found then raise exception 'Không tìm thấy đơn'; end if;
  if not (public.is_admin() or exists (select 1 from public.suppliers s where s.id = v_o.supplier_id and s.owner_id = auth.uid())) then
    raise exception 'Bạn không có quyền cập nhật đơn này';
  end if;
  if p_status is not null and p_status not in ('moi', 'da_xac_nhan', 'dang_giao', 'hoan_thanh', 'da_huy') then raise exception 'Trạng thái giao hàng không hợp lệ'; end if;
  if p_payment is not null and p_payment not in ('cod', 'chuyen_khoan', 'da_thanh_toan') then raise exception 'Trạng thái thanh toán không hợp lệ'; end if;
  if p_status is not null and p_status <> v_o.status then
    update public.orders set status = p_status where id = p_order_id;
    insert into public.order_events (order_id, status, note, by_user) values (p_order_id, p_status, left(p_note, 500), auth.uid());
  end if;
  if p_payment is not null and p_payment <> v_o.payment_status then
    update public.orders set payment_status = p_payment, paid_at = case when p_payment = 'da_thanh_toan' then now() else null end where id = p_order_id;
    insert into public.order_events (order_id, status, note, by_user) values (p_order_id, 'pay_' || p_payment, case when p_status is null then left(p_note, 500) end, auth.uid());
  end if;
end; $$;

-- Giữ tên hàm cũ để tương thích
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text, p_note text default null)
returns void language sql security definer set search_path = public as $$
  select public.update_order(p_order_id, p_status, null, p_note);
$$;

-- Tổng quan quản trị: chỉ tính đơn đã giao dịch (đang giao, giao thành công, hoặc đã thanh toán)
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
    'orders_shipping', (select count(*) from public.orders where status = 'dang_giao'),
    'orders_done_30d', (select count(*) from public.orders where status = 'hoan_thanh' and updated_at > now() - interval '30 days'),
    'orders_paid_30d', (select count(*) from public.orders where payment_status = 'da_thanh_toan' and coalesce(paid_at, updated_at) > now() - interval '30 days'),
    'revenue_30d', (select coalesce(sum(total), 0) from public.orders where status <> 'da_huy' and (payment_status = 'da_thanh_toan' or status = 'hoan_thanh') and updated_at > now() - interval '30 days'),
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
    'by_payment', (select coalesce(jsonb_object_agg(payment_status, n), '{}') from (select payment_status, count(*) n from public.orders where supplier_id = p_supplier_id and status <> 'da_huy' group by payment_status) x),
    'orders_30d', (select count(*) from public.orders where supplier_id = p_supplier_id and created_at > now() - interval '30 days'),
    'revenue_30d', (select coalesce(sum(total), 0) from public.orders where supplier_id = p_supplier_id and status <> 'da_huy' and (payment_status = 'da_thanh_toan' or status = 'hoan_thanh') and updated_at > now() - interval '30 days')
  );
end; $$;

revoke execute on function public.update_order(uuid, text, text, text) from public, anon;
grant execute on function public.update_order(uuid, text, text, text) to authenticated;
revoke execute on function public.admin_set_order_status(uuid, text, text), public.place_order(jsonb), public.admin_overview(), public.seller_overview(bigint) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text, text), public.place_order(jsonb), public.admin_overview(), public.seller_overview(bigint) to authenticated;
