-- Ajoute la plaque à takoyaki à la bibliothèque commune de matériels.

insert into materials (name, type) values
  ('Plaque à takoyaki', 'Cuisson')
on conflict (name) where owner_id is null do update set type = excluded.type;
