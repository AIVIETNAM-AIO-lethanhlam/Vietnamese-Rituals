-- 007: ảnh sản phẩm của cửa hàng (đường link https, không bắt buộc)
alter table public.supplier_products add column if not exists image_url text
  check (image_url is null or image_url ~ '^https://');
