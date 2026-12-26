-- Permet de lire les ingrédients/unités/tags/matériels/catégories "personnalisés"
-- (owner_id non null) d'un ami lorsqu'ils sont utilisés dans une recette qu'on peut
-- déjà voir grâce à l'amitié (cf. 0015_friendships.sql). Sans ça, un ingrédient
-- "maison" créé par un ami (donc pas dans la bibliothèque commune) ne s'affichait
-- pas correctement sur ses recettes vues côté ami. Ces policies s'ajoutent aux
-- policies existantes "select common or own ..." (combinées en OR), elles ne les
-- remplacent pas.

create policy "select ingredients used in friend recipes" on ingredients for select using (
  exists (
    select 1 from recipe_ingredients ri
    join recipes r on r.id = ri.recipe_id
    where ri.ingredient_id = ingredients.id and are_friends(auth.uid(), r.owner_id)
  )
);

create policy "select ingredient_groups used in friend recipes" on ingredient_groups for select using (
  exists (
    select 1 from ingredients i
    join recipe_ingredients ri on ri.ingredient_id = i.id
    join recipes r on r.id = ri.recipe_id
    where i.group_id = ingredient_groups.id and are_friends(auth.uid(), r.owner_id)
  )
);

create policy "select units used in friend recipes" on units for select using (
  exists (
    select 1 from recipe_ingredients ri
    join recipes r on r.id = ri.recipe_id
    where ri.unit_id = units.id and are_friends(auth.uid(), r.owner_id)
  )
);

create policy "select tags used in friend recipes" on tags for select using (
  exists (
    select 1 from recipe_tags rt
    join recipes r on r.id = rt.recipe_id
    where rt.tag_id = tags.id and are_friends(auth.uid(), r.owner_id)
  )
);

create policy "select tag_categories used in friend recipes" on tag_categories for select using (
  exists (
    select 1 from tags t
    join recipe_tags rt on rt.tag_id = t.id
    join recipes r on r.id = rt.recipe_id
    where t.category_id = tag_categories.id and are_friends(auth.uid(), r.owner_id)
  )
);

create policy "select materials used in friend recipes" on materials for select using (
  exists (
    select 1 from recipe_materials rm
    join recipes r on r.id = rm.recipe_id
    where rm.material_id = materials.id and are_friends(auth.uid(), r.owner_id)
  )
);
