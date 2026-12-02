-- Thu hẹp quyền gọi hàm: Supabase mặc định cấp EXECUTE trực tiếp cho anon/authenticated.
-- Hàm trigger: không ai cần gọi qua API (trigger vẫn chạy bình thường).
revoke execute on function public.audit_status_change(), public.guard_profile_role(), public.guard_supplier(),
  public.guard_supplier_product(), public.handle_new_user(), public.touch_updated_at(), public.chunk_norm() from anon, authenticated;
-- Hàm cho biên tập viên / người bán: không cho khách chưa đăng nhập gọi (bên trong vẫn kiểm tra quyền).
revoke execute on function public.admin_overview(), public.rebuild_knowledge(), public.seller_stats(bigint), public.current_role_name() from anon;
-- Các hàm còn lại mở cho khách là CÓ CHỦ ĐÍCH: search_knowledge, ai_find_cached, ai_store_answer, ai_register_hit,
-- ai_feedback, log_ai_query, get_shared_plan, set_shared_item_status, log_lead, report_content, is_editor, is_admin.
