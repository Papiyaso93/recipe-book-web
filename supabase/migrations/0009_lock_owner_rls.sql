-- Étape 2/2 du passage au multi-compte.
-- À lancer seulement une fois que :
--   1) tu t'es reconnecté et as choisi ton pseudo (ta ligne profiles existe) ;
--   2) tu as supprimé les recettes/données pourries de test via l'app.
-- Ce script rattache tout ce qui reste à ton profil, puis verrouille les policies.

update recipes set owner_id = (select id from profiles limit 1) where owner_id is null;
update shopping_list_items set owner_id = (select id from profiles limit 1) where owner_id is null;
update app_settings set owner_id = (select id from profiles limit 1) where owner_id is null;

alter table recipes alter column owner_id set not null;
alter table shopping_list_items alter column owner_id set not null;
alter table app_settings alter column owner_id set not null;

alter table recipes alter column owner_id set default auth.uid();
alter table shopping_list_items alter column owner_id set default auth.uid();
alter table app_settings alter column owner_id set default auth.uid();
alter table ingredients alter column owner_id set default auth.uid();
alter table ingredient_groups alter column owner_id set default auth.uid();
alter table units alter column owner_id set default auth.uid();
alter table materials alter column owner_id set default auth.uid();
alter table tags alter column owner_id set default auth.uid();

alter table app_settings drop constraint if exists app_settings_pkey;
alter table app_settings add primary key (owner_id, key);

alter table ingredients drop constraint if exists ingredients_name_key;
alter table ingredients add constraint ingredients_name_owner_key unique (name, owner_id);
alter table ingredient_groups drop constraint if exists ingredient_groups_name_key;
alter table ingredient_groups add constraint ingredient_groups_name_owner_key unique (name, owner_id);
alter table units drop constraint if exists units_name_key;
alter table units add constraint units_name_owner_key unique (name, owner_id);
alter table materials drop constraint if exists materials_name_key;
alter table materials add constraint materials_name_owner_key unique (name, owner_id);
alter table tags drop constraint if exists tags_name_key;
alter table tags add constraint tags_name_owner_key unique (name, owner_id);

drop policy if exists "authenticated full access" on recipes;
create policy "own recipes" on recipes for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "authenticated full access" on shopping_list_items;
create policy "own shopping list" on shopping_list_items for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "authenticated full access" on app_settings;
create policy "own settings" on app_settings for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "authenticated full access" on ingredients;
create policy "select common or own ingredients" on ingredients for select using (owner_id is null or owner_id = auth.uid());
create policy "insert own ingredients" on ingredients for insert with check (owner_id = auth.uid());
create policy "update own ingredients" on ingredients for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own ingredients" on ingredients for delete using (owner_id = auth.uid());

drop policy if exists "authenticated full access" on ingredient_groups;
create policy "select common or own ingredient_groups" on ingredient_groups for select using (owner_id is null or owner_id = auth.uid());
create policy "insert own ingredient_groups" on ingredient_groups for insert with check (owner_id = auth.uid());
create policy "update own ingredient_groups" on ingredient_groups for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own ingredient_groups" on ingredient_groups for delete using (owner_id = auth.uid());

drop policy if exists "authenticated full access" on units;
create policy "select common or own units" on units for select using (owner_id is null or owner_id = auth.uid());
create policy "insert own units" on units for insert with check (owner_id = auth.uid());
create policy "update own units" on units for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own units" on units for delete using (owner_id = auth.uid());

drop policy if exists "authenticated full access" on materials;
create policy "select common or own materials" on materials for select using (owner_id is null or owner_id = auth.uid());
create policy "insert own materials" on materials for insert with check (owner_id = auth.uid());
create policy "update own materials" on materials for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own materials" on materials for delete using (owner_id = auth.uid());

drop policy if exists "authenticated full access" on tags;
create policy "select common or own tags" on tags for select using (owner_id is null or owner_id = auth.uid());
create policy "insert own tags" on tags for insert with check (owner_id = auth.uid());
create policy "update own tags" on tags for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own tags" on tags for delete using (owner_id = auth.uid());

drop policy if exists "authenticated full access" on recipe_ingredients;
create policy "via owned recipe" on recipe_ingredients for all using (
  exists (select 1 from recipes r where r.id = recipe_ingredients.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = recipe_ingredients.recipe_id and r.owner_id = auth.uid())
);

drop policy if exists "authenticated full access" on recipe_materials;
create policy "via owned recipe" on recipe_materials for all using (
  exists (select 1 from recipes r where r.id = recipe_materials.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = recipe_materials.recipe_id and r.owner_id = auth.uid())
);

drop policy if exists "authenticated full access" on recipe_tags;
create policy "via owned recipe" on recipe_tags for all using (
  exists (select 1 from recipes r where r.id = recipe_tags.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = recipe_tags.recipe_id and r.owner_id = auth.uid())
);

drop policy if exists "authenticated full access" on notes;
create policy "via owned recipe" on notes for all using (
  exists (select 1 from recipes r where r.id = notes.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = notes.recipe_id and r.owner_id = auth.uid())
);
