# Opus · interactive cookbook

A phone-first cookbook that learns what you like, cooks with what you have, and keeps your groceries, macros and weight in one place. It's a web app you add to your iPhone home screen, with no app store.

It runs two ways:
- **One phone, no accounts:** data stays on the phone. This is the default.
- **Two people with accounts:** a shared kitchen (fridge, grocery list, cookbook) with separate tracking you can see for each other, synced through a free Supabase project. **Setup: [SETUP.md](SETUP.md).**

## What it does

| Tab | What you get |
| --- | --- |
| **Discover** | Swipe right or left on dishes. Filter by course and **cuisine**. Ranked by what you've liked, what's in your kitchen, cost per serving, prep time and what's left of today's macros. You can also rank by *Uses my fridge*, *Cheapest*, *Quickest* or *Hit my protein*. |
| **Kitchen & filters** | Equipment you own (no grill → grill dishes never show), ingredients you never want, max time and cost. **Cooking for** profiles: add a friend's allergies and preferences and switch them on when they're over. |
| **Recipe / cook mode** | Step-by-step cooking with timers, short technique lessons (searing, folding, deglazing…), safety temperatures, and a **camera check**: snap the pan and Claude says if it looks right. The screen stays on while you cook. |
| **Done cooking** | Log how much you ate, subtract the ingredients from your fridge, save leftovers, rate the dish. Anything that runs out goes on the grocery list. |
| **Fridge** | Fridge, pantry and freezer with freshness bars. *Snap my fridge* updates it from a photo. Shows how many dishes you can make right now. |
| **Grocery** | Missing ingredients rounded to real package sizes, with prices per store and a weekly budget. **Photo check** of your cart ("got 6 of 7, missing cilantro"). **Receipt scan** saves what you actually paid, per store. |
| **Cookbook** | Saved, **Top rated** (sorted by stars, both people's ratings and the average), Cooked, Our recipes and All, with cuisine and course filters. *Plan* adds a dish's missing ingredients to the list. |
| **Add recipe** | Paste a **link** (recipe sites, Instagram, TikTok, YouTube) and the server reads it. Or use **screenshots** or a **screen recording** of a reel, or pasted text. If a post has no ingredient list, Claude writes the full recipe and labels it. |
| **Track** | Calories, protein, carbs and fat against your goals, weight trend, steps, activities and burned calories. Log meals from a recipe, by describing them, or by entering macros. With accounts, tap the other person's name to see their day (view only). |

There are 31 starter recipes across mains, sides, apps, desserts and breakfast from about a dozen cuisines. Each has macros calculated from its ingredients.

## Run it

```bash
npm install
npm run dev      # open the printed URL; use the Network URL to try it on your phone
npm test         # unit tests (scoring, filters, allergens, inventory, prices, two-phone sync, page reading) + database permission checks
npm run mock-server   # local stand-in for Supabase; run the app with VITE_MOCK_SERVER=http://localhost:8787 to try two accounts
npm run build    # production build in dist/
```

## Put it online (GitHub Pages)

1. Create an empty repo on GitHub (for example `mise-cookbook`) and push this folder to `main`.
2. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` runs the tests, builds and deploys to `https://<your-username>.github.io/<repo-name>/`.
4. On your iPhone, open that link in Safari → Share → **Add to Home Screen**.

## Turn on the AI features

The camera check, grocery photo check, fridge photo, receipt scan, recipe import and "describe a meal" use the Claude API.

- **With accounts (SETUP.md):** the key is a secret on your Supabase server and phones never hold it. Only signed-in members (optionally only listed emails) can use it.
- **One phone, no accounts:** in the app, open Settings (gear icon on Discover) and paste a Claude API key from console.anthropic.com. It's saved only in your phone's app storage. It is never in the code, the repo or a backup file. Give the key a monthly spending limit in the console.
- **Key on a server instead:** deploy `proxy/worker.js` as a free Cloudflare Worker (steps are in the file), then put its URL and token in Settings and clear the key.

The default model is `claude-sonnet-5-5`. You can change it in Settings.

## How the recommendations work

1. **Hard filters** remove dishes that need equipment you don't have, contain an allergen of anyone switched on in *Cooking for* (including hidden sources like fish sauce, oyster sauce or peanut oil), hit an avoid word, or go over your time or cost limit.
2. **Score** = taste + fridge match + cost + ease + goal fit. The weights depend on the ranking mode (`src/lib/core.ts → MODE_WEIGHTS`).
   - **Taste** is learned. Each dish has features (cuisine, course, its 4 heaviest ingredients, diet tags like `poultry`). A swipe right adds to those features, a swipe left subtracts a little, and a cooked rating counts more than a swipe.
   - **Fridge match** is the share of non-staple ingredients you have at least 60% of. Salt, pepper, oil and water are assumed on hand.
   - **Goal fit** favors protein-dense dishes when you're short on protein today and penalizes dishes that would push you past your calories.
3. Skipped dishes come back after 7 days. Liked dishes move to your Cookbook.

## Data and accuracy notes

- Nutrition (`src/data/ingredients.ts`) is per 100 g, rounded from USDA FoodData Central for the raw or as-sold form. Treat it as a good estimate, not a lab result. Ingredients in imported recipes that don't match the table get an AI estimate, labeled in the app.
- Built-in prices are rough US estimates. **Receipt scans replace them** with what you paid at each store, and the grocery tab tells you how many prices come from your receipts.
- Allergen filtering depends on the ingredient data. The app tells you to check package labels, because it can't know about cross-contact or a brand that changed its recipe.
- The camera check judges what's visible (color, size, texture). It never says meat is safe; steps with meat list a thermometer temperature.
- Steps and workouts are typed in. A web app can't read Apple Health. That would need a native iOS app or a Shortcut, which is a possible next step.

## Project layout

```
src/
  data/        ingredients (nutrition, prices, allergens, pack sizes), 31 recipes, technique lessons
  lib/core.ts  macros, filters, allergens, fridge matching, inventory deduction, prices, taste model, scoring
  lib/store.ts app state saved to localStorage (zustand), split into shared kitchen / personal / partner view
  lib/sync.ts  per-item two-way sync with offline queue and live updates
  lib/account.ts, lib/backend.ts  sign-in, households, Supabase (or the local mock server)
  lib/claude.ts Claude calls: step check, grocery check, fridge photo, receipt, recipe import (link/screenshots/video/text), meal estimate
  screens/     Discover, Filters, RecipeView (+ cook mode), Cooked, Fridge, Grocery, Scan, Cookbook, Import, Tracker, Settings
supabase/migrations  tables + row-level security (who can read and change what)
supabase/functions   claude (proxy holding the API key) and fetch-recipe (reads links, incl. Instagram captions)
supabase/tests       permission checks run against a real Postgres engine (PGlite)
proxy/worker.js      older option for the one-phone mode: a Cloudflare Worker holding your API key
```

## Ideas for next

- Live store prices from store APIs (Kroger, which owns Fry's, has a developer API) through the proxy
- Weekly meal planner that fills the grocery list for the whole week
- Hestia hook: "Hey Hestia, what can I make tonight?" calling the same scoring
- A native iOS wrapper for Apple Health steps and workouts
