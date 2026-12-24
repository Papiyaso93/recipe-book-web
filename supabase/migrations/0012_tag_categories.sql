-- Remplace la catégorie de tag fixe (enum text) par une table dédiée,
-- sur le même modèle partagé/perso que ingredient_groups (owner_id nullable).

create table if not exists tag_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table tag_categories enable row level security;

create policy "select common or own tag_categories" on tag_categories for select using (owner_id is null or owner_id = auth.uid());
create policy "insert own tag_categories" on tag_categories for insert with check (owner_id = auth.uid());
create policy "update own tag_categories" on tag_categories for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own tag_categories" on tag_categories for delete using (owner_id = auth.uid());

alter table tag_categories add constraint tag_categories_name_owner_key unique (name, owner_id);

insert into tag_categories (name, owner_id) values
  ('Type de plat', null),
  ('Régime', null),
  ('Autre', null);

alter table tags add column if not exists category_id uuid references tag_categories(id);

update tags t set category_id = tc.id
from tag_categories tc
where tc.owner_id is null and (
  (t.category = 'typeDePlat' and tc.name = 'Type de plat') or
  (t.category = 'regime' and tc.name = 'Régime') or
  (t.category = 'autre' and tc.name = 'Autre')
);

alter table tags alter column category_id set not null;
alter table tags drop column category;

grant select, insert, update, delete on tag_categories to authenticated;
