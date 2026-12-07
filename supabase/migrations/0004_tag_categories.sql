-- Catégorie de tag, pour regrouper "type de plat" / "régime" dans les filtres (phase 3).
alter table tags add column if not exists category text not null default 'autre'
  check (category in ('typeDePlat', 'regime', 'autre'));
