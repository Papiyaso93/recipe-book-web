export interface Profile {
  id: string;
  pseudo: string;
  avatar_url: string | null;
  created_at: string;
}

export type FriendshipStatus = "pending" | "accepted";

export interface Friendship {
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
  responded_at: string | null;
}

export interface Recipe {
  id: string;
  owner_id: string;
  name: string;
  photo_url: string | null;
  photo_focus_x: number;
  photo_focus_y: number;
  photo_zoom_scale: number;
  servings: number;
  prep_time_minutes: number;
  cook_time_minutes: number;
  steps: string[];
  source_url: string | null;
  is_favorite: boolean;
  created_at: string;
  favorited_at: string | null;
}

export interface Unit {
  id: string;
  name: string;
  short_label: string;
  conversion_to_grams: number | null;
}

export interface IngredientGroup {
  id: string;
  name: string;
}

export interface Ingredient {
  id: string;
  name: string;
  group_id: string | null;
  owner_id: string | null;
  calories_per_100g: number;
  proteins_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g: number;
  grams_per_unit: number | null;
  grams_per_teaspoon: number | null;
  grams_per_tablespoon: number | null;
  nutrition_source_id: string | null;
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  ingredient_id: string | null;
  raw_name: string | null;
  quantity: number;
  unit_id: string | null;
  position: number;
  excluded_from_calories: boolean;
}

export interface RecipeIngredientDraft {
  ingredient_id: string | null;
  raw_name: string;
  quantity: number;
  unit_id: string | null;
  excluded_from_calories: boolean;
}

export interface TagCategoryRow {
  id: string;
  name: string;
  owner_id: string | null;
}

export interface Tag {
  id: string;
  name: string;
  emoji: string | null;
  category_id: string;
  owner_id: string | null;
}

export interface Material {
  id: string;
  name: string;
  owner_id: string | null;
}

export interface Note {
  id: string;
  recipe_id: string;
  body: string;
  created_at: string;
}

export interface DeletedRecipeSnapshot {
  recipe: Recipe;
  ingredients: RecipeIngredient[];
  tags: { recipe_id: string; tag_id: string }[];
  materials: { recipe_id: string; material_id: string }[];
  notes: Note[];
}

export interface ShoppingListItem {
  id: string;
  ingredient_id: string | null;
  raw_name: string | null;
  quantity: number | null;
  unit_id: string | null;
  is_checked: boolean;
  created_at: string;
  recipe_ingredient_id: string | null;
  recipe_id: string | null;
}
