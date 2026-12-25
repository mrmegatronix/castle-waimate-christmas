// Declarative Level 1 + Sequential Random Levels 2-10 — Castle Waimate

export const CHARACTERS = [
  {
    id: 'kaden',
    name: 'Kaden',
    role: 'Garage Mechanic',
    startNode: 'garage',
    photo: 'assets/photos/kaden.jpg',
    shirt: 0x2563eb,
    pants: 0x1e293b,
    accent: 0x38bdf8,
    height: 1.0,
    foundQuote: 'Kaden: "Just finished tuning the Silver Nissan Bluebird — let\'s go find everyone!"',
  },
  {
    id: 'addison',
    name: 'Addison',
    role: 'Front Yard Explorer',
    startNode: 'front_yard',
    photo: 'assets/photos/addison.jpg',
    shirt: 0xef4444,
    pants: 0x1f2937,
    accent: 0xfacc15,
    height: 0.88,
    foundQuote: 'Addison: "Woo-hoo! Let\'s explore Castle Waimate!"',
  },
  {
    id: 'stella',
    name: 'Stella',
    role: 'Fruit Tree Swinger',
    startNode: 'swing',
    photo: 'assets/photos/stella.jpg',
    shirt: 0xec4899,
    pants: 0xfef08a,
    accent: 0xf472b6,
    height: 0.84,
    foundQuote: 'Stella: "Look how high I was swinging! I\'m coming too!"',
  },
  {
    id: 'melissa',
    name: 'Melissa',
    role: 'Kitchen Chef',
    startNode: 'kitchen',
    photo: 'assets/photos/melissa.jpg',
    shirt: 0x9333ea,
    pants: 0x334155,
    accent: 0xe879f9,
    height: 1.05,
    foundQuote: 'Melissa: "Pavlova is ready — let\'s gather the crew!"',
  },
  {
    id: 'tony',
    name: 'Tony',
    role: 'BBQ Boss',
    startNode: 'bbq',
    photo: 'assets/photos/tony.jpg',
    shirt: 0x16a34a,
    pants: 0x3f3f46,
    accent: 0x4ade80,
    height: 1.12,
    foundQuote: 'Tony: "Snags are sizzling! Let\'s round up the family!"',
  },
];

const PROPERTY_NODES = {
  front_gate: {
    id: 'front_gate',
    label: 'Castle Waimate Gate',
    pos: [0, 0, 14.5],
    links: { forward: 'front_yard', right: 'driveway_south' },
  },
  front_yard: {
    id: 'front_yard',
    label: 'Front Yard',
    pos: [-3.5, 0, 9.5],
    links: { forward: 'porch', right: 'driveway_south', left: 'side_shed', back: 'front_gate' },
  },
  driveway_south: {
    id: 'driveway_south',
    label: 'Driveway',
    pos: [8.5, 0, 9.5],
    links: { forward: 'garage', left: 'front_yard', back: 'front_gate' },
  },
  porch: {
    id: 'porch',
    label: 'Front Porch',
    pos: [-1.5, 0, 4.8],
    links: { forward: 'kitchen', right: 'driveway_south', left: 'side_shed', back: 'front_yard' },
  },
  kitchen: {
    id: 'kitchen',
    label: 'House Kitchen',
    pos: [-1.5, 0, -1.2],
    links: { forward: 'bbq', back: 'porch', right: 'garage' },
  },
  side_shed: {
    id: 'side_shed',
    label: 'Side Shed Path',
    pos: [-11.5, 0, 2.0],
    links: { forward: 'swing', right: 'porch', back: 'front_yard' },
  },
  garage: {
    id: 'garage',
    label: "Kaden's Garage",
    pos: [10.5, 0, 1.5],
    links: { forward: 'back_lawn_east', left: 'kitchen', back: 'driveway_south' },
  },
  bbq: {
    id: 'bbq',
    label: 'Backyard BBQ Patio',
    pos: [-1.5, 0, -8.5],
    links: { forward: 'firepit', left: 'swing', right: 'back_lawn_east', back: 'kitchen' },
  },
  swing: {
    id: 'swing',
    label: 'Fruit Tree Swing',
    pos: [-11.5, 0, -10.0],
    links: { forward: 'back_garden_west', right: 'bbq', back: 'side_shed' },
  },
  back_lawn_east: {
    id: 'back_lawn_east',
    label: 'East Back Lawn',
    pos: [9.5, 0, -9.5],
    links: { forward: 'firepit', left: 'bbq', back: 'garage' },
  },
  back_garden_west: {
    id: 'back_garden_west',
    label: 'Back Fruit Garden',
    pos: [-9.5, 0, -17.5],
    links: { right: 'firepit', back: 'swing' },
  },
  firepit: {
    id: 'firepit',
    label: 'Backyard Fire Pit',
    pos: [0.5, 0, -17.5],
    links: { left: 'back_garden_west', back: 'bbq', right: 'back_lawn_east' },
  },
};

const ALL_NODES = Object.keys(PROPERTY_NODES);

export function pickRandomCrackerNodes(count = 10, excludeNodeId = null) {
  const pool = ALL_NODES.filter((id) => id !== excludeNodeId);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

const RANDOM_LEVEL_META = {
  2: { name: 'Level 2: Sneaky Elf Invasion', subtitle: 'Cheeky elves just jumped the hedge! Grab 10 crackers in 5:00 before they swipe them!' },
  3: { name: 'Level 3: Backyard BBQ Chaos', subtitle: 'Elves are raiding the patio & garden! Outsmart them and protect the snags!' },
  4: { name: 'Level 4: Garage Turbo Scramble', subtitle: 'Troublemakers near the Bluebird & Falcon! Beat the 5-minute clock!' },
  5: { name: 'Level 5: Twilight Cracker Dash', subtitle: 'Halfway mark! Faster elves are darting through the mist — watch the radar!' },
  6: { name: 'Level 6: Fruit Tree Ambush', subtitle: 'Crackers keep vanishing under the trees! Send your furry backup to chase the elves!' },
  7: { name: 'Level 7: Midnight Mist Mayhem', subtitle: 'Four cheeky elves on the loose across Castle Waimate — grab all 10 fast!' },
  8: { name: 'Level 8: The Great Driveway Heist', subtitle: 'They are trying to haul the crackers past the gate! Reclaim all 10 in time!' },
  9: { name: 'Level 9: Elves Gone Wild', subtitle: 'Five hyper elves at full speed! Beat this final rush to unlock the Boss!' },
  10: { name: 'Level 10: THE BIG GOBLIN SHOWDOWN', subtitle: 'A giant Cracker Goblin has stomped into the backyard! Grab 10 crackers for a massive finale!' },
};

export const LEVELS = [
  {
    id: 'level1',
    levelNumber: 1,
    mode: 'STORY',
    name: 'Level 1: The Castle Waimate Mystery',
    subtitle: 'A strange mist has rolled over Castle Waimate! Find the family, grab 10 crackers & gather at the fire pit!',
    unlocked: true,
    nodes: PROPERTY_NODES,
    crackerNodes: [
      'front_gate', 'front_yard', 'driveway_south', 'porch', 'kitchen',
      'side_shed', 'garage', 'bbq', 'swing', 'back_garden_west',
    ],
    firepitNode: 'firepit',
  },
];

for (let n = 2; n <= 10; n++) {
  const isBoss = n === 10;
  const meta = RANDOM_LEVEL_META[n];
  LEVELS.push({
    id: `level${n}`,
    levelNumber: n,
    mode: isBoss ? 'BOSS' : 'RANDOM',
    name: meta.name,
    subtitle: meta.subtitle,
    unlocked: false, // Unlocked sequentially after completing previous level!
    timeLimitSec: 300,
    elfCount: isBoss ? 3 : Math.min(5, 1 + Math.floor(n / 2)),
    nodes: PROPERTY_NODES,
    crackerNodes: pickRandomCrackerNodes(10),
    firepitNode: 'firepit',
  });
}

// Bonus Modes (unlocked after completing Level 1!)
LEVELS.push(
  {
    id: 'bonus_carshow',
    levelNumber: 2,
    isBonus: true,
    mode: 'CARSHOW',
    name: '🚗 Bonus: Castle Waimate Car Show & Rev Battle',
    subtitle: 'Rev Tony\'s Falcon, Kaden\'s Bluebird & Nikko\'s Skyline with horn & sparks!',
    unlocked: false,
    nodes: PROPERTY_NODES,
    crackerNodes: [],
    firepitNode: 'firepit',
  },
  {
    id: 'bonus_oval',
    levelNumber: 2,
    isBonus: true,
    mode: 'OVAL',
    name: '⚽ Bonus: Waimate Oval Kick-About',
    subtitle: '2-minute free-roam golden target & cracker dash across the yard & oval!',
    unlocked: false,
    timeLimitSec: 120,
    elfCount: 1,
    nodes: PROPERTY_NODES,
    crackerNodes: pickRandomCrackerNodes(10),
    firepitNode: 'firepit',
  }
);
