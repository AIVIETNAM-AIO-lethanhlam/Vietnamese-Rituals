-- 013/014: Trigger bảo vệ nhà cung cấp / sản phẩm cho phép quản trị viên và thao tác bảo trì phía máy chủ
-- (không có phiên người dùng, ví dụ SQL editor / migration) ghi trực tiếp. Người dùng thường đã bị RLS chặn ghi.
create or replace function public.guard_supplier()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.verified := false; new.verified_at := null; new.owner_id := auth.uid();
  else
    new.status := case when new.name is distinct from old.name or new.address is distinct from old.address then 'pending' else old.status end;
    new.verified := old.verified; new.verified_at := old.verified_at; new.owner_id := old.owner_id; new.verify_checklist := old.verify_checklist;
  end if;
  return new;
end; $$;

create or replace function public.guard_supplier_product()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then new.status := 'pending';
  elsif new.name is distinct from old.name or new.components is distinct from old.components or new.kind is distinct from old.kind then new.status := 'pending';
  else new.status := old.status; end if;
  return new;
end; $$;

update public.supplier_products set status = 'approved' where status = 'pending' and created_at > now() - interval '1 day';
update public.suppliers set owner_id = (select id from auth.users where email = 'banhang123@gmail.com')
 where slug = 'mam-cung-an-binh' and exists (select 1 from auth.users where email = 'banhang123@gmail.com');
