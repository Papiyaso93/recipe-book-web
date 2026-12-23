-- Le pseudo doit être unique (insensible à la casse) pour permettre la recherche
-- et l'ajout d'amis à venir.
create unique index if not exists profiles_pseudo_lower_unique on profiles (lower(pseudo));
