-- Suppression de compte, déclenchée par l'utilisateur lui-même. Supprime toutes
-- ses données applicatives dans le bon ordre (les FK owner_id -> profiles n'ont
-- pas de cascade, contrairement à profiles -> auth.users et recipe_id -> recipes
-- qui en ont déjà), puis son compte Supabase Auth. SECURITY DEFINER : nécessaire
-- pour pouvoir supprimer dans auth.users, ce qu'un rôle authenticated normal ne
-- peut pas faire.
--
-- Note : les fichiers déjà uploadés dans Storage (avatar, photos de recette) ne
-- sont pas nettoyés ici, comme c'est déjà le cas aujourd'hui pour la suppression
-- d'une recette (pas de régression, juste pas d'amélioration sur ce point précis).

create or replace function delete_own_account() returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'Non authentifié';
  end if;

  -- Cascade déjà en place depuis recipes (recipe_ingredients, recipe_tags,
  -- recipe_materials, notes) : supprimer les recettes suffit pour ces 4 tables.
  delete from shopping_list_items where owner_id = v_caller;
  delete from recipes where owner_id = v_caller;
  delete from app_settings where owner_id = v_caller;
  delete from ingredients where owner_id = v_caller;
  delete from ingredient_groups where owner_id = v_caller;
  delete from units where owner_id = v_caller;
  delete from tags where owner_id = v_caller;
  delete from tag_categories where owner_id = v_caller;
  delete from materials where owner_id = v_caller;

  -- Cascade déjà en place : profiles (-> auth.users) et friendships (-> profiles).
  delete from auth.users where id = v_caller;
end;
$$;

grant execute on function delete_own_account() to authenticated;
