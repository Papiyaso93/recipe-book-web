# Design system — Gohan (recipe-book-web)

Ce fichier doit rester à jour : toute évolution de token ou de composant partagé listé ici
doit être reportée dans ce document dans la même PR.

## Tokens de couleur

Définis dans `src/app/globals.css` (`@theme inline`), exposés comme classes Tailwind
(`bg-accent`, `text-ink`, `border-border`, etc.).

| Token | Valeur | Usage |
|---|---|---|
| `background` | `#f7f8f3` | fond de page |
| `surface` | `#ffffff` | cartes, modales, inputs |
| `border` | `#e3e6dc` | bordures |
| `accent` | `#639922` | couleur de marque, action primaire |
| `accent-tint` | `#173404` | texte sur fond accent clair (`bg-accent/10`) |
| `secondary` | `#c2703d` | accents secondaires (badges, catégories) — casse le "tout vert" |
| `secondary-tint` | `#5c2e13` | texte sur fond secondary clair |
| `danger` | `#c0392b` | erreurs, suppression |
| `danger-tint` | `#5c1912` | texte sur fond danger clair |
| `warning` | `#b7791f` | avertissements |
| `warning-tint` | `#4a3009` | texte sur fond warning clair |
| `ink` | `#2c2c2a` | texte principal |
| `ink-muted` | `#6b6d63` | texte secondaire/légendes uniquement (jamais pour du contenu lu) |

Ne jamais utiliser de couleurs Tailwind brutes (`red-600`, `gray-500`, `amber-700`...) — toujours
un token ci-dessus.

## Typographie

Utilities définies dans `globals.css` (`@utility`), à utiliser à la place de tailles ad hoc.

| Classe | Taille/poids | Usage |
|---|---|---|
| `text-display` | 26px / 700 | titre de page (Recettes, Tags, Ingrédients...) |
| `text-h1` | 20px / 600 | titre d'écran secondaire (modale pleine page) |
| `text-h2` | 16px / 600 | titre de carte/section |
| `text-body` | 14px / 400 | texte courant |
| `text-caption` | 12px / 400, `ink-muted` | légendes, aide |
| `text-label` | 11px / 600 uppercase, `ink-muted` | labels de champ |

## Rayons

- `rounded-xl` (12px) : boutons, inputs, contrôles
- `rounded-2xl` (16px) : cartes, modales
- `rounded-full` : pills/badges

## Icônes

Toutes via `src/components/icons.tsx` (réexport `lucide-react`). Échelle de taille :

| Classe | Taille |
|---|---|
| `h-3.5 w-3.5` (sm) | 14px |
| `h-4 w-4` (md, défaut) | 16px |
| `h-5 w-5` (lg) | 20px |
| `h-6 w-6` (xl) | 24px |

Ne pas utiliser de valeurs arbitraires (`h-[18px]`, `h-[22px]`...).

## Composants partagés

- **`Button`** (`src/components/Button.tsx`) — variantes `primary` / `secondary` /
  `destructive` / `ghost`. Remplace tout bouton stylé à la main.
- **`TextField`** / **`TextAreaField`** (`src/components/TextField.tsx`) — champ texte avec
  label et erreur intégrés. Remplace tout `<input>`/`<textarea>` stylé à la main.
- **`InlineSelect`** (`src/components/InlineSelect.tsx`) — sélecteur dropdown, même look que
  `TextField` (bordure, rayon, focus).
- **`EmptyState`** (`src/components/EmptyState.tsx`) — état vide avec icône OU illustration,
  titre, description, action optionnelle (via `Button`).

## Statut de migration

Migré : Tags, Matériels, Ingrédients, Recettes (liste, nouvelle, édition, fiche, mode cuisine),
Liste de courses, Compte, Réglages, Login, Onboarding (AuthGate), AppShell (sidebar), modale de
création de recette, import photo/lien/texte, bouton de partage.

Tous les tokens couleur bruts (`red-*`, `amber-*`, `neutral-*`) et les 5 emoji ⚠️ restants ont été
remplacés app-wide. Les tailles d'icônes arbitraires ont été ramenées sur l'échelle sm/md/lg/xl
partout où elles correspondaient à une vraie icône (pas à un avatar/checkbox/case décorative).

Volontairement laissés en l'état (molécules distinctes, pas des boutons génériques) :
- Les chips de filtre multi-sélection (Matériels/Ingrédients, `RecipeFilterPanel`, `MaterialPicker`)
  et les toggles "Filtres"/"Trier"/"Affichage" à état actif/inactif.
- Les liens ghost "+ Ajouter un tag/ingrédient/matériel/étape" déjà cohérents (`text-accent`,
  `text-xs font-semibold`), les items de menu dropdown (`rounded-md`, `hover:bg-background`).
- Les boutons d'upload de fichier (`<label>` stylé, ne peuvent pas être un `<Button>`).

Points identifiés par l'audit encore ouverts :
- Illustrations (type unDraw) pour les empty states : pas encore sourcées/intégrées.
- Dark mode : prévu après le responsiveness (cf roadmap), pas dans ce chantier.
- `react-hooks/set-state-in-effect` : pattern pré-existant répandu dans le codebase (13 occurrences
  au dernier `eslint`), non lié au design system, non traité ici.
