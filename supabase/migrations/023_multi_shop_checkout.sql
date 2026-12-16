-- 023: Đặt hàng nhiều cửa hàng cùng lúc, thanh toán một lần cho Nghi Lễ Việt.
--      Mỗi cửa hàng vẫn có đơn riêng; các đơn cùng một lần đặt có chung mã thanh toán (checkout_code).
alter table public.orders add column if not exists checkout_code text;
create index if not exists orders_checkout_code_idx on public.orders(checkout_code);

create or replace function public.place_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb; v_prod record; v_price bigint; v_opt text; v_qty int;
  v_order uuid; v_code text; v_out jsonb := '[]'; v_sup bigint; v_ck text;
begin
  if v_uid is null then raise exception 'Bạn cần đăng nhập để đặt hàng'; end if;
  if coalesce(length(trim(p ->> 'customer_name')), 0) < 2 then raise exception 'Thiếu họ tên người nhận'; end if;
  if coalesce(p ->> 'phone', '') !~ '^\+?[0-9]{9,14}$' then raise exception 'Số điện thoại chưa đúng'; end if;
  if coalesce(length(trim(p ->> 'address')), 0) < 6 then raise exception 'Thiếu địa chỉ giao hàng'; end if;
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') = 0 then raise exception 'Giỏ hàng trống'; end if;
  if jsonb_array_length(p -> 'items') > 40 then raise exception 'Giỏ hàng quá nhiều món'; end if;

  -- Một lần thanh toán có thể gồm đơn của nhiều cửa hàng: cùng mã thanh toán để khách chuyển khoản một lần
  v_ck := 'TT' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
  for v_sup in
    select distinct sp.supplier_id from jsonb_array_elements(p -> 'items') e
    join public.supplier_products sp on sp.id = (e ->> 'product_id')::bigint
  loop
    v_code := 'NLV' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
    insert into public.orders (code, checkout_code, user_id, supplier_id, payment_status, customer_name, phone, address, deliver_on, deliver_time, note)
    values (v_code, v_ck, v_uid, v_sup, case when p ->> 'payment' = 'chuyen_khoan' then 'chuyen_khoan' else 'cod' end, left(trim(p ->> 'customer_name'), 120), p ->> 'phone', left(trim(p ->> 'address'), 300),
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
    v_out := v_out || jsonb_build_object('id', v_order, 'code', v_code, 'supplier_id', v_sup, 'checkout_code', v_ck);
  end loop;
  if jsonb_array_length(v_out) = 0 then raise exception 'Không tìm thấy sản phẩm trong giỏ'; end if;
  return v_out;
end; $$;
