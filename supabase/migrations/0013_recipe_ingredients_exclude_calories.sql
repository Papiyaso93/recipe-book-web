-- Permet d'exclure un ingrédient du calcul des calories/macros (ex: huile de
-- friture, marinade jetée) tout en le gardant dans la liste de courses et les étapes.

alter table recipe_ingredients add column if not exists excluded_from_calories boolean not null default false;
