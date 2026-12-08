-- Étape 1/2 du passage au multi-compte : ajoute la table profiles et des colonnes
-- owner_id nullables partout, SANS toucher aux policies existantes.
-- Sans danger à exécuter tout de suite : l'app continue de fonctionner comme avant.
-- L'étape 2 (0009) viendra verrouiller les RLS une fois l'onboarding + le nettoyage faits.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "select own profile" on profiles for select using (id = auth.uid());
create policy "insert own profile" on profiles for insert with check (id = auth.uid());
create policy "update own profile" on profiles for update using (id = auth.uid()) with check (id = auth.uid());

grant select, insert, update on profiles to authenticated;

alter table recipes add column if not exists owner_id uuid references profiles(id);
alter table shopping_list_items add column if not exists owner_id uuid references profiles(id);
alter table app_settings add column if not exists owner_id uuid references profiles(id);
alter table ingredients add column if not exists owner_id uuid references profiles(id);
alter table ingredient_groups add column if not exists owner_id uuid references profiles(id);
alter table units add column if not exists owner_id uuid references profiles(id);
alter table materials add column if not exists owner_id uuid references profiles(id);
alter table tags add column if not exists owner_id uuid references profiles(id);
