-- Les articles de la liste de courses ne pointaient que vers recipe_ingredient_id.
-- Modifier une recette supprime puis recrée toutes ses lignes recipe_ingredients
-- (nouveaux IDs), ce qui cassait ce lien : l'app affichait alors "Recette
-- supprimée" pour des recettes bien réelles. On lie désormais l'article
-- directement à la recette, qui ne change pas d'ID lors d'une modification.
alter table shopping_list_items add column if not exists recipe_id uuid references recipes(id) on delete set null;

update shopping_list_items sli
set recipe_id = ri.recipe_id
from recipe_ingredients ri
where sli.recipe_ingredient_id = ri.id
  and sli.recipe_id is null;
