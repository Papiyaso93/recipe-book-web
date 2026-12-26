-- Enrichit la bibliothèque commune d'ingrédients avec des produits asiatiques/
-- japonais courants, absents jusqu'ici. Valeurs sourcées CIQUAL en priorité,
-- OpenFoodFacts en repli quand CIQUAL n'a pas de fiche (produits spécifiques
-- japonais notamment) — voir la conversation pour le détail des sources par
-- ingrédient. Saké de cuisine et Daikon : confiance plus faible (une seule
-- fiche OpenFoodFacts disponible, peu de scans).

insert into ingredients (
  name, group_id, calories_per_100g, proteins_per_100g, carbs_per_100g, fat_per_100g,
  fiber_per_100g, grams_per_unit, grams_per_teaspoon, grams_per_tablespoon
)
select v.name, g.id, v.calories, v.proteins, v.carbs, v.fat, v.fiber,
  v.grams_per_unit, v.grams_per_teaspoon, v.grams_per_tablespoon
from (values
  ('Miso', 'Condiments et sauces', 188, 12.8, 18.1, 6.0, 5.4, null, 6, 18),
  ('Mirin', 'Condiments et sauces', 212, 0, 53, 0, 0, null, 6, 18),
  ('Saké de cuisine', 'Condiments et sauces', 86.6, 0, 13.3, 0, 0, null, 5, 15),
  ('Vinaigre de riz', 'Condiments et sauces', 3, 0.3, 0.3, 0.1, 0, null, 5, 15),
  ('Sauce ponzu', 'Condiments et sauces', 122, 3.3, 23, 0, 0, null, 6, 17),
  ('Dashi (poudre)', 'Condiments et sauces', 169, 29, 13, 0.3, 0, null, 3, 9),
  ('Sauce nuoc-mâm', 'Condiments et sauces', 81.2, 9.3, 10.9, 0, 0.2, null, 6, 18),
  ('Sauce hoisin', 'Condiments et sauces', 200, 0, 45, 0, 1.5, null, 7, 20),
  ('Sauce huître', 'Condiments et sauces', 72, 0, 18, 0, 0, null, 6, 18),
  ('Pâte de curry japonais', 'Condiments et sauces', 152, 3.7, 16.9, 7.3, 0, null, 7, 20),
  ('Nori', 'Autres ingrédients', 257, 30.2, 11.7, 1.77, 36.8, 3, null, null),
  ('Wakame', 'Autres ingrédients', 201, 12.2, 13.3, 1.5, 42.9, null, null, null),
  ('Kombu', 'Autres ingrédients', 222, 7.89, 24.9, 2.56, 34.1, null, null, null),
  ('Katsuobushi', 'Poissons', 369, 81, 0.5, 5.2, 0, null, null, 2),
  ('Nouilles udon', 'Produits céréaliers', 139, 5.1, 28, 0.5, 1.8, null, null, null),
  ('Nouilles soba', 'Produits céréaliers', 340, 11, 72, 0.5, 0, null, null, null),
  ('Nouilles ramen', 'Produits céréaliers', 155, 4.9, 28, 2, 2, null, null, null),
  ('Vermicelles de riz', 'Produits céréaliers', 365, 7.81, 80.5, 1, 1.2, null, null, null),
  ('Panko', 'Produits céréaliers', 369, 14, 72, 1.9, 0, null, 2, 7),
  ('Farine de riz', 'Produits céréaliers', 357, 8, 73.9, 2.5, 3.3, null, 3, 8),
  ('Fécule de pomme de terre', 'Produits céréaliers', 348, 0, 86.3, 0.2, 0, null, 3, 10),
  ('Gingembre frais', 'Herbes fraîches', 33.3, 1.1, 3.4, 1.1, 2.7, null, 2, 6),
  ('Tofu ferme', 'Autres ingrédients', 147, 14.7, 2.87, 8.5, 0, null, null, null),
  ('Edamame', 'Légumineuses', 125, 11, 6.1, 5, 4.8, null, null, null),
  ('Champignon shiitake', 'Légumes frais', 25, 2.1, 3.1, 0.5, 0, 15, null, null),
  ('Pousses de soja', 'Légumes frais', 28.3, 2.81, 3.4, 0, 1.7, null, null, null),
  ('Chou chinois', 'Légumes frais', 16.4, 1.25, 2.1, 0.2, 0.73, null, null, null),
  ('Daikon', 'Légumes frais', 23, 0.6, 0.83, 0.1, 0, null, null, null)
) as v(name, group_name, calories, proteins, carbs, fat, fiber, grams_per_unit, grams_per_teaspoon, grams_per_tablespoon)
join ingredient_groups g on g.owner_id is null and g.name = v.group_name
on conflict (name) where owner_id is null do nothing;
