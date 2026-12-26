insert into tags (name, emoji, category_id)
select 'Sans lactose', '🥛', tc.id
from tag_categories tc
where tc.owner_id is null and tc.name = 'Régime'
on conflict (name) where owner_id is null do nothing;
