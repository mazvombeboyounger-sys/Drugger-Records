-- Drugger Records: run once in Supabase > SQL Editor.

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;  -- no policies: the website cannot read or change it

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null check (char_length(description) between 1 and 600),
  price numeric(10,2) not null check (price > 0),
  category text not null check (char_length(category) between 1 and 40),
  image_url text not null,
  image_path text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.products enable row level security;
create policy "anyone can view products" on public.products for select using (true);
create policy "admin adds products" on public.products for insert to authenticated with check (public.is_admin());
create policy "admin edits products" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes products" on public.products for delete to authenticated using (public.is_admin());

create table public.subscribers (
  email text primary key check (char_length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);
alter table public.subscribers enable row level security;
create policy "anyone can subscribe" on public.subscribers for insert to anon, authenticated with check (true);
create policy "admin reads subscribers" on public.subscribers for select to authenticated using (public.is_admin());

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert on public.subscribers to anon, authenticated;
grant select on public.subscribers to authenticated;

-- Image storage: public to view, admin only to change.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/jpeg','image/png','image/webp']);
create policy "admin uploads images" on storage.objects for insert to authenticated with check (bucket_id = 'products' and public.is_admin());
create policy "admin lists images" on storage.objects for select to authenticated using (bucket_id = 'products' and public.is_admin());
create policy "admin replaces images" on storage.objects for update to authenticated using (bucket_id = 'products' and public.is_admin());
create policy "admin removes images" on storage.objects for delete to authenticated using (bucket_id = 'products' and public.is_admin());

-- Your three current products. They start OUT OF STOCK with sample prices:
-- set the real price in the dashboard, then mark each one available.
insert into public.products (name, description, price, category, image_url, available) values
('Skyline Long Sleeve', 'White long sleeve with the Drugger Records Harare skyline print.', 20, 'T-Shirts', 'shirt.jpg', false),
('MAGA Camo Beanie', 'Camo knit beanie, Making Africa Great Again embroidery.', 10, 'Beanies', 'beanie.jpg', false),
('MAGA Camo Cap', 'Five panel camo cap with badge and Making Africa Great Again front.', 12, 'Caps', 'cap.jpg', false);
