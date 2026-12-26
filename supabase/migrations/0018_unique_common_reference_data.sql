-- La contrainte unique (name, owner_id) ne protège pas les éléments "communs"
-- (owner_id null) entre eux : en SQL, deux NULL ne sont jamais considérés comme
-- des doublons par une contrainte unique classique. Résultat : rien n'empêchait
-- de créer deux ingrédients/tags/matériels communs portant le même nom, par
-- exemple en "promouvant" par erreur l'ingrédient perso d'un utilisateur alors
-- qu'un commun du même nom existait déjà. Un index unique partiel (qui ne porte
-- que sur les lignes owner_id is null) comble ce trou : Postgres refusera
-- désormais explicitement la création d'un doublon commun.
--
-- Pour transformer un élément personnel d'un utilisateur en élément commun
-- (le rendre visible par tout le monde), ne jamais créer une nouvelle ligne :
-- mettre à jour sa ligne existante pour passer owner_id à null, ce qui conserve
-- son id (donc les recettes qui le référencent ne sont pas affectées) et évite
-- tout doublon. Exemple :
--   update materials set owner_id = null where id = '<uuid du matériel>';
-- Si un commun du même nom existe déjà, cet update échouera désormais avec une
-- violation de l'index ci-dessous (à résoudre manuellement : fusionner les deux
-- plutôt que les dupliquer).

create unique index if not exists ingredients_common_name_key on ingredients (name) where owner_id is null;
create unique index if not exists ingredient_groups_common_name_key on ingredient_groups (name) where owner_id is null;
create unique index if not exists units_common_name_key on units (name) where owner_id is null;
create unique index if not exists tags_common_name_key on tags (name) where owner_id is null;
create unique index if not exists tag_categories_common_name_key on tag_categories (name) where owner_id is null;
create unique index if not exists materials_common_name_key on materials (name) where owner_id is null;
