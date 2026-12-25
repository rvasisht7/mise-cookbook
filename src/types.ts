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
  health?: Record<string, HealthDay>;
}

/** One day of numbers from Apple Health, sent by the iPhone Shortcut. */
export interface HealthDay {
  date: string;
  steps?: number;
  /** Apple Watch / iPhone active calories (movement and workouts) */
  activeKcal?: number;
  /** calories your body burns at rest */
  restingKcal?: number;
  exerciseMin?: number;
  /** when the Shortcut last sent it (ms) */
  at?: number;
}

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'saving' | 'offline' | 'error';

export type MealSlot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
export const MEAL_SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

/** Where a logged meal's numbers came from. */
export type FoodSource = 'recipe' | 'leftover' | 'barcode' | 'label' | 'restaurant' | 'photo' | 'describe' | 'manual' | 'food';
export type Confidence = 'high' | 'medium' | 'low';

/** One part of a meal, e.g. "rice, 1 cup". Lets you fix the portion of each part. */
export interface FoodItem { name: string; grams?: number; macros: Macros }

export interface MealLog {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  recipeId?: string;
  servings: number;
  macros: Macros; // totals for what was eaten
  estimated?: boolean;
  slot?: MealSlot;
  source?: FoodSource;
  items?: FoodItem[];
  confidence?: Confidence;
  /** a sentence on where the numbers came from, e.g. "Chipotle's published nutrition" */
  basis?: string;
  place?: string;
  foodId?: string;
  at?: number;
}

/** A food you've logged before (packaged item, restaurant order, your usual breakfast). */
export interface SavedFood {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  /** what one serving is, e.g. "1 bar (40 g)" */
  servingLabel: string;
  servingGrams?: number;
  /** nutrition for one serving */
  macros: Macros;
  /** per 100 g, when known (packaged foods), so you can log by weight */
  per100g?: Macros;
  source: FoodSource;
  basis?: string;
  confidence?: Confidence;
  uses: number;
  lastUsed: number;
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
  /** your private key for the Apple Health Shortcut (stays on this phone) */
  healthToken?: string;
}
