-- Enrichit la bibliothèque commune de matériels (seed initial dans 0006, limité à
-- une vingtaine d'items repris de l'app iOS). Ajoute les équipements de cuisine
-- courants qui manquaient, et introduit la catégorie "Conservation".

insert into materials (name, type) values
  ('Micro-ondes', 'Cuisson'),
  ('Cocotte en fonte', 'Cuisson'),
  ('Autocuiseur / Cocotte-minute', 'Cuisson'),
  ('Marmite', 'Cuisson'),
  ('Sauteuse', 'Cuisson'),
  ('Plaque de cuisson', 'Cuisson'),
  ('Grille-pain', 'Cuisson'),
  ('Pinceau de cuisine', 'Préparation'),
  ('Entonnoir', 'Préparation'),
  ('Ciseaux de cuisine', 'Préparation'),
  ('Éplucheur', 'Préparation'),
  ('Essoreuse à salade', 'Préparation'),
  ('Presse-agrumes', 'Préparation'),
  ('Mixeur plongeant', 'Préparation'),
  ('Blender', 'Préparation'),
  ('Balance de cuisine', 'Mesure'),
  ('Thermomètre de cuisson', 'Mesure'),
  ('Papier cuisson', 'Conservation'),
  ('Film alimentaire', 'Conservation'),
  ('Papier aluminium', 'Conservation')
on conflict (name) where owner_id is null do update set type = excluded.type;
