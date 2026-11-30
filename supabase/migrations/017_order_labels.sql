-- 017: Đổi chữ hiển thị trạng thái ("Đang xử lý", "chờ thanh toán")
update public.order_events set note = 'Khách chọn chuyển khoản, chờ thanh toán' where note = 'Khách chọn chuyển khoản, chờ nhận tiền';
create or replace function public.cancel_my_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'da_huy' where id = p_order_id and user_id = auth.uid() and status = 'moi';
  if not found then raise exception 'Chỉ hủy được đơn đang xử lý. Đơn đã xác nhận, vui lòng liên hệ shop hoặc hỗ trợ để hủy'; end if;
  insert into public.order_events (order_id, status, note, by_user) values (p_order_id, 'da_huy', 'Khách hủy đơn', auth.uid());
end; $$;
