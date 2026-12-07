create table if not exists shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid references ingredients(id) on delete set null,
  raw_name text,
  quantity double precision,
  unit_id uuid references units(id) on delete set null,
  is_checked boolean not null default false,
  created_at timestamptz not null default now()
);

alter table shopping_list_items enable row level security;

create policy "authenticated full access" on shopping_list_items
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

grant select, insert, update, delete on shopping_list_items to authenticated;
