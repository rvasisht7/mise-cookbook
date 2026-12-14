export interface Technique {
  key: string;
  name: string;
  summary: string;
  steps: string[];
  mistakes: string[];
}

export const TECHNIQUES: Record<string, Technique> = {
  sear: {
    key: 'sear',
    name: 'Searing',
    summary: 'High, dry heat browns the surface of meat or tofu. The browning is flavor, not just color.',
    steps: [
      'Pat the food completely dry with paper towels. Water on the surface turns to steam and stops browning.',
      'Heat the pan first, then the oil. It is ready when the oil shimmers and moves like water.',
      'Lay pieces down with space between them. Crowding drops the pan temperature and the food steams.',
      'Leave it alone. It sticks at first and releases on its own once a crust forms.'
    ],
    mistakes: ['Moving the food too early', 'Cold pan', 'Wet meat straight from the package']
  },
  saute: {
    key: 'saute',
    name: 'Sautéing',
    summary: 'Cooking small pieces quickly in a little fat over medium-high heat, moving them often.',
    steps: [
      'Cut everything to a similar size so it cooks evenly.',
      'Heat the pan, add oil, then add the food in one layer.',
      'Stir or toss every 30–60 seconds. You want light browning, not burning.'
    ],
    mistakes: ['Adding garlic at the same time as onions (garlic burns first)', 'Too much in the pan']
  },
  simmer: {
    key: 'simmer',
    name: 'Simmering',
    summary: 'Gentle cooking in liquid just below a boil: small bubbles breaking slowly at the surface.',
    steps: [
      'Bring the liquid to a boil, then turn the heat down until only a few lazy bubbles rise.',
      'Keep the lid partly on to reduce slowly, or off to thicken faster.',
      'Stir now and then so nothing catches on the bottom.'
    ],
    mistakes: ['A rolling boil, which toughens meat and breaks sauces']
  },
  deglaze: {
    key: 'deglaze',
    name: 'Deglazing',
    summary: 'Adding liquid to a hot pan to lift the browned bits stuck to the bottom into your sauce.',
    steps: [
      'After searing, pour in the liquid (vinegar, stock, soy, water).',
      'Scrape the bottom with a wooden spoon while it bubbles.',
      'Those brown bits dissolve and season the whole sauce.'
    ],
    mistakes: ['Washing the pan between searing and making the sauce']
  },
  mince: {
    key: 'mince',
    name: 'Mincing garlic and ginger',
    summary: 'Chopping into very small, even pieces so they melt into a dish.',
    steps: [
      'Smash a garlic clove with the flat of your knife; the peel slips off.',
      'Slice thinly, then rock the knife over the pile, holding the tip down.',
      'Scrape ginger skin off with a spoon before mincing.'
    ],
    mistakes: ['Uneven pieces: big ones stay raw while small ones burn']
  },
  dice: {
    key: 'dice',
    name: 'Dicing an onion',
    summary: 'Even cubes cook evenly. The root holds the onion together while you cut.',
    steps: [
      'Halve the onion through the root and peel it. Leave the root on.',
      'Lay it flat and make vertical cuts toward the root, stopping short of it.',
      'Cut across those slices to get cubes. Curl your fingertips under on the guiding hand.'
    ],
    mistakes: ['Cutting off the root first', 'Flat fingers near the blade']
  },
  bloom: {
    key: 'bloom',
    name: 'Blooming spices',
    summary: 'Cooking ground spices briefly in hot fat wakes up their flavor.',
    steps: [
      'Add spices to the oil or onions and stir for 30–60 seconds until fragrant.',
      'Add liquid (tomatoes, water) right after so they do not scorch.'
    ],
    mistakes: ['Leaving spices too long: they turn bitter fast']
  },
  rest: {
    key: 'rest',
    name: 'Resting meat',
    summary: 'Letting cooked meat sit before slicing keeps the juices inside.',
    steps: ['Move the meat to a board and wait 5–10 minutes.', 'Slice against the grain: across the lines in the meat, not along them.'],
    mistakes: ['Cutting immediately, which floods the board with juice', 'Slicing with the grain, which makes it chewy']
  },
  rice: {
    key: 'rice',
    name: 'Cooking rice on the stove',
    summary: 'Rinsed rice, the right water, and a closed lid give fluffy separate grains.',
    steps: [
      'Rinse in a bowl, swishing and pouring off the water, until it runs mostly clear.',
      'Use about 1¼ cups water per cup of jasmine rice. Bring to a boil.',
      'Cover, turn to the lowest heat, cook 15 minutes, then rest 10 minutes without lifting the lid.'
    ],
    mistakes: ['Lifting the lid to check', 'Stirring, which makes it gummy']
  },
  potsticker: {
    key: 'potsticker',
    name: 'Fry-steam-fry dumplings',
    summary: 'Crisp bottoms and tender tops: brown, steam with a lid, then crisp again.',
    steps: [
      'Brown the flat bottoms in oil for 2 minutes.',
      'Add a splash of water and cover right away; steam 5–6 minutes.',
      'Uncover and let the water cook off so the bottoms crisp back up.'
    ],
    mistakes: ['Not covering fast enough (oil spatters)', 'Too much water, which makes them soggy']
  },
  fold: {
    key: 'fold',
    name: 'Folding a batter',
    summary: 'Mixing wet and dry gently so baked goods stay tender.',
    steps: ['Pour wet into dry.', 'Cut down through the middle with a spatula and turn the bowl, folding over.', 'Stop as soon as no dry flour shows. Lumps are fine.'],
    mistakes: ['Overmixing, which makes it dense and tough']
  },
  emulsify: {
    key: 'emulsify',
    name: 'Making a silky sauce',
    summary: 'Starchy pasta water and fat whisked together make a glossy sauce instead of an oily one.',
    steps: ['Save a cup of pasta water before draining.', 'Toss the pasta with the oil or butter and a splash of water over heat.', 'Keep tossing until it looks creamy and clings.'],
    mistakes: ['Draining all the pasta water', 'Adding cheese over high heat (it clumps)']
  }
};
