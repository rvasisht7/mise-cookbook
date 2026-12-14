import type { Recipe, RecipeIngredient } from '../types';

const i = (k: string, amt: number, text: string, optional = false): RecipeIngredient =>
  optional ? { k, amt, text, optional } : { k, amt, text };

const RICE_STEP = {
  title: 'Start the rice',
  text: 'Rinse the rice until the water runs mostly clear. Add it to a pot with 1¼ cups water per cup of rice and a pinch of salt. Bring to a boil, cover, turn to the lowest heat and cook 15 minutes. Rest 10 minutes with the lid on.',
  timerMin: 15,
  technique: 'rice'
};

export const STARTER_RECIPES: Recipe[] = [
  // ---------------- Mains ----------------
  {
    id: 'chicken-adobo', name: 'Chicken Adobo', cuisine: 'Filipino', course: 'Mains', servings: 4, timeMin: 45, difficulty: 1,
    equipment: ['Stovetop'], color: '#3B2A1E', source: 'starter',
    blurb: 'Tangy, garlicky braised chicken. One pan and pantry staples.',
    ingredients: [
      i('chicken_thigh', 700, '1.5 lb boneless, skinless chicken thighs'),
      i('soy_sauce', 80, '⅓ cup soy sauce'),
      i('vinegar', 80, '⅓ cup white or cane vinegar'),
      i('garlic', 6, '6 cloves garlic, smashed'),
      i('bay_leaf', 3, '3 bay leaves'),
      i('black_pepper', 2, '1 tsp black peppercorns or ground pepper'),
      i('water', 120, '½ cup water'),
      i('veg_oil', 14, '1 tbsp oil'),
      i('jasmine_rice', 300, '1½ cups jasmine rice, to serve')
    ],
    steps: [
      RICE_STEP,
      { title: 'Sear the chicken', text: 'Pat the thighs dry. Heat the oil in a wide pan over medium-high until it shimmers. Lay the chicken in with space between pieces and leave it until it releases on its own, about 4 minutes per side.', timerMin: 8, technique: 'sear', check: 'Deep golden-brown crust on most of the surface, not pale or grey.' },
      { title: 'Add the garlic', text: 'Push the chicken aside, add the smashed garlic and stir 30 seconds until fragrant.', technique: 'saute' },
      { title: 'Deglaze and braise', text: 'Pour in the soy sauce, vinegar and water. Scrape up the brown bits. Add bay leaves and pepper. Don’t stir for the first 2 minutes so the vinegar mellows. Cover and simmer 20 minutes.', timerMin: 20, technique: 'deglaze', check: 'Gentle bubbles, liquid dark and glossy.' },
      { title: 'Reduce the sauce', text: 'Uncover, turn the heat to medium and simmer until the sauce thickens enough to coat a spoon, 5–8 minutes. Turn the chicken a few times.', timerMin: 7, technique: 'simmer', check: 'Sauce reduced by about half and clinging to the chicken.', safety: 'Chicken is done at 165°F (74°C) in the thickest piece.' },
      { title: 'Serve', text: 'Remove the bay leaves. Serve the chicken over rice with plenty of sauce.' }
    ]
  },
  {
    id: 'shakshuka', name: 'Shakshuka', cuisine: 'North African', course: 'Mains', servings: 3, timeMin: 30, difficulty: 1,
    equipment: ['Stovetop'], color: '#8E2B1C', source: 'starter',
    blurb: 'Eggs poached in spiced tomato and pepper sauce. Cheap and one pan.',
    ingredients: [
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('onion', 1, '1 onion, diced'),
      i('bell_pepper', 1, '1 red bell pepper, diced'),
      i('garlic', 3, '3 cloves garlic, minced'),
      i('cumin', 3, '1 tsp ground cumin'),
      i('paprika', 4, '2 tsp paprika'),
      i('chili_flakes', 1, '¼ tsp red pepper flakes'),
      i('canned_tomatoes', 800, '1 can (28 oz) crushed tomatoes'),
      i('egg', 6, '6 eggs'),
      i('salt', 3, '½ tsp salt'),
      i('feta', 50, '¼ cup crumbled feta', true),
      i('cilantro', 10, 'Handful of cilantro or parsley')
    ],
    steps: [
      { title: 'Soften the vegetables', text: 'Heat the oil in a large skillet over medium. Add onion and bell pepper with a pinch of salt and cook until soft, about 6 minutes.', timerMin: 6, technique: 'dice', check: 'Onion translucent and soft, edges lightly golden.' },
      { title: 'Bloom the spices', text: 'Add garlic, cumin, paprika and pepper flakes. Stir 1 minute until fragrant.', timerMin: 1, technique: 'bloom' },
      { title: 'Simmer the sauce', text: 'Add tomatoes and salt. Simmer 10 minutes until slightly thickened. Taste and add salt if it tastes flat.', timerMin: 10, technique: 'simmer', check: 'Thick enough that a spoon leaves a trail for a second.' },
      { title: 'Add the eggs', text: 'Make 6 wells with a spoon and crack an egg into each. Cover and cook on medium-low 5–7 minutes.', timerMin: 6, check: 'Whites fully set and opaque, yolks still glossy and wobbly.', safety: 'Cook longer if anyone eating is pregnant or immune-compromised, until yolks are firm.' },
      { title: 'Finish', text: 'Top with feta and herbs. Serve straight from the pan with bread.' }
    ]
  },
  {
    id: 'beef-broccoli', name: 'Beef & Broccoli', cuisine: 'Chinese-American', course: 'Mains', servings: 4, timeMin: 35, difficulty: 2,
    equipment: ['Stovetop'], color: '#2E3A2A', source: 'starter',
    blurb: 'Better than takeout. Thin-sliced steak and crisp broccoli in a glossy sauce.',
    ingredients: [
      i('flank_steak', 450, '1 lb flank steak'),
      i('cornstarch', 16, '2 tbsp cornstarch, divided'),
      i('broccoli', 400, '1 large head broccoli, cut into florets'),
      i('soy_sauce', 45, '3 tbsp soy sauce'),
      i('oyster_sauce', 30, '2 tbsp oyster sauce'),
      i('brown_sugar', 12, '1 tbsp brown sugar'),
      i('garlic', 3, '3 cloves garlic, minced'),
      i('ginger', 10, '1 tbsp ginger, minced'),
      i('veg_oil', 28, '2 tbsp oil'),
      i('water', 120, '½ cup water'),
      i('jasmine_rice', 300, '1½ cups rice, to serve')
    ],
    steps: [
      RICE_STEP,
      { title: 'Slice and coat the beef', text: 'Slice the steak thinly against the grain. Toss with 1 tbsp cornstarch and 1 tbsp of the soy sauce.', technique: 'rest', check: 'Thin even strips, cut across the lines in the meat.' },
      { title: 'Mix the sauce', text: 'Stir together the remaining soy sauce, oyster sauce, brown sugar, water and 1 tbsp cornstarch.' },
      { title: 'Cook the broccoli', text: 'Heat 1 tbsp oil in a wok or large pan over high. Add broccoli and 2 tbsp water, cover 2 minutes, then uncover and stir until bright green. Remove.', timerMin: 3, check: 'Bright green and crisp-tender, not olive-colored.' },
      { title: 'Sear the beef', text: 'Add the rest of the oil. Sear the beef in one layer 1–2 minutes per side, in two batches if needed.', timerMin: 3, technique: 'sear', check: 'Browned edges; it’s fine if the middle is still a little pink.' },
      { title: 'Bring it together', text: 'Add garlic and ginger for 30 seconds, then the sauce. Stir until it thickens and turns glossy, about 1 minute. Return the broccoli and toss.', technique: 'mince' }
    ]
  },
  {
    id: 'chana-masala', name: 'Chana Masala', cuisine: 'Indian', course: 'Mains', servings: 4, timeMin: 35, difficulty: 1,
    equipment: ['Stovetop'], color: '#7A3E12', source: 'starter',
    blurb: 'Spiced chickpea curry. Vegetarian, cheap, and better the next day.',
    ingredients: [
      i('veg_oil', 28, '2 tbsp oil'),
      i('onion', 1, '1 large onion, diced'),
      i('garlic', 4, '4 cloves garlic, minced'),
      i('ginger', 15, '1 tbsp ginger, minced'),
      i('cumin', 3, '1 tsp ground cumin'),
      i('garam_masala', 6, '2 tsp garam masala'),
      i('turmeric', 2, '½ tsp turmeric'),
      i('chili_powder', 2, '½ tsp chili powder or cayenne'),
      i('canned_tomatoes', 400, '1 can (14 oz) crushed tomatoes'),
      i('chickpeas', 480, '2 cans chickpeas, drained'),
      i('water', 120, '½ cup water'),
      i('lemon', 0.5, '½ lemon'),
      i('cilantro', 10, 'Cilantro, to finish'),
      i('jasmine_rice', 300, '1½ cups rice, to serve')
    ],
    steps: [
      RICE_STEP,
      { title: 'Brown the onion', text: 'Heat oil over medium. Cook the onion with a pinch of salt until deep golden, 8–10 minutes. This is where most of the flavor comes from.', timerMin: 9, technique: 'dice', check: 'Onions evenly golden-brown, not just soft.' },
      { title: 'Bloom the spices', text: 'Add garlic and ginger for 1 minute, then all the spices for 30 seconds.', timerMin: 1, technique: 'bloom' },
      { title: 'Simmer', text: 'Add tomatoes, chickpeas, water and 1 tsp salt. Simmer 15 minutes, mashing a few chickpeas against the pot to thicken.', timerMin: 15, technique: 'simmer', check: 'Thick, saucy curry rather than watery.' },
      { title: 'Finish', text: 'Squeeze in the lemon, taste for salt, and top with cilantro. Serve with rice.' }
    ]
  },
  {
    id: 'aglio-olio', name: 'Spaghetti Aglio e Olio', cuisine: 'Italian', course: 'Mains', servings: 4, timeMin: 20, difficulty: 1,
    equipment: ['Stovetop'], color: '#6B5A2E', source: 'starter',
    blurb: 'Garlic, olive oil and chili. Twenty minutes from pantry to plate.',
    ingredients: [
      i('spaghetti', 400, '14 oz spaghetti'),
      i('olive_oil', 80, '⅓ cup olive oil'),
      i('garlic', 8, '8 cloves garlic, thinly sliced'),
      i('chili_flakes', 2, '½ tsp red pepper flakes'),
      i('parsley', 15, 'Handful of parsley, chopped'),
      i('parmesan', 40, '½ cup grated parmesan'),
      i('salt', 15, 'Salt for the pasta water')
    ],
    steps: [
      { title: 'Boil the pasta', text: 'Bring a big pot of water to a boil and salt it well. Cook the spaghetti 1 minute less than the package says. Save 1 cup of pasta water before draining.', timerMin: 9, technique: 'emulsify' },
      { title: 'Toast the garlic', text: 'Meanwhile, warm the oil and garlic in a large pan over medium-low. Cook gently until the garlic is pale gold, 3–4 minutes. Add pepper flakes.', timerMin: 4, check: 'Garlic pale golden. Brown garlic tastes bitter, so pull it early.' },
      { title: 'Make the sauce', text: 'Add the drained pasta and ½ cup pasta water to the pan. Toss hard over medium heat until the sauce turns cloudy and clings to the noodles.', technique: 'emulsify', check: 'Glossy coating on the noodles, no pool of oil in the pan.' },
      { title: 'Finish', text: 'Off the heat, toss in parsley and parmesan. Add more pasta water if it looks dry.' }
    ]
  },
  {
    id: 'sheet-pan-lemon-chicken', name: 'Sheet-Pan Lemon Herb Chicken', cuisine: 'American', course: 'Mains', servings: 4, timeMin: 50, difficulty: 1,
    equipment: ['Oven'], color: '#5C6B1F', source: 'starter',
    blurb: 'Chicken and crispy potatoes on one pan. Hands-off dinner.',
    ingredients: [
      i('chicken_thigh', 800, '1¾ lb boneless, skinless chicken thighs'),
      i('potatoes', 600, '1⅓ lb baby potatoes, halved'),
      i('lemon', 1, '1 lemon'),
      i('garlic', 4, '4 cloves garlic, minced'),
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('oregano', 3, '1 tsp dried oregano'),
      i('salt', 6, '1 tsp salt'),
      i('black_pepper', 1, 'Black pepper')
    ],
    steps: [
      { title: 'Heat the oven', text: 'Heat the oven to 425°F (220°C).', timerMin: 10 },
      { title: 'Start the potatoes', text: 'Toss the potatoes with half the oil and a pinch of salt. Roast cut-side down 15 minutes.', timerMin: 15, check: 'Cut sides starting to turn golden.' },
      { title: 'Season the chicken', text: 'Toss the chicken with the rest of the oil, lemon zest and juice, garlic, oregano, salt and pepper.' },
      { title: 'Roast together', text: 'Add the chicken to the pan between the potatoes. Roast 20–25 minutes.', timerMin: 22, check: 'Chicken browned at the edges; potatoes crisp and golden underneath.', safety: 'Chicken is done at 165°F (74°C) in the thickest piece.' },
      { title: 'Rest and serve', text: 'Rest 5 minutes and spoon the pan juices over everything.', technique: 'rest' }
    ]
  },
  {
    id: 'pad-thai', name: 'Chicken Pad Thai', cuisine: 'Thai', course: 'Mains', servings: 3, timeMin: 35, difficulty: 2,
    equipment: ['Stovetop'], color: '#9A5B13', source: 'starter',
    blurb: 'Sweet, sour and salty noodles. Contains peanuts and fish sauce.',
    ingredients: [
      i('rice_noodles', 225, '8 oz flat rice noodles'),
      i('chicken_breast', 300, '⅔ lb chicken breast, thinly sliced'),
      i('egg', 2, '2 eggs'),
      i('fish_sauce', 30, '2 tbsp fish sauce'),
      i('brown_sugar', 25, '2 tbsp brown sugar'),
      i('soy_sauce', 15, '1 tbsp soy sauce'),
      i('lime', 2, '2 limes'),
      i('garlic', 3, '3 cloves garlic, minced'),
      i('bean_sprouts', 150, '1½ cups bean sprouts'),
      i('green_onion', 3, '3 green onions, cut in 1-inch pieces'),
      i('peanuts', 40, '¼ cup roasted peanuts, chopped'),
      i('veg_oil', 28, '2 tbsp oil')
    ],
    steps: [
      { title: 'Soak the noodles', text: 'Cover the noodles with hot tap water and soak until bendy but still firm, 8–10 minutes. Drain.', timerMin: 9, check: 'Flexible but with a firm white core. They finish cooking in the pan.' },
      { title: 'Mix the sauce', text: 'Stir together fish sauce, brown sugar, soy sauce and the juice of 1 lime.' },
      { title: 'Cook the chicken', text: 'Heat 1 tbsp oil over high. Stir-fry the chicken until no longer pink, 4–5 minutes. Add garlic for 30 seconds. Push to the side.', timerMin: 5, technique: 'saute', safety: 'Chicken is done at 165°F (74°C).' },
      { title: 'Scramble the eggs', text: 'Add the rest of the oil and crack in the eggs. Scramble until just set, then mix with the chicken.', check: 'Soft curds, no runny egg left.' },
      { title: 'Toss the noodles', text: 'Add noodles and sauce. Toss 2–3 minutes until the noodles soak up the sauce. Add a splash of water if they stick.', timerMin: 3 },
      { title: 'Finish', text: 'Toss in bean sprouts and green onions for 30 seconds. Top with peanuts and lime wedges.' }
    ]
  },
  {
    id: 'gochujang-tofu-bowl', name: 'Gochujang Tofu Rice Bowl', cuisine: 'Korean', course: 'Mains', servings: 4, timeMin: 35, difficulty: 1,
    equipment: ['Stovetop'], color: '#7E1F2B', source: 'starter',
    blurb: 'Crispy tofu in a sweet-spicy glaze with cool cucumber.',
    ingredients: [
      i('tofu', 400, '14 oz firm tofu'),
      i('cornstarch', 16, '2 tbsp cornstarch'),
      i('gochujang', 40, '2 tbsp gochujang'),
      i('soy_sauce', 30, '2 tbsp soy sauce'),
      i('honey', 21, '1 tbsp honey'),
      i('garlic', 2, '2 cloves garlic, minced'),
      i('sesame_oil', 9, '2 tsp sesame oil'),
      i('veg_oil', 28, '2 tbsp oil'),
      i('cucumber', 1, '1 cucumber, sliced'),
      i('green_onion', 2, '2 green onions, sliced'),
      i('sesame_seeds', 6, '2 tsp sesame seeds'),
      i('jasmine_rice', 300, '1½ cups rice')
    ],
    steps: [
      RICE_STEP,
      { title: 'Press and cut the tofu', text: 'Wrap the tofu in a towel and press with something heavy for 10 minutes. Cut into 1-inch cubes and toss with cornstarch and a pinch of salt.', timerMin: 10 },
      { title: 'Crisp the tofu', text: 'Heat the oil over medium-high. Fry the tofu in one layer, turning every 2 minutes, until crisp on most sides, about 10 minutes.', timerMin: 10, technique: 'sear', check: 'Golden, crisp edges on most sides.' },
      { title: 'Glaze', text: 'Mix gochujang, soy sauce, honey, garlic and sesame oil. Turn the heat to low, add the sauce and toss 1 minute until sticky.', timerMin: 1, check: 'Every cube coated in a shiny, thick glaze.' },
      { title: 'Build the bowls', text: 'Rice, tofu, cucumber, green onions and sesame seeds.' }
    ]
  },
  {
    id: 'black-bean-tacos', name: 'Black Bean Tacos', cuisine: 'Mexican', course: 'Mains', servings: 4, timeMin: 25, difficulty: 1,
    equipment: ['Stovetop'], color: '#2B2F45', source: 'starter',
    blurb: 'Smoky beans, avocado and lime. Weeknight-fast and vegetarian.',
    ingredients: [
      i('veg_oil', 14, '1 tbsp oil'),
      i('onion', 1, '1 onion, diced'),
      i('garlic', 2, '2 cloves garlic, minced'),
      i('cumin', 3, '1 tsp cumin'),
      i('chili_powder', 4, '2 tsp chili powder'),
      i('black_beans', 480, '2 cans black beans, drained'),
      i('water', 60, '¼ cup water'),
      i('corn_tortilla', 8, '8 corn tortillas'),
      i('avocado', 1, '1 avocado, sliced'),
      i('lime', 1, '1 lime'),
      i('cilantro', 10, 'Cilantro'),
      i('cheddar', 60, '½ cup shredded cheese', true)
    ],
    steps: [
      { title: 'Cook the aromatics', text: 'Heat oil over medium. Cook onion 5 minutes, then garlic and spices for 1 minute.', timerMin: 6, technique: 'bloom' },
      { title: 'Season the beans', text: 'Add beans, water and ½ tsp salt. Simmer 5 minutes, mashing about a third of the beans.', timerMin: 5, check: 'Thick and creamy with some whole beans.' },
      { title: 'Warm the tortillas', text: 'Heat tortillas in a dry pan 30 seconds per side, then stack under a towel to stay soft.', check: 'Soft and pliable with a few toasted spots.' },
      { title: 'Assemble', text: 'Fill with beans, avocado, cheese, cilantro and a squeeze of lime.' }
    ]
  },
  {
    id: 'salmon-teriyaki', name: 'Salmon Teriyaki', cuisine: 'Japanese', course: 'Mains', servings: 4, timeMin: 30, difficulty: 2,
    equipment: ['Stovetop'], color: '#A0482B', source: 'starter',
    blurb: 'Crisp-skinned salmon with a quick homemade teriyaki glaze.',
    ingredients: [
      i('salmon', 600, '4 salmon fillets (about 5 oz each)'),
      i('soy_sauce', 60, '¼ cup soy sauce'),
      i('honey', 42, '2 tbsp honey'),
      i('rice_vinegar', 15, '1 tbsp rice vinegar'),
      i('ginger', 10, '1 tbsp ginger, grated'),
      i('garlic', 2, '2 cloves garlic, grated'),
      i('cornstarch', 4, '1 tsp cornstarch'),
      i('veg_oil', 14, '1 tbsp oil'),
      i('green_onion', 2, '2 green onions'),
      i('jasmine_rice', 300, '1½ cups rice')
    ],
    steps: [
      RICE_STEP,
      { title: 'Mix the glaze', text: 'Whisk soy sauce, honey, vinegar, ginger, garlic, cornstarch and 2 tbsp water.' },
      { title: 'Sear the salmon', text: 'Pat the salmon dry and salt it. Heat oil over medium-high and cook skin-side down without moving, 4–5 minutes, then flip for 2 minutes.', timerMin: 7, technique: 'sear', check: 'Skin crisp and golden; flesh opaque about ¾ of the way up the side.' },
      { title: 'Glaze', text: 'Turn the heat to low, pour in the glaze and spoon it over the fish until thick and shiny, about 1 minute.', check: 'Glaze bubbling and coating the fish.', safety: 'Salmon is done at 145°F (63°C), or when it flakes easily.' },
      { title: 'Serve', text: 'Serve over rice with sliced green onions.' }
    ]
  },
  {
    id: 'turkey-chili', name: 'Turkey Chili', cuisine: 'American', course: 'Mains', servings: 6, timeMin: 50, difficulty: 1,
    equipment: ['Stovetop'], color: '#6E2316', source: 'starter',
    blurb: 'High-protein pot of chili. Great for meal prep and football Sundays.',
    ingredients: [
      i('veg_oil', 14, '1 tbsp oil'),
      i('ground_turkey', 450, '1 lb ground turkey'),
      i('onion', 1, '1 onion, diced'),
      i('bell_pepper', 1, '1 bell pepper, diced'),
      i('garlic', 3, '3 cloves garlic, minced'),
      i('chili_powder', 8, '1 tbsp chili powder'),
      i('cumin', 4, '1½ tsp cumin'),
      i('canned_tomatoes', 800, '1 can (28 oz) crushed tomatoes'),
      i('kidney_beans', 480, '2 cans kidney beans, drained'),
      i('water', 240, '1 cup water'),
      i('salt', 6, '1 tsp salt'),
      i('cheddar', 60, 'Shredded cheese, to top', true)
    ],
    steps: [
      { title: 'Brown the turkey', text: 'Heat oil over medium-high. Add turkey, break it up and cook until browned, 6–7 minutes.', timerMin: 7, technique: 'sear', check: 'No pink left and some browned bits.' },
      { title: 'Add vegetables', text: 'Add onion and bell pepper and cook 5 minutes. Add garlic and spices for 1 minute.', timerMin: 6, technique: 'bloom' },
      { title: 'Simmer', text: 'Add tomatoes, beans, water and salt. Simmer partly covered 25 minutes, stirring now and then.', timerMin: 25, technique: 'simmer', check: 'Thick enough to mound on a spoon.', safety: 'Ground turkey is done at 165°F (74°C).' },
      { title: 'Serve', text: 'Taste for salt and top with cheese.' }
    ]
  },
  {
    id: 'butter-chicken', name: 'Butter Chicken', cuisine: 'Indian', course: 'Mains', servings: 4, timeMin: 50, difficulty: 2,
    equipment: ['Stovetop'], color: '#B4561E', source: 'starter',
    blurb: 'Creamy, mildly spiced tomato sauce with yogurt-marinated chicken.',
    ingredients: [
      i('chicken_thigh', 700, '1.5 lb boneless chicken thighs, in bite-size pieces'),
      i('yogurt', 120, '½ cup plain yogurt'),
      i('garam_masala', 6, '2 tsp garam masala, divided'),
      i('turmeric', 2, '½ tsp turmeric'),
      i('butter', 40, '3 tbsp butter'),
      i('onion', 1, '1 onion, diced'),
      i('garlic', 4, '4 cloves garlic, minced'),
      i('ginger', 15, '1 tbsp ginger, minced'),
      i('chili_powder', 2, '½ tsp chili powder'),
      i('canned_tomatoes', 400, '1 can (14 oz) crushed tomatoes'),
      i('heavy_cream', 120, '½ cup heavy cream'),
      i('salt', 6, '1 tsp salt'),
      i('jasmine_rice', 300, '1½ cups rice')
    ],
    steps: [
      { title: 'Marinate', text: 'Mix chicken with yogurt, 1 tsp garam masala, turmeric and ½ tsp salt. Rest 15 minutes (or overnight in the fridge).', timerMin: 15 },
      RICE_STEP,
      { title: 'Brown the chicken', text: 'Melt 1 tbsp butter over medium-high. Cook the chicken in one layer until browned in spots, 5–6 minutes. Remove.', timerMin: 6, technique: 'sear', check: 'Charred-looking spots on the chicken; the middle can finish in the sauce.' },
      { title: 'Build the sauce', text: 'Add the rest of the butter and the onion; cook 6 minutes. Add garlic, ginger, chili and the remaining garam masala for 1 minute. Add tomatoes and simmer 10 minutes.', timerMin: 17, technique: 'bloom' },
      { title: 'Finish', text: 'Stir in the cream and chicken. Simmer 5 minutes until the chicken is cooked through.', timerMin: 5, technique: 'simmer', check: 'Smooth, orange, creamy sauce coating the chicken.', safety: 'Chicken is done at 165°F (74°C).' }
    ]
  },
  {
    id: 'carne-asada', name: 'Carne Asada Tacos', cuisine: 'Mexican', course: 'Mains', servings: 4, timeMin: 40, difficulty: 2,
    equipment: ['Grill'], color: '#4E2A1C', source: 'starter',
    blurb: 'Citrus-marinated grilled steak. Needs a grill.',
    ingredients: [
      i('flank_steak', 700, '1.5 lb flank or skirt steak'),
      i('lime', 2, '2 limes'),
      i('garlic', 4, '4 cloves garlic, minced'),
      i('cilantro', 15, 'Handful of cilantro, chopped'),
      i('cumin', 3, '1 tsp cumin'),
      i('chili_powder', 4, '2 tsp chili powder'),
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('salt', 6, '1 tsp salt'),
      i('corn_tortilla', 8, '8 corn tortillas'),
      i('onion', 0.5, '½ onion, finely diced')
    ],
    steps: [
      { title: 'Marinate', text: 'Mix lime juice, garlic, cilantro, spices, oil and salt. Coat the steak and marinate 20 minutes or up to 8 hours.', timerMin: 20 },
      { title: 'Grill', text: 'Heat the grill to high. Grill the steak 4–5 minutes per side.', timerMin: 9, technique: 'sear', check: 'Dark char marks on both sides.', safety: 'Steak is safe at 145°F (63°C) followed by a 3-minute rest.' },
      { title: 'Rest and slice', text: 'Rest 5 minutes, then slice thinly against the grain.', timerMin: 5, technique: 'rest' },
      { title: 'Serve', text: 'Warm the tortillas and fill with steak, onion, cilantro and lime.' }
    ]
  },
  {
    id: 'egg-fried-rice', name: 'Egg Fried Rice', cuisine: 'Chinese', course: 'Mains', servings: 3, timeMin: 20, difficulty: 1,
    equipment: ['Stovetop'], color: '#8A6A14', source: 'starter',
    blurb: 'The best use of yesterday’s rice. Ready in 15 minutes.',
    ingredients: [
      i('jasmine_rice', 200, '3 cups cooked rice (about 1 cup dry), ideally a day old'),
      i('egg', 3, '3 eggs, beaten'),
      i('peas', 150, '1 cup frozen peas'),
      i('carrot', 1, '1 carrot, small dice'),
      i('green_onion', 3, '3 green onions, sliced'),
      i('garlic', 2, '2 cloves garlic, minced'),
      i('soy_sauce', 30, '2 tbsp soy sauce'),
      i('sesame_oil', 5, '1 tsp sesame oil'),
      i('veg_oil', 28, '2 tbsp oil')
    ],
    steps: [
      { title: 'Prep the rice', text: 'Break up cold rice with your hands so there are no clumps. Fresh rice works if you spread it on a plate to dry for 15 minutes.', check: 'Separate grains, no big clumps.' },
      { title: 'Scramble the eggs', text: 'Heat 1 tbsp oil over high. Scramble the eggs until just set and remove.', check: 'Soft, just-set curds.' },
      { title: 'Cook the vegetables', text: 'Add the rest of the oil, carrot and peas. Stir-fry 2 minutes, then add garlic and the white parts of the green onions.', timerMin: 2, technique: 'saute' },
      { title: 'Fry the rice', text: 'Add rice and press it flat. Let it sit 1 minute to toast, then toss. Repeat twice.', timerMin: 3, check: 'Grains hot, separate and slightly toasted.' },
      { title: 'Season', text: 'Add soy sauce, sesame oil, eggs and green onion tops. Toss and taste.' }
    ]
  },
  // ---------------- Sides ----------------
  {
    id: 'street-corn-salad', name: 'Skillet Street Corn Salad', cuisine: 'Mexican', course: 'Sides', servings: 4, timeMin: 15, difficulty: 1,
    equipment: ['Stovetop'], color: '#4A651C', source: 'starter',
    blurb: 'Elote flavors from a skillet instead of a grill.',
    ingredients: [
      i('corn', 450, '1 lb frozen corn, thawed and patted dry'),
      i('butter', 14, '1 tbsp butter'),
      i('mayo', 30, '2 tbsp mayo'),
      i('lime', 1, '1 lime'),
      i('chili_powder', 2, '1 tsp chili powder'),
      i('feta', 40, '⅓ cup cotija or feta'),
      i('cilantro', 10, 'Cilantro'),
      i('salt', 2, 'Pinch of salt')
    ],
    steps: [
      { title: 'Char the corn', text: 'Melt butter in a skillet over high. Add corn in one layer and leave it 3 minutes before stirring. Repeat until charred in spots, about 8 minutes.', timerMin: 8, technique: 'sear', check: 'Plenty of dark brown kernels.' },
      { title: 'Dress', text: 'Off the heat, stir in mayo, lime juice, chili powder and salt.' },
      { title: 'Finish', text: 'Top with crumbled cheese and cilantro.' }
    ]
  },
  {
    id: 'garlic-green-beans', name: 'Garlic Green Beans', cuisine: 'American', course: 'Sides', servings: 4, timeMin: 15, difficulty: 1,
    equipment: ['Stovetop'], color: '#2F5D2C', source: 'starter',
    blurb: 'Blistered, garlicky and bright.',
    ingredients: [
      i('green_beans', 450, '1 lb green beans, trimmed'),
      i('olive_oil', 14, '1 tbsp olive oil'),
      i('butter', 14, '1 tbsp butter'),
      i('garlic', 3, '3 cloves garlic, sliced'),
      i('lemon', 0.5, '½ lemon'),
      i('salt', 3, '½ tsp salt')
    ],
    steps: [
      { title: 'Blister', text: 'Heat oil in a large skillet over medium-high. Add beans and cook, stirring occasionally, until blistered, 6–8 minutes.', timerMin: 7, technique: 'saute', check: 'Bright green with browned blisters.' },
      { title: 'Garlic butter', text: 'Turn to medium, add butter and garlic and cook 1 minute.' },
      { title: 'Finish', text: 'Squeeze over lemon and season with salt.' }
    ]
  },
  {
    id: 'korean-cucumber-salad', name: 'Spicy Cucumber Salad', cuisine: 'Korean', course: 'Sides', servings: 4, timeMin: 15, difficulty: 1,
    equipment: [], color: '#2F6B5A', source: 'starter',
    blurb: 'Cold, crunchy and tangy. No cooking.',
    ingredients: [
      i('cucumber', 2, '2 cucumbers, thinly sliced'),
      i('salt', 5, '1 tsp salt'),
      i('rice_vinegar', 30, '2 tbsp rice vinegar'),
      i('soy_sauce', 10, '2 tsp soy sauce'),
      i('sesame_oil', 5, '1 tsp sesame oil'),
      i('sugar', 4, '1 tsp sugar'),
      i('chili_flakes', 2, '1 tsp chili flakes or gochugaru'),
      i('garlic', 1, '1 clove garlic, grated'),
      i('sesame_seeds', 4, '1 tsp sesame seeds')
    ],
    steps: [
      { title: 'Salt the cucumbers', text: 'Toss sliced cucumbers with salt and let sit 10 minutes. Squeeze out the water.', timerMin: 10, check: 'Slices bendy and a puddle of water in the bowl.' },
      { title: 'Dress', text: 'Toss with everything else. Chill or serve right away.' }
    ]
  },
  {
    id: 'parmesan-potatoes', name: 'Garlic Parmesan Potatoes', cuisine: 'Italian-American', course: 'Sides', servings: 4, timeMin: 40, difficulty: 1,
    equipment: ['Oven'], color: '#8C6D2C', source: 'starter',
    blurb: 'Crispy outside, fluffy inside.',
    ingredients: [
      i('potatoes', 700, '1.5 lb baby potatoes, halved'),
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('garlic', 3, '3 cloves garlic, minced'),
      i('parmesan', 30, '⅓ cup grated parmesan'),
      i('parsley', 5, 'Parsley'),
      i('salt', 5, '¾ tsp salt')
    ],
    steps: [
      { title: 'Heat the oven', text: 'Heat the oven to 425°F (220°C).', timerMin: 10 },
      { title: 'Roast', text: 'Toss potatoes with oil, garlic and salt. Roast cut-side down 25 minutes.', timerMin: 25, check: 'Cut sides deep golden and crisp.' },
      { title: 'Parmesan', text: 'Sprinkle with parmesan and roast 3 more minutes. Top with parsley.', timerMin: 3 }
    ]
  },
  {
    id: 'cilantro-lime-rice', name: 'Cilantro Lime Rice', cuisine: 'Mexican', course: 'Sides', servings: 4, timeMin: 30, difficulty: 1,
    equipment: ['Stovetop'], color: '#3F7A3A', source: 'starter',
    blurb: 'Fragrant rice for tacos, bowls and chili.',
    ingredients: [
      i('jasmine_rice', 300, '1½ cups jasmine rice'),
      i('butter', 14, '1 tbsp butter'),
      i('lime', 1, '1 lime'),
      i('cilantro', 15, 'Big handful of cilantro, chopped'),
      i('salt', 4, '¾ tsp salt')
    ],
    steps: [
      RICE_STEP,
      { title: 'Season', text: 'Fluff the rice with a fork. Stir in butter, lime zest and juice, cilantro and salt.' }
    ]
  },
  {
    id: 'roasted-broccoli', name: 'Lemon Roasted Broccoli', cuisine: 'American', course: 'Sides', servings: 4, timeMin: 25, difficulty: 1,
    equipment: ['Oven'], color: '#3E6B2A', source: 'starter',
    blurb: 'Crispy-edged broccoli. Converts broccoli skeptics.',
    ingredients: [
      i('broccoli', 500, '1 large head broccoli, in florets'),
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('garlic', 2, '2 cloves garlic, sliced'),
      i('lemon', 1, '1 lemon'),
      i('parmesan', 20, '¼ cup parmesan'),
      i('salt', 4, '¾ tsp salt')
    ],
    steps: [
      { title: 'Heat the oven', text: 'Heat the oven to 425°F (220°C).', timerMin: 10 },
      { title: 'Roast', text: 'Toss broccoli with oil and salt. Spread out on a sheet pan and roast 15 minutes. Add garlic and roast 5 more.', timerMin: 20, check: 'Edges dark brown and crispy, stems tender.' },
      { title: 'Finish', text: 'Squeeze lemon over and top with parmesan.' }
    ]
  },
  // ---------------- Apps ----------------
  {
    id: 'pork-gyoza', name: 'Pork & Cabbage Gyoza', cuisine: 'Japanese', course: 'Apps', servings: 6, timeMin: 50, difficulty: 3,
    equipment: ['Stovetop'], color: '#2F4A5C', source: 'starter',
    blurb: 'Crispy-bottomed dumplings. Great for guests.',
    ingredients: [
      i('ground_pork', 300, '⅔ lb ground pork'),
      i('cabbage', 200, '2 cups finely chopped cabbage'),
      i('salt', 4, '¾ tsp salt'),
      i('green_onion', 2, '2 green onions, minced'),
      i('ginger', 8, '2 tsp ginger, minced'),
      i('garlic', 2, '2 cloves garlic, minced'),
      i('soy_sauce', 15, '1 tbsp soy sauce, plus more for dipping'),
      i('sesame_oil', 5, '1 tsp sesame oil'),
      i('gyoza_wrappers', 30, '30 gyoza wrappers'),
      i('veg_oil', 14, '1 tbsp oil per batch'),
      i('rice_vinegar', 15, 'Rice vinegar, for dipping')
    ],
    steps: [
      { title: 'Salt the cabbage', text: 'Toss the cabbage with salt and rest 10 minutes. Squeeze out as much water as you can.', timerMin: 10 },
      { title: 'Make the filling', text: 'Mix pork, cabbage, green onion, ginger, garlic, soy sauce and sesame oil until sticky.', technique: 'mince' },
      { title: 'Fold', text: 'Put 1 tsp filling in a wrapper, wet the edge, fold in half and pleat one side 4–5 times, pressing to seal.', check: 'Sealed edges with no gaps and a flat bottom.' },
      { title: 'Fry, steam, fry', text: 'Heat oil in a nonstick pan over medium-high. Add dumplings flat-side down for 2 minutes. Add ¼ cup water, cover and steam 6 minutes. Uncover and cook until the water is gone and the bottoms re-crisp.', timerMin: 9, technique: 'potsticker', check: 'Golden, crisp bottoms and translucent tops.', safety: 'Pork filling is done at 160°F (71°C).' },
      { title: 'Serve', text: 'Serve with soy sauce and rice vinegar for dipping.' }
    ]
  },
  {
    id: 'guacamole', name: 'Guacamole & Chips', cuisine: 'Mexican', course: 'Apps', servings: 4, timeMin: 10, difficulty: 1,
    equipment: [], color: '#4F6B1E', source: 'starter',
    blurb: 'Chunky, limey and five minutes of work.',
    ingredients: [
      i('avocado', 3, '3 ripe avocados'),
      i('lime', 1, '1 lime'),
      i('onion', 0.33, '¼ onion, finely diced'),
      i('tomato', 1, '1 tomato, diced'),
      i('jalapeno', 1, '1 jalapeño, minced'),
      i('cilantro', 10, 'Cilantro, chopped'),
      i('salt', 3, '½ tsp salt'),
      i('tortilla_chips', 150, 'Tortilla chips')
    ],
    steps: [
      { title: 'Mash', text: 'Halve the avocados, scoop into a bowl and mash with lime juice and salt, leaving some chunks.', check: 'Chunky texture, not completely smooth.' },
      { title: 'Mix in', text: 'Fold in onion, tomato, jalapeño and cilantro. Taste and add salt or lime.', technique: 'dice' }
    ]
  },
  {
    id: 'hummus', name: 'Silky Hummus', cuisine: 'Middle Eastern', course: 'Apps', servings: 6, timeMin: 15, difficulty: 1,
    equipment: ['Blender'], color: '#8A7A4A', source: 'starter',
    blurb: 'Smoother than store-bought, for a fraction of the price.',
    ingredients: [
      i('chickpeas', 480, '2 cans chickpeas, drained'),
      i('tahini', 60, '¼ cup tahini'),
      i('lemon', 1, '1 lemon'),
      i('garlic', 1, '1 clove garlic'),
      i('water', 60, '¼ cup ice water'),
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('cumin', 1, '¼ tsp cumin'),
      i('salt', 4, '¾ tsp salt')
    ],
    steps: [
      { title: 'Blend the base', text: 'Blend tahini, lemon juice, garlic and salt 1 minute until thick and pale.' },
      { title: 'Add chickpeas', text: 'Add chickpeas and cumin. Blend, adding ice water a spoonful at a time, until very smooth, 2–3 minutes.', timerMin: 3, check: 'Smooth and fluffy, with no grainy bits.' },
      { title: 'Serve', text: 'Swirl into a bowl and drizzle with olive oil.' }
    ]
  },
  {
    id: 'bruschetta', name: 'Tomato Bruschetta', cuisine: 'Italian', course: 'Apps', servings: 6, timeMin: 20, difficulty: 1,
    equipment: ['Oven'], color: '#9E2F22', source: 'starter',
    blurb: 'Crisp toast, garlicky tomatoes, basil.',
    ingredients: [
      i('baguette', 1, '1 baguette'),
      i('tomato', 4, '4 tomatoes, diced'),
      i('garlic', 2, '2 cloves garlic'),
      i('basil', 10, 'Handful of basil, sliced'),
      i('olive_oil', 27, '2 tbsp olive oil'),
      i('balsamic', 15, '1 tbsp balsamic vinegar'),
      i('salt', 3, '½ tsp salt')
    ],
    steps: [
      { title: 'Make the topping', text: 'Mix tomatoes, basil, half the oil, balsamic and salt. Rest 10 minutes.', timerMin: 10 },
      { title: 'Toast', text: 'Slice the baguette, brush with the rest of the oil and toast at 400°F (200°C) for 6–8 minutes.', timerMin: 7, check: 'Golden and crisp at the edges.' },
      { title: 'Rub and top', text: 'Rub each toast with a cut garlic clove, then spoon on the tomatoes.' }
    ]
  },
  {
    id: 'spring-rolls', name: 'Fresh Spring Rolls with Peanut Sauce', cuisine: 'Vietnamese', course: 'Apps', servings: 4, timeMin: 40, difficulty: 2,
    equipment: ['Stovetop'], color: '#3D6B63', source: 'starter',
    blurb: 'Light rolls with shrimp and herbs. Contains peanuts and shellfish.',
    ingredients: [
      i('rice_paper', 12, '12 rice paper wrappers'),
      i('shrimp', 300, '⅔ lb shrimp'),
      i('rice_noodles', 100, '3.5 oz thin rice noodles'),
      i('lettuce', 100, 'Lettuce leaves'),
      i('carrot', 1, '1 carrot, cut in thin strips'),
      i('cucumber', 1, '1 cucumber, cut in thin strips'),
      i('mint', 10, 'Mint leaves'),
      i('peanut_butter', 64, '¼ cup peanut butter'),
      i('soy_sauce', 15, '1 tbsp soy sauce'),
      i('lime', 1, '1 lime'),
      i('honey', 7, '1 tsp honey')
    ],
    steps: [
      { title: 'Cook shrimp and noodles', text: 'Boil the shrimp 2–3 minutes until pink, then halve them lengthwise. Cook the noodles per the package and rinse cold.', timerMin: 3, check: 'Shrimp pink and curled into a C, not a tight O.' },
      { title: 'Peanut sauce', text: 'Whisk peanut butter, soy sauce, lime juice, honey and 3–4 tbsp warm water until smooth.' },
      { title: 'Roll', text: 'Dip a wrapper in warm water for 5 seconds. Lay shrimp down first, then lettuce, noodles, vegetables and mint. Fold the sides in and roll tightly.', check: 'Tight roll with the shrimp showing through the wrapper.' }
    ]
  },
  // ---------------- Desserts ----------------
  {
    id: 'mango-sticky-rice', name: 'Mango Sticky Rice', cuisine: 'Thai', course: 'Desserts', servings: 4, timeMin: 60, difficulty: 2,
    equipment: ['Stovetop'], color: '#7A4E0A', source: 'starter',
    blurb: 'Sweet coconut rice with ripe mango. Soak the rice ahead.',
    ingredients: [
      i('glutinous_rice', 300, '1½ cups glutinous (sticky) rice'),
      i('coconut_milk', 400, '1 can coconut milk'),
      i('sugar', 75, '⅓ cup sugar'),
      i('salt', 3, '½ tsp salt'),
      i('mango', 2, '2 ripe mangoes'),
      i('sesame_seeds', 4, 'Toasted sesame seeds', true)
    ],
    steps: [
      { title: 'Soak the rice', text: 'Soak the rice in water at least 1 hour (or overnight). Drain.', timerMin: 60 },
      { title: 'Steam', text: 'Steam the rice in a lined steamer basket over simmering water for 20–25 minutes.', timerMin: 22, check: 'Grains translucent, chewy and sticky.' },
      { title: 'Coconut sauce', text: 'Warm the coconut milk, sugar and salt until the sugar dissolves. Don’t boil. Pour ⅔ over the hot rice, cover and rest 15 minutes.', timerMin: 15 },
      { title: 'Serve', text: 'Serve with sliced mango, the remaining sauce and sesame seeds.' }
    ]
  },
  {
    id: 'mug-cake', name: 'Chocolate Mug Cake', cuisine: 'American', course: 'Desserts', servings: 1, timeMin: 5, difficulty: 1,
    equipment: ['Microwave'], color: '#4A2C1E', source: 'starter',
    blurb: 'Warm chocolate cake in 90 seconds.',
    ingredients: [
      i('flour', 30, '¼ cup flour'),
      i('sugar', 25, '2 tbsp sugar'),
      i('cocoa', 12, '2 tbsp cocoa'),
      i('baking_powder', 1, '¼ tsp baking powder'),
      i('milk', 45, '3 tbsp milk'),
      i('veg_oil', 14, '1 tbsp oil'),
      i('salt', 0.5, 'Pinch of salt')
    ],
    steps: [
      { title: 'Mix', text: 'Stir the dry ingredients in a large mug, then the milk and oil, until smooth.', technique: 'fold' },
      { title: 'Microwave', text: 'Microwave 60–80 seconds until risen and just set on top.', timerMin: 1.5, check: 'Top looks dry and springs back; a little gooey inside is fine.' }
    ]
  },
  {
    id: 'banana-bread', name: 'Banana Bread', cuisine: 'American', course: 'Desserts', servings: 10, timeMin: 75, difficulty: 1,
    equipment: ['Oven'], color: '#6B4318', source: 'starter',
    blurb: 'Uses up spotty bananas. Moist and simple.',
    ingredients: [
      i('banana', 3, '3 very ripe bananas'),
      i('butter', 75, '⅓ cup melted butter'),
      i('sugar', 100, '½ cup sugar'),
      i('egg', 1, '1 egg'),
      i('flour', 190, '1½ cups flour'),
      i('baking_soda', 5, '1 tsp baking soda'),
      i('cinnamon', 2, '1 tsp cinnamon'),
      i('salt', 2, '¼ tsp salt')
    ],
    steps: [
      { title: 'Heat the oven', text: 'Heat the oven to 350°F (175°C) and butter a loaf pan.', timerMin: 10 },
      { title: 'Wet ingredients', text: 'Mash bananas, then stir in melted butter, sugar and egg.' },
      { title: 'Fold', text: 'Add flour, baking soda, cinnamon and salt. Fold just until no dry flour shows.', technique: 'fold', check: 'Lumpy batter with no dry streaks.' },
      { title: 'Bake', text: 'Bake 55–60 minutes until a toothpick comes out clean. Cool 10 minutes before slicing.', timerMin: 58, check: 'Deep golden top with a crack down the middle.' }
    ]
  },
  {
    id: 'yogurt-parfait', name: 'Greek Yogurt Berry Parfait', cuisine: 'Greek-American', course: 'Desserts', servings: 3, timeMin: 5, difficulty: 1,
    equipment: [], color: '#6A3F9E', source: 'starter',
    blurb: 'High-protein dessert or breakfast.',
    ingredients: [
      i('greek_yogurt', 450, '2 cups Greek yogurt'),
      i('berries', 300, '2 cups berries (thawed if frozen)'),
      i('honey', 21, '1 tbsp honey'),
      i('granola', 120, '1 cup granola')
    ],
    steps: [
      { title: 'Layer', text: 'Layer yogurt, berries and granola in glasses. Drizzle with honey. Add granola right before eating so it stays crunchy.' }
    ]
  },
  // ---------------- Breakfast ----------------
  {
    id: 'overnight-oats', name: 'Protein Overnight Oats', cuisine: 'American', course: 'Breakfast', servings: 2, timeMin: 5, difficulty: 1,
    equipment: [], color: '#8C6A3E', source: 'starter',
    blurb: 'Make tonight, grab tomorrow.',
    ingredients: [
      i('oats', 80, '1 cup rolled oats'),
      i('milk', 240, '1 cup milk'),
      i('greek_yogurt', 120, '½ cup Greek yogurt'),
      i('chia', 12, '1 tbsp chia seeds'),
      i('honey', 10, '2 tsp honey'),
      i('banana', 1, '1 banana, sliced')
    ],
    steps: [
      { title: 'Mix', text: 'Stir oats, milk, yogurt, chia and honey in two jars.' },
      { title: 'Chill', text: 'Refrigerate at least 4 hours or overnight. Top with banana.', timerMin: 240 }
    ]
  },
  {
    id: 'veggie-scramble', name: 'Veggie Egg Scramble', cuisine: 'American', course: 'Breakfast', servings: 2, timeMin: 15, difficulty: 1,
    equipment: ['Stovetop'], color: '#A07A12', source: 'starter',
    blurb: 'Soft eggs with spinach and peppers.',
    ingredients: [
      i('egg', 6, '6 eggs'),
      i('butter', 14, '1 tbsp butter'),
      i('bell_pepper', 1, '1 bell pepper, diced'),
      i('onion', 0.5, '½ onion, diced'),
      i('spinach', 60, '2 handfuls spinach'),
      i('cheddar', 40, '⅓ cup shredded cheddar'),
      i('salt', 2, 'Salt and pepper')
    ],
    steps: [
      { title: 'Cook the vegetables', text: 'Melt butter over medium. Cook pepper and onion 4 minutes, then wilt in the spinach.', timerMin: 4, technique: 'saute' },
      { title: 'Scramble low and slow', text: 'Turn to medium-low. Add the beaten eggs and stir slowly with a spatula, pushing from the edges.', timerMin: 3, check: 'Large soft curds that still look slightly wet.' },
      { title: 'Finish', text: 'Fold in cheese, then take it off the heat. Eggs keep cooking on the plate.' }
    ]
  }
];
