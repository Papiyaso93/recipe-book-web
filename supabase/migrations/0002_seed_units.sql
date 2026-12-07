-- Unités de base pour la saisie des ingrédients.
insert into units (name, short_label, conversion_to_grams) values
  ('gramme', 'g', 1),
  ('kilogramme', 'kg', 1000),
  ('pièce', 'pièce', null),
  ('cuillère à café', 'c. à café', null),
  ('cuillère à soupe', 'c. à soupe', null),
  ('millilitre', 'ml', null),
  ('centilitre', 'cl', null),
  ('litre', 'l', null),
  ('pincée', 'pincée', null)
on conflict (name) do nothing;
