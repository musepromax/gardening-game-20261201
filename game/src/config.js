// Dewdrop Acres: every number that tunes the game lives here, so the rules in world.js
// read like rules and the look in render.js reads like a picture. Nothing here touches the DOM.
export const VIEW = { width: 1280, height: 720 };

/** A day lasts this long in real seconds before night falls on its own. */
export const DAY_SECONDS = 60;
/** The whole game: 9 days, 3 days a season. */
export const TOTAL_DAYS = 9;
export const DAYS_PER_SEASON = 3;

/** The garden bed grid. */
export const GRID = { cols: 8, rows: 5, x: 32, y: 112, cell: 72, plot: 64 };

/** The pond the watering can refills from. */
export const POND = { x: 32, y: 576, w: 220, h: 104 };

/** The right-hand panel: tools, seed shop, harvest totals, goal. */
export const PANEL = { x: 672, y: 112, w: 576, h: 568 };

/** The top bar: title, season calendar, coins, can and weather. */
export const TOPBAR = { height: 96 };

/** The gardener's walk speed, pixels per second. */
export const WALK_SPEED = 190;

/** The five crops. days: days to ripen at base speed. season: the season that loves it. */
export const CROPS = {
  carrot: { name: 'Carrot', days: 2, seedPrice: 2, sellPrice: 5, season: 'Spring', color: '#e07830', leaf: '#4d9b3a' },
  lettuce: { name: 'Lettuce', days: 2, seedPrice: 2, sellPrice: 4, season: null, color: '#7cc24a', leaf: '#5da53a' },
  tomato: { name: 'Tomato', days: 3, seedPrice: 4, sellPrice: 9, season: 'Summer', color: '#d93a2b', leaf: '#3f8f3a' },
  sunflower: { name: 'Sunflower', days: 3, seedPrice: 5, sellPrice: 11, season: 'Summer', color: '#f2b705', leaf: '#4d9b3a' },
  pumpkin: { name: 'Pumpkin', days: 4, seedPrice: 6, sellPrice: 18, season: 'Autumn', color: '#e8862e', leaf: '#3f7d33' },
};
export const CROP_ORDER = ['carrot', 'lettuce', 'tomato', 'sunflower', 'pumpkin'];

/** The three seasons, in the order the 9 days run through them. */
export const SEASONS = [
  { name: 'Spring', days: [1, 2, 3], rainChance: 0.3, color: '#7cc24a', sky: ['#bfe8a8', '#e8f7d8'] },
  { name: 'Summer', days: [4, 5, 6], rainChance: 0.2, color: '#f2b705', sky: ['#ffe9a8', '#fff6d8'] },
  { name: 'Autumn', days: [7, 8, 9], rainChance: 0.4, color: '#e8862e', sky: ['#f7c98f', '#fdeeda'] },
];

/** Tools, in the order the 1-4 keys and the panel show them. */
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'Till & clear weeds' },
  { id: 'plant', name: 'Plant', key: '2', hint: 'Sow the seed' },
  { id: 'water', name: 'Water', key: '3', hint: 'Wet a bed (+50)' },
  { id: 'harvest', name: 'Harvest', key: '4', hint: 'Pick a ripe crop' },
];

/** Tuning for water, soil and money. */
export const TUNING = {
  startCoins: 20,
  startSeeds: { carrot: 2, lettuce: 2, tomato: 1, sunflower: 1, pumpkin: 0 },
  canMax: 100,
  waterPerUse: 10,
  moisturePerWater: 50,
  moistureDrainPerDay: 40,
  /** Moisture at or above this counts as watered: crops grow 25% faster. */
  wetThreshold: 50,
  wetGrowthBonus: 1.25,
  /** Below the threshold but above bone dry, crops crawl at half speed; at 0 they stall. */
  dampGrowthFactor: 0.5,
  /** A crop in its favourite season grows 25% faster and sells for 1.5x. */
  seasonGrowthBonus: 1.25,
  seasonSellBonus: 1.5,
  /** Weeds sprout overnight: 0 to this many, on tilled empty beds. */
  maxWeedsPerNight: 2,
};

/** Grade bands: score = earnings + 5 per harvest. */
export const GRADES = [
  { grade: 'S', min: 350 },
  { grade: 'A', min: 220 },
  { grade: 'B', min: 130 },
  { grade: 'C', min: 60 },
  { grade: 'D', min: 0 },
];

/** Where the gardener stands when a day begins. */
export const GARDENER_START = { x: GRID.x + GRID.cell * 4, y: GRID.y + GRID.cell * 5 + 8 };

/** The season a day number belongs to (1-3 Spring, 4-6 Summer, 7-9 Autumn). */
export function seasonForDay(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.max(0, Math.floor((day - 1) / DAYS_PER_SEASON)))];
}

/** True when this crop loves the season of this day. */
export function isFavouriteSeason(cropId, day) {
  const fav = CROPS[cropId].season;
  return fav !== null && seasonForDay(day).name === fav;
}
