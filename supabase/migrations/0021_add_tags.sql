-- Enrichit la bibliothèque de tags : complète "Type de plat" avec les moments du
-- repas (jusqu'ici limité à Salé/Sucré/Boisson), et ajoute une catégorie "Cuisine"
-- (origine géographique), absente jusqu'ici.

insert into tag_categories (name, owner_id) values ('Cuisine', null)
on conflict (name) where owner_id is null do nothing;

insert into tags (name, emoji, category_id)
select v.name, v.emoji, tc.id
from (values
  ('Entrée', '🥗'),
  ('Plat principal', '🍽️'),
  ('Accompagnement', '🥖'),
  ('Apéritif', '🍢'),
  ('Dessert', '🍰'),
  ('Petit-déjeuner / Brunch', '🥞')
) as v(name, emoji)
join tag_categories tc on tc.owner_id is null and tc.name = 'Type de plat'
on conflict (name) where owner_id is null do nothing;

insert into tags (name, emoji, category_id)
select v.name, v.emoji, tc.id
from (values
  ('Italienne', '🍝'),
  ('Française', '🥐'),
  ('Espagnole', '🥘'),
  ('Grecque', '🫒'),
  ('Chinoise', '🥡'),
  ('Japonaise', '🍣'),
  ('Coréenne', '🌶️'),
  ('Thaïlandaise', '🍤'),
  ('Vietnamienne', '🍜'),
  ('Indienne', '🍛'),
  ('Mexicaine', '🌮'),
  ('Moyen-Orient', '🧆'),
  ('Africaine', '🍲'),
  ('Américaine', '🍔')
) as v(name, emoji)
join tag_categories tc on tc.owner_id is null and tc.name = 'Cuisine'
on conflict (name) where owner_id is null do nothing;
