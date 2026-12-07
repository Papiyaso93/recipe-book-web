-- Schéma initial Gohan Web — phase 1 (recettes, nutrition, bibliothèque d'ingrédients)
-- RLS activée partout : seules les requêtes authentifiées (compte unique pour l'instant)
-- peuvent lire/écrire. Un owner_id sera ajouté plus tard pour le multi-utilisateurs.

create table if not exists units (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_label text not null,
  conversion_to_grams double precision
);

create table if not exists ingredient_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table if not exists ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  group_id uuid references ingredient_groups(id) on delete set null,
  calories_per_100g double precision not null default 0,
  proteins_per_100g double precision not null default 0,
  carbs_per_100g double precision not null default 0,
  fat_per_100g double precision not null default 0,
  grams_per_unit double precision,
  grams_per_teaspoon double precision,
  grams_per_tablespoon double precision
);

create table if not exists materials (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table if not exists tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table if not exists recipes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  photo_url text,
  photo_focus_x double precision not null default 0.5,
  photo_focus_y double precision not null default 0.5,
  photo_zoom_scale double precision not null default 1.0,
  servings integer not null default 1,
  prep_time_minutes integer not null default 0,
  cook_time_minutes integer not null default 0,
  steps text[] not null default '{}',
  source_url text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  favorited_at timestamptz
);

create table if not exists recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid references ingredients(id) on delete set null,
  raw_name text,
  quantity double precision not null,
  unit_id uuid references units(id) on delete set null,
  position integer not null default 0
);

create table if not exists recipe_materials (
  recipe_id uuid not null references recipes(id) on delete cascade,
  material_id uuid not null references materials(id) on delete cascade,
  primary key (recipe_id, material_id)
);

create table if not exists recipe_tags (
  recipe_id uuid not null references recipes(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  primary key (recipe_id, tag_id)
);

create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- RLS : accès complet pour tout compte authentifié (un seul compte pour l'instant).
alter table units enable row level security;
alter table ingredient_groups enable row level security;
alter table ingredients enable row level security;
alter table materials enable row level security;
alter table tags enable row level security;
alter table recipes enable row level security;
alter table recipe_ingredients enable row level security;
alter table recipe_materials enable row level security;
alter table recipe_tags enable row level security;
alter table notes enable row level security;

create policy "authenticated full access" on units for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on ingredient_groups for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on ingredients for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on materials for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on tags for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on recipes for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on recipe_ingredients for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on recipe_materials for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on recipe_tags for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on notes for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
