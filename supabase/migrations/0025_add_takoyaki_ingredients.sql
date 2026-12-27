-- Complète la bibliothèque commune pour les recettes de takoyaki : ingrédients
-- manquants repérés en testant une vraie recette, plus l'unité "Sachet" pour
-- lever l'ambiguïté de "1 unité" sur les ingrédients vendus en sachet (ex.
-- levure chimique). Valeurs sourcées CIQUAL en priorité ; Pâte de wasabi et
-- Sauce à takoyaki : confiance plus faible (produits de spécialité, peu de
-- fiches de référence disponibles).

insert into units (name, short_label, conversion_to_grams) values
  ('Sachet', 'sachet', null)
on conflict (name) where owner_id is null do update set short_label = excluded.short_label, conversion_to_grams = excluded.conversion_to_grams;

insert into ingredients (
  name, group_id, calories_per_100g, proteins_per_100g, carbs_per_100g, fat_per_100g,
  fiber_per_100g, grams_per_unit, grams_per_teaspoon, grams_per_tablespoon
)
select v.name, g.id, v.calories, v.proteins, v.carbs, v.fat, v.fiber,
  v.grams_per_unit::double precision, v.grams_per_teaspoon::double precision, v.grams_per_tablespoon::double precision
from (values
  ('Poulpe (cru)', 'Fruits de mer', 82, 14.9, 2.2, 1.0, 0, null, null, null),
  ('Ciboulette', 'Herbes fraîches', 30, 3.3, 4.4, 0.7, 2.5, null, 1, 3),
  ('Farine spéciale takoyaki', 'Produits céréaliers', 350, 9, 73.7, 1, 3.2, null, 3, 10),
  ('Sauce à takoyaki', 'Condiments et sauces', 120, 1.3, 27, 0.1, 0.5, null, 6, 18),
  ('Pâte de wasabi', 'Condiments et sauces', 90, 1.5, 19, 0.8, 3, null, 5, 15)
) as v(name, group_name, calories, proteins, carbs, fat, fiber, grams_per_unit, grams_per_teaspoon, grams_per_tablespoon)
join ingredient_groups g on g.owner_id is null and g.name = v.group_name
on conflict (name) where owner_id is null do nothing;

-- Un sachet de levure chimique pèse environ 11g (format standard du commerce).
update ingredients set grams_per_unit = 11
where name = 'Levure chimique' and owner_id is null and grams_per_unit is null;
