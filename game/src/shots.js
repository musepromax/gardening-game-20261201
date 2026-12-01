// The screenshot scenes behind ?shot=start|water|harvest|autumn. Each one plays the real
// rules forward from a fresh world with the seeded random, steering with small scripted days
// (till, buy, plant, water, end the day), so every frame is what a short game really looks
// like and the same seed always gives the same frame.
import { GRID } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Hoe every bed: clear weeds, till the grass. */
function tillAll(world) {
  world.state.plots.forEach((plot, i) => {
    if (plot.weed || !plot.tilled) world.till(i);
  });
}

/** Buy seeds until `count` are owned, or the purse runs out. */
function buyUpTo(world, type, count) {
  while ((world.state.seeds[type] ?? 0) < count && world.state.coins >= 2) {
    if (!world.buySeed(type)) break;
  }
}

/** Plant `type` on the given plot indexes (buying seed first when short). */
function plantOn(world, type, indexes) {
  for (const i of indexes) {
    buyUpTo(world, type, 1);
    world.state.selectedSeed = type;
    world.plant(i);
  }
}

/** Water every bed holding a crop, refilling at the pond whenever the can runs low. */
function waterAllCrops(world) {
  world.state.plots.forEach((plot, i) => {
    if (!plot.crop) return;
    if (world.state.can < 10) world.refillCan();
    world.water(i);
  });
}

/** One scripted day: hoe, plant the given map, water everything, let night fall. */
function playDay(world, plantMap) {
  tillAll(world);
  for (const [type, indexes] of Object.entries(plantMap)) plantOn(world, type, indexes);
  waterAllCrops(world);
  world.endDay();
}

/** Park the gardener beside a plot, watering can in hand. */
function poseGardener(world, col, row) {
  world.state.gardener.x = GRID.x + col * GRID.cell + GRID.plot / 2;
  world.state.gardener.y = GRID.y + row * GRID.cell + GRID.plot + 14;
  world.state.gardener.face = 1;
  world.state.tool = 'water';
}

/**
 * Set `world` to the named scene (start, water, harvest or autumn; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'water') return stageWater(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'autumn') return stageAutumn(world);
  return stageStart(world);
}

/** Day 1, title over a fresh Spring garden with a few beds already sown. */
function stageStart(world) {
  tillAll(world);
  plantOn(world, 'carrot', [1, 2]);
  plantOn(world, 'lettuce', [9, 10]);
  waterAllCrops(world);
  poseGardener(world, 3, 1);
  return { screen: SCREEN_TITLE };
}

/** Day 2: two rows sown on day 1, watered again this morning, can in hand. */
function stageWater(world) {
  playDay(world, { carrot: [0, 1, 2, 3], lettuce: [4, 5, 6], tomato: [8, 9], sunflower: [12] });
  tillAll(world);
  plantOn(world, 'carrot', [16, 17]);
  waterAllCrops(world);
  poseGardener(world, 3, 1);
  return { screen: SCREEN_PLAY };
}

/** Day 5, Summer: tomatoes and sunflowers sown on day 2 stand ripe; a few already sold. */
function stageHarvest(world) {
  playDay(world, { carrot: [0, 1, 2, 3], lettuce: [8, 9] });
  playDay(world, { tomato: [10, 11, 12], sunflower: [13, 14], carrot: [4, 5] });
  // Day 3: the day-1 carrots are ripe — sell them, sow more.
  tillAll(world);
  [0, 1, 2, 3].forEach((i) => world.harvest(i));
  plantOn(world, 'tomato', [16, 17]);
  plantOn(world, 'lettuce', [18]);
  waterAllCrops(world);
  world.endDay();
  // Day 4: keep everything wet; the day-2 tomatoes ripen tomorrow.
  tillAll(world);
  waterAllCrops(world);
  world.endDay();
  // Day 5: sell two ripe tomatoes for the harvest totals, leave the rest standing.
  world.harvest(10);
  world.harvest(13);
  poseGardener(world, 5, 1);
  world.state.tool = 'harvest';
  return { screen: SCREEN_PLAY };
}

/** Day 8, Autumn: pumpkins sown on day 4 stand ripe; late lettuce still grows. */
function stageAutumn(world) {
  playDay(world, { carrot: [0, 1, 2, 3], lettuce: [8, 9] });
  playDay(world, { tomato: [10, 11], sunflower: [12], carrot: [4, 5] });
  tillAll(world);
  [0, 1, 2, 3].forEach((i) => world.harvest(i));
  plantOn(world, 'lettuce', [16]);
  waterAllCrops(world);
  world.endDay();
  // Day 4: sow the pumpkins that will ripen for day 8, plus more tomatoes.
  tillAll(world);
  plantOn(world, 'pumpkin', [18, 19, 20, 21]);
  plantOn(world, 'tomato', [22, 23]);
  waterAllCrops(world);
  world.endDay();
  // Days 5-7: water, sell what ripens, and sow late lettuce for a growing bed.
  for (let day = 5; day <= 7; day += 1) {
    tillAll(world);
    world.state.plots.forEach((plot, i) => {
      if (plot.crop && plot.crop.progress >= 1 && plot.crop.type !== 'pumpkin') world.harvest(i);
    });
    if (day === 7) plantOn(world, 'lettuce', [24, 25]);
    waterAllCrops(world);
    world.endDay();
  }
  poseGardener(world, 1, 2);
  world.state.tool = 'harvest';
  return { screen: SCREEN_PLAY };
}
