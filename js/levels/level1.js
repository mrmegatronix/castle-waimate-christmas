// Declarative Level 1 definition — Castle Waimate (3 Hughes Street, Waimate, NZ)
// Future levels can be added by exporting new objects in js/levels/level2.js, etc.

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
    foundQuote: 'Addison: "Woo-hoo! Christmas adventure at Castle Waimate!"',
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
    foundQuote: 'Melissa: "Christmas pavlova is ready — let\'s gather the crew!"',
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

export const LEVELS = [
  {
    id: 'level1',
    name: 'Level 1: Christmas Adventure at Castle Waimate',
    subtitle: 'Find the family, collect 10 Christmas crackers & light up the fire pit!',
    unlocked: true,
    // Coordinate convention: -Z = Forward (North/Backyard), +Z = Back (South/Hughes St), -X = Left (West), +X = Right (East)
    nodes: {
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
    },
    // 10 Christmas Crackers placed across 10 distinct property nodes during Phase 2
    crackerNodes: [
      'front_gate',
      'front_yard',
      'driveway_south',
      'porch',
      'kitchen',
      'side_shed',
      'garage',
      'bbq',
      'swing',
      'back_garden_west',
    ],
    firepitNode: 'firepit',
  },
];

// Random Level Generator: Levels 2 to 10 (5-minute timer, Naughty Elves stealing crackers, Level 10 Boss Goblin!)
const ALL_NODES = Object.keys(LEVELS[0].nodes);

export function pickRandomCrackerNodes(count = 10, excludeNodeId = null) {
  const pool = ALL_NODES.filter((id) => id !== excludeNodeId);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function generateRandomLevel(levelNumber) {
  const isBoss = levelNumber === 10;
  const elfCount = isBoss ? 3 : Math.min(5, 1 + Math.floor(levelNumber / 2));
  return {
    id: `level${levelNumber}`,
    levelNumber,
    mode: isBoss ? 'BOSS' : 'RANDOM',
    name: isBoss
      ? 'Level 10: BOSS GOBLIN SHOWDOWN!'
      : `Level ${levelNumber}: Naughty Elf Cracker Hunt`,
    subtitle: isBoss
      ? 'Big Goblin wants the crackers! Collect 10 & unleash MEGA STORMY!'
      : `5:00 timer · ${elfCount} Naughty Elves stealing crackers · Sic Stormy on them!`,
    unlocked: true,
    timeLimitSec: 300,
    elfCount,
    nodes: LEVELS[0].nodes,
    crackerNodes: pickRandomCrackerNodes(10),
    firepitNode: 'firepit',
  };
}

for (let n = 2; n <= 10; n++) {
  LEVELS.push(generateRandomLevel(n));
}
