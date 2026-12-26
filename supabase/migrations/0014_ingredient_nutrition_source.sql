-- Permet à un ingrédient précis (ex: "Bœuf Wellington") de reprendre les valeurs
-- nutritionnelles et les conversions d'un ingrédient de référence (ex: "Bœuf cru")
-- au lieu de les ressaisir ou de perdre la précision du nom. Un seul niveau de
-- chaînage est autorisé : un ingrédient qui a déjà une source ne peut pas lui-même
-- servir de source (vérifié côté application, pas en base).

alter table ingredients
  add column if not exists nutrition_source_id uuid references ingredients(id) on delete set null,
  add constraint ingredients_nutrition_source_not_self check (nutrition_source_id is null or nutrition_source_id <> id);
