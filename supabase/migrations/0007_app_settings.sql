-- Stocke des réglages simples propres au compte (ex: clé API Anthropic pour l'import photo),
-- équivalent du Keychain de l'app iOS mais côté Supabase (accès réservé au compte authentifié).
create table if not exists app_settings (
  key text primary key,
  value text not null
);

alter table app_settings enable row level security;

create policy "authenticated full access" on app_settings
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

grant select, insert, update, delete on app_settings to authenticated;
