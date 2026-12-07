-- Bucket public pour les photos de recette (lecture publique, écriture réservée
-- au compte authentifié).
insert into storage.buckets (id, name, public)
values ('recipe-photos', 'recipe-photos', true)
on conflict (id) do nothing;

create policy "public read recipe photos" on storage.objects
  for select using (bucket_id = 'recipe-photos');

create policy "authenticated insert recipe photos" on storage.objects
  for insert with check (bucket_id = 'recipe-photos' and auth.role() = 'authenticated');

create policy "authenticated update recipe photos" on storage.objects
  for update using (bucket_id = 'recipe-photos' and auth.role() = 'authenticated');

create policy "authenticated delete recipe photos" on storage.objects
  for delete using (bucket_id = 'recipe-photos' and auth.role() = 'authenticated');
