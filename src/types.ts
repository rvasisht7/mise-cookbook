export type Course = 'Mains' | 'Sides' | 'Apps' | 'Desserts' | 'Breakfast';
export const COURSES: Course[] = ['Mains', 'Sides', 'Apps', 'Desserts', 'Breakfast'];

export type Allergen =
  | 'peanut' | 'tree_nut' | 'dairy' | 'egg' | 'soy' | 'gluten' | 'fish' | 'shellfish' | 'sesame';
export const ALLERGENS: { code: Allergen; label: string }[] = [
  { code: 'peanut', label: 'Peanuts' },
  { code: 'tree_nut', label: 'Tree nuts' },
  { code: 'dairy', label: 'Dairy' },
  { code: 'egg', label: 'Eggs' },
  { code: 'soy', label: 'Soy' },
  { code: 'gluten', label: 'Gluten / wheat' },
  { code: 'fish', label: 'Fish' },
  { code: 'shellfish', label: 'Shellfish' },
  { code: 'sesame', label: 'Sesame' }
];

export type Location = 'fridge' | 'pantry' | 'freezer';
export type BaseUnit = 'g' | 'piece';

/** One row of the ingredient table. Nutrition is per 100 g. */
export interface IngredientInfo {
  key: string;
  name: string;
  unit: BaseUnit;
  /** grams per piece, for piece-based ingredients */
  gPerPiece?: number;
  /** label for one piece, e.g. "clove" */
  pieceLabel?: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  loc: Location;
  shelfDays: number;
  /** default price estimate in USD per 100 g (unit g) or per piece */
  price: number;
  allergens?: Allergen[];
  /** diet tags such as pork, beef, poultry, seafood, meat */
  tags?: string[];
  /** assumed to always be on hand (salt, pepper, cooking oil, water) */
  staple?: boolean;
}

export interface RecipeIngredient {
  /** key into the ingredient table, or a free-text id for imported unknowns */
  k: string;
  /** amount in the ingredient's base unit (grams or pieces) */
  amt: number;
  /** what the cook reads, e.g. "1.5 lb boneless chicken thighs" */
  text: string;
  optional?: boolean;
  /** for imported ingredients not in the table: AI-estimated nutrition per 100 g */
  custom?: { name: string; kcal: number; p: number; c: number; f: number; allergens?: Allergen[]; tags?: string[] };
}

export interface RecipeStep {
  title: string;
  text: string;
  timerMin?: number;
  technique?: string;
  /** what a good result looks like, used by the camera check */
  check?: string;
  safety?: string;
}

export interface Recipe {
  id: string;
  name: string;
  cuisine: string;
  course: Course;
  servings: number;
  timeMin: number;
  difficulty: 1 | 2 | 3;
  equipment: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  color: string;
  blurb?: string;
  source: 'starter' | 'mine' | 'imported' | 'ai';
  sourceNote?: string;
}

export interface Macros { kcal: number; p: number; c: number; f: number }

export interface InventoryItem {
  id: string;
  key?: string;
  name: string;
  amount: number;
  unit: BaseUnit;
  loc: Location;
  addedAt: number;
  expiresAt?: number;
  /** leftovers of a recipe */
  leftoverOf?: string;
  leftoverMacros?: Macros;
}

export interface GroceryItem {
  id: string;
  addedAt?: number;
  key?: string;
  name: string;
  amount: number;
  unit: BaseUnit;
  forRecipes: string[];
  checked: boolean;
}

export interface PricePoint {
  id: string;
  key?: string;
  name: string;
  store: string;
  /** USD per 100 g (g items) or per piece */
  unitPrice: number;
  paid: number;
  date: number;
}

export interface Person {
  id: string;
  name: string;
  allergies: Allergen[];
  /** free text: ingredient names, tags like "pork", cuisines */
  avoid: string[];
  /** set when this profile belongs to an account in the household ('local' when there are no accounts) */
  memberId?: string;
  /** derived on this device: true when memberId is the signed-in user. Never synced. */
  isMe?: boolean;
  /** derived on this device from your cookingFor list. Never synced. */
  active?: boolean;
}

export interface Rating { rating?: number; note?: string; at: number }

export interface Member { userId: string; name: string }

export interface Account {
  userId: string;
  email: string;
  householdId: string;
  householdName: string;
  inviteCode: string;
  displayName: string;
}

/** What you can see of another household member. Read-only. */
export interface PartnerData {
  name: string;
  meals: MealLog[];
  weights: { date: string; lb: number }[];
  activities: ActivityLog[];
  ratings: Record<string, Rating>;
  steps: Record<string, number>;
  saved: string[];
  goals?: Goals;
}

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'saving' | 'offline' | 'error';

export interface MealLog {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  recipeId?: string;
  servings: number;
  macros: Macros; // totals for what was eaten
  estimated?: boolean;
}

export interface ActivityLog { id: string; date: string; name: string; minutes: number; kcal?: number }

export interface Goals {
  kcal: number;
  p: number;
  c: number;
  f: number;
  steps: number;
  weightLb?: number;
}

export type SortMode = 'best' | 'cheapest' | 'quickest' | 'fridge' | 'protein';

export interface Settings {
  apiKey: string;
  model: string;
  proxyUrl: string;
  proxyToken: string;
  stores: string[];
  homeStore: string;
  weeklyBudget: number;
  maxTimeMin: number;
  maxCostPerServing: number;
}
