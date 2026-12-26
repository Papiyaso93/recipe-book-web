-- Amitié entre utilisateurs : demandes d'ami (en attente -> acceptée), et accès en
-- lecture seule aux recettes d'un ami une fois la demande acceptée. Un refus supprime
-- simplement la ligne "pending" (pas de statut "declined") pour permettre de renvoyer
-- une demande plus tard. Retirer un ami supprime la ligne "accepted".

create table if not exists friendships (
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (requester_id, addressee_id),
  constraint friendships_no_self check (requester_id <> addressee_id)
);

alter table friendships enable row level security;

create policy "select own friendships" on friendships for select using (
  requester_id = auth.uid() or addressee_id = auth.uid()
);
create policy "insert own friend request" on friendships for insert with check (
  requester_id = auth.uid()
);
create policy "addressee can accept" on friendships for update using (
  addressee_id = auth.uid()
) with check (
  addressee_id = auth.uid()
);
create policy "either party can delete" on friendships for delete using (
  requester_id = auth.uid() or addressee_id = auth.uid()
);

grant select, insert, update, delete on friendships to authenticated;

-- Recherche de profils par pseudo (table déjà restreinte à select own via 0008 ;
-- on ajoute une policy plus large, les deux se cumulent en OR pour le select).
create policy "select any profile for search" on profiles for select using (auth.role() = 'authenticated');

-- Fonction utilitaire pour les policies ci-dessous.
create or replace function are_friends(a uuid, b uuid) returns boolean
language sql stable as $$
  select exists (
    select 1 from friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b) or (f.addressee_id = a and f.requester_id = b))
  );
$$;

-- recipes : lecture étendue aux amis, écriture toujours réservée au propriétaire.
drop policy if exists "own recipes" on recipes;
create policy "select own or friend recipes" on recipes for select using (
  owner_id = auth.uid() or are_friends(auth.uid(), owner_id)
);
create policy "insert own recipes" on recipes for insert with check (owner_id = auth.uid());
create policy "update own recipes" on recipes for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own recipes" on recipes for delete using (owner_id = auth.uid());

-- recipe_ingredients / recipe_materials / recipe_tags : même principe (lecture via
-- recette propre ou d'un ami, écriture via recette propre uniquement). notes reste
-- inchangé (propriétaire uniquement, y compris en lecture : les notes sont privées).
drop policy if exists "via owned recipe" on recipe_ingredients;
create policy "select via owned or friend recipe" on recipe_ingredients for select using (
  exists (
    select 1 from recipes r where r.id = recipe_ingredients.recipe_id
    and (r.owner_id = auth.uid() or are_friends(auth.uid(), r.owner_id))
  )
);
create policy "insert via owned recipe" on recipe_ingredients for insert with check (
  exists (select 1 from recipes r where r.id = recipe_ingredients.recipe_id and r.owner_id = auth.uid())
);
create policy "update via owned recipe" on recipe_ingredients for update using (
  exists (select 1 from recipes r where r.id = recipe_ingredients.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = recipe_ingredients.recipe_id and r.owner_id = auth.uid())
);
create policy "delete via owned recipe" on recipe_ingredients for delete using (
  exists (select 1 from recipes r where r.id = recipe_ingredients.recipe_id and r.owner_id = auth.uid())
);

drop policy if exists "via owned recipe" on recipe_materials;
create policy "select via owned or friend recipe" on recipe_materials for select using (
  exists (
    select 1 from recipes r where r.id = recipe_materials.recipe_id
    and (r.owner_id = auth.uid() or are_friends(auth.uid(), r.owner_id))
  )
);
create policy "insert via owned recipe" on recipe_materials for insert with check (
  exists (select 1 from recipes r where r.id = recipe_materials.recipe_id and r.owner_id = auth.uid())
);
create policy "update via owned recipe" on recipe_materials for update using (
  exists (select 1 from recipes r where r.id = recipe_materials.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = recipe_materials.recipe_id and r.owner_id = auth.uid())
);
create policy "delete via owned recipe" on recipe_materials for delete using (
  exists (select 1 from recipes r where r.id = recipe_materials.recipe_id and r.owner_id = auth.uid())
);

drop policy if exists "via owned recipe" on recipe_tags;
create policy "select via owned or friend recipe" on recipe_tags for select using (
  exists (
    select 1 from recipes r where r.id = recipe_tags.recipe_id
    and (r.owner_id = auth.uid() or are_friends(auth.uid(), r.owner_id))
  )
);
create policy "insert via owned recipe" on recipe_tags for insert with check (
  exists (select 1 from recipes r where r.id = recipe_tags.recipe_id and r.owner_id = auth.uid())
);
create policy "update via owned recipe" on recipe_tags for update using (
  exists (select 1 from recipes r where r.id = recipe_tags.recipe_id and r.owner_id = auth.uid())
) with check (
  exists (select 1 from recipes r where r.id = recipe_tags.recipe_id and r.owner_id = auth.uid())
);
create policy "delete via owned recipe" on recipe_tags for delete using (
  exists (select 1 from recipes r where r.id = recipe_tags.recipe_id and r.owner_id = auth.uid())
);
