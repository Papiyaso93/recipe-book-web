-- Duplication d'une recette (la sienne ou celle d'un ami) dans sa propre collection.
-- Copie la recette, ses ingrédients, tags et matériels. Les éléments communs
-- (owner_id null) sont réutilisés tels quels ; les éléments personnalisés d'un ami
-- (ingrédient, unité, tag, catégorie de tag ou matériel qu'on ne peut pas lire via les
-- policies normales) sont recréés à l'identique dans la bibliothèque de l'appelant,
-- avec correspondance par nom pour éviter les doublons. Les notes ne sont jamais
-- copiées (toujours privées, même entre amis).

create or replace function duplicate_recipe_for_user(p_recipe_id uuid) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_recipe recipes%rowtype;
  v_new_recipe_id uuid;
  v_ri record;
  v_src_ingredient ingredients%rowtype;
  v_new_ingredient_id uuid;
  v_src_unit units%rowtype;
  v_new_unit_id uuid;
  v_src_group ingredient_groups%rowtype;
  v_new_group_id uuid;
  v_tag record;
  v_src_category tag_categories%rowtype;
  v_new_category_id uuid;
  v_new_tag_id uuid;
  v_material record;
  v_new_material_id uuid;
begin
  if v_caller is null then
    raise exception 'Non authentifié';
  end if;

  select * into v_recipe from recipes where id = p_recipe_id;
  if not found then
    raise exception 'Recette introuvable';
  end if;

  if v_recipe.owner_id <> v_caller and not are_friends(v_caller, v_recipe.owner_id) then
    raise exception 'Accès refusé';
  end if;

  insert into recipes (
    owner_id, name, photo_url, photo_focus_x, photo_focus_y, photo_zoom_scale,
    servings, prep_time_minutes, cook_time_minutes, steps, source_url, is_favorite
  ) values (
    v_caller, v_recipe.name, v_recipe.photo_url, v_recipe.photo_focus_x, v_recipe.photo_focus_y,
    v_recipe.photo_zoom_scale, v_recipe.servings, v_recipe.prep_time_minutes, v_recipe.cook_time_minutes,
    v_recipe.steps, v_recipe.source_url, false
  ) returning id into v_new_recipe_id;

  for v_ri in select * from recipe_ingredients where recipe_id = p_recipe_id order by position loop
    v_new_ingredient_id := null;
    if v_ri.ingredient_id is not null then
      select * into v_src_ingredient from ingredients where id = v_ri.ingredient_id;
      if v_src_ingredient.owner_id is null then
        v_new_ingredient_id := v_src_ingredient.id;
      else
        select id into v_new_ingredient_id from ingredients
          where owner_id = v_caller and name = v_src_ingredient.name;
        if v_new_ingredient_id is null then
          v_new_group_id := null;
          if v_src_ingredient.group_id is not null then
            select * into v_src_group from ingredient_groups where id = v_src_ingredient.group_id;
            if v_src_group.owner_id is null then
              v_new_group_id := v_src_group.id;
            else
              select id into v_new_group_id from ingredient_groups
                where owner_id = v_caller and name = v_src_group.name;
              if v_new_group_id is null then
                insert into ingredient_groups (owner_id, name) values (v_caller, v_src_group.name)
                  returning id into v_new_group_id;
              end if;
            end if;
          end if;
          insert into ingredients (
            owner_id, name, group_id, calories_per_100g, proteins_per_100g, carbs_per_100g,
            fat_per_100g, fiber_per_100g, grams_per_unit, grams_per_teaspoon, grams_per_tablespoon,
            nutrition_source_id
          ) values (
            v_caller, v_src_ingredient.name, v_new_group_id, v_src_ingredient.calories_per_100g,
            v_src_ingredient.proteins_per_100g, v_src_ingredient.carbs_per_100g, v_src_ingredient.fat_per_100g,
            v_src_ingredient.fiber_per_100g, v_src_ingredient.grams_per_unit, v_src_ingredient.grams_per_teaspoon,
            v_src_ingredient.grams_per_tablespoon, v_src_ingredient.nutrition_source_id
          ) returning id into v_new_ingredient_id;
        end if;
      end if;
    end if;

    v_new_unit_id := null;
    if v_ri.unit_id is not null then
      select * into v_src_unit from units where id = v_ri.unit_id;
      if v_src_unit.owner_id is null then
        v_new_unit_id := v_src_unit.id;
      else
        select id into v_new_unit_id from units where owner_id = v_caller and name = v_src_unit.name;
        if v_new_unit_id is null then
          insert into units (owner_id, name, short_label, conversion_to_grams)
            values (v_caller, v_src_unit.name, v_src_unit.short_label, v_src_unit.conversion_to_grams)
            returning id into v_new_unit_id;
        end if;
      end if;
    end if;

    insert into recipe_ingredients (
      recipe_id, ingredient_id, raw_name, quantity, unit_id, position, excluded_from_calories
    ) values (
      v_new_recipe_id, v_new_ingredient_id, v_ri.raw_name, v_ri.quantity, v_new_unit_id, v_ri.position,
      v_ri.excluded_from_calories
    );
  end loop;

  for v_tag in
    select t.* from recipe_tags rt join tags t on t.id = rt.tag_id where rt.recipe_id = p_recipe_id
  loop
    if v_tag.owner_id is null then
      v_new_tag_id := v_tag.id;
    else
      select id into v_new_tag_id from tags where owner_id = v_caller and name = v_tag.name;
      if v_new_tag_id is null then
        select * into v_src_category from tag_categories where id = v_tag.category_id;
        if v_src_category.owner_id is null then
          v_new_category_id := v_src_category.id;
        else
          select id into v_new_category_id from tag_categories
            where owner_id = v_caller and name = v_src_category.name;
          if v_new_category_id is null then
            insert into tag_categories (owner_id, name) values (v_caller, v_src_category.name)
              returning id into v_new_category_id;
          end if;
        end if;
        insert into tags (owner_id, name, category_id) values (v_caller, v_tag.name, v_new_category_id)
          returning id into v_new_tag_id;
      end if;
    end if;
    insert into recipe_tags (recipe_id, tag_id) values (v_new_recipe_id, v_new_tag_id);
  end loop;

  for v_material in
    select m.* from recipe_materials rm join materials m on m.id = rm.material_id where rm.recipe_id = p_recipe_id
  loop
    if v_material.owner_id is null then
      v_new_material_id := v_material.id;
    else
      select id into v_new_material_id from materials where owner_id = v_caller and name = v_material.name;
      if v_new_material_id is null then
        insert into materials (owner_id, name) values (v_caller, v_material.name)
          returning id into v_new_material_id;
      end if;
    end if;
    insert into recipe_materials (recipe_id, material_id) values (v_new_recipe_id, v_new_material_id);
  end loop;

  return v_new_recipe_id;
end;
$$;

grant execute on function duplicate_recipe_for_user(uuid) to authenticated;
