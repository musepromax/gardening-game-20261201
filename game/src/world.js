// Dewdrop Acres: the pure rules. No DOM, no canvas, no sound here, so Node can import this
// file and drive a whole game: every tool, the shop, the pond, nights, rain, weeds, the day
// timer and the final grade. render.js paints whatever this state holds; main.js wires input
// to these functions and plays the sounds they name.
//
// A plot: { tilled, crop: null | { type, progress }, moisture 0-100, weed }.
// progress is 0..1 of the crop's days; 1 means ripe and ready to pick.
import {
  CROPS, CROP_ORDER, DAY_SECONDS, GRADES, GARDENER_START, GRID, SEASONS,
  TOTAL_DAYS, TUNING, WALK_SPEED, isFavouriteSeason, seasonForDay,
} from './config.js';

export const EVENT_DAY_END = 1;
export const EVENT_GAME_OVER = 2;

/** A fresh plot: wild grass, dry soil, nothing growing. */
function freshPlot() {
  return { tilled: false, crop: null, moisture: 0, weed: false };
}

/** A fresh game state for one run. */
export function createWorld(random) {
  const state = {
    day: 1,
    timeInDay: 0,
    coins: TUNING.startCoins,
    can: TUNING.canMax,
    seeds: { ...TUNING.startSeeds },
    selectedSeed: 'carrot',
    tool: 'hoe',
    plots: Array.from({ length: GRID.cols * GRID.rows }, freshPlot),
    harvested: Object.fromEntries(CROP_ORDER.map((id) => [id, 0])),
    earnings: 0,
    weather: 'sunny',
    gardener: { x: GARDENER_START.x, y: GARDENER_START.y, moving: false, face: 1 },
    over: false,
    grade: null,
    message: 'Welcome to Dewdrop Acres!',
    messageTime: 0,
  };
  const world = { state, random };

  /** Reset to a fresh game (R restarts). */
  world.reset = function reset() {
    const fresh = createWorld(random);
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, fresh.state);
  };

  /** Plot helpers. */
  world.plotIndex = function plotIndex(col, row) {
    return row * GRID.cols + col;
  };
  world.plotAt = function plotAt(col, row) {
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
    return state.plots[world.plotIndex(col, row)];
  };

  /** Show a short toast line (the panel's message row and the status line read it). */
  world.say = function say(text) {
    state.message = text;
    state.messageTime = 0;
  };

  /** The season today, and whether it rained last night. */
  world.season = function season() {
    return seasonForDay(state.day);
  };

  /** How fast a crop grows on this bed today: season love and wet soil both help. */
  world.growthRate = function growthRate(plot, cropId) {
    if (plot.moisture <= 0) return 0;
    let rate = plot.moisture >= TUNING.wetThreshold ? TUNING.wetGrowthBonus : TUNING.dampGrowthFactor;
    if (isFavouriteSeason(cropId, state.day)) rate *= TUNING.seasonGrowthBonus;
    return rate;
  };

  /** Hoe: till wild grass, or clear weeds from a tilled bed. Returns true when it did work. */
  world.till = function till(index) {
    const plot = state.plots[index];
    if (!plot) return false;
    if (plot.weed) {
      plot.weed = false;
      world.say('Weeds cleared.');
      return true;
    }
    if (!plot.tilled) {
      plot.tilled = true;
      world.say('Bed tilled.');
      return true;
    }
    world.say('Already tilled.');
    return false;
  };

  /** Plant the selected seed: needs a tilled, weed-free, empty bed and a seed to spend. */
  world.plant = function plant(index) {
    const plot = state.plots[index];
    if (!plot) return false;
    if (!plot.tilled) {
      world.say('Till the grass first.');
      return false;
    }
    if (plot.weed) {
      world.say('Hoe the weeds out first.');
      return false;
    }
    if (plot.crop) {
      world.say('Something already grows here.');
      return false;
    }
    const type = state.selectedSeed;
    if ((state.seeds[type] ?? 0) <= 0) {
      world.say(`No ${CROPS[type].name} seeds left — buy more in the shop.`);
      return false;
    }
    state.seeds[type] -= 1;
    plot.crop = { type, progress: 0 };
    world.say(`${CROPS[type].name} sown. Water it!`);
    return true;
  };

  /** Water a tilled bed: +50 moisture for 10 from the can. Grass cannot be watered. */
  world.water = function water(index) {
    const plot = state.plots[index];
    if (!plot) return false;
    if (!plot.tilled) {
      world.say('Water the beds, not the grass.');
      return false;
    }
    if (state.can < TUNING.waterPerUse) {
      world.say('The can is empty — refill at the pond.');
      return false;
    }
    state.can -= TUNING.waterPerUse;
    plot.moisture = Math.min(100, plot.moisture + TUNING.moisturePerWater);
    world.say('Splish! The soil drinks it in.');
    return true;
  };

  /** Harvest a ripe crop: it pays its price, 1.5x in its favourite season. */
  world.harvest = function harvest(index) {
    const plot = state.plots[index];
    if (!plot || !plot.crop) return false;
    if (plot.crop.progress < 1) {
      world.say('Not ripe yet — give it another day.');
      return false;
    }
    const type = plot.crop.type;
    const bonus = isFavouriteSeason(type, state.day);
    const paid = Math.round(CROPS[type].sellPrice * (bonus ? TUNING.seasonSellBonus : 1));
    state.coins += paid;
    state.earnings += paid;
    state.harvested[type] += 1;
    plot.crop = null;
    world.say(`${CROPS[type].name} sold for $${paid}${bonus ? ' — season bonus!' : ''}.`);
    return true;
  };

  /** Buy one seed of a crop: refuses when the purse is too light. */
  world.buySeed = function buySeed(type) {
    const crop = CROPS[type];
    if (!crop) return false;
    if (state.coins < crop.seedPrice) {
      world.say(`Not enough coins for ${crop.name} seeds.`);
      return false;
    }
    state.coins -= crop.seedPrice;
    state.seeds[type] = (state.seeds[type] ?? 0) + 1;
    state.selectedSeed = type;
    world.say(`Bought a ${crop.name} seed ($${crop.seedPrice}).`);
    return true;
  };

  /** Click a seed row: buy one when the purse allows (and select it); otherwise just select
   *  what is already owned, or say the purse is too light. */
  world.selectSeed = function selectSeed(type) {
    if (!CROPS[type]) return false;
    if (state.coins >= CROPS[type].seedPrice) return world.buySeed(type);
    if ((state.seeds[type] ?? 0) > 0) {
      state.selectedSeed = type;
      world.say(`${CROPS[type].name} selected.`);
      return true;
    }
    world.say(`Not enough coins for ${CROPS[type].name} seeds.`);
    return false;
  };

  /** The pond refills the watering can, free. */
  world.refillCan = function refillCan() {
    if (state.can >= TUNING.canMax) {
      world.say('The can is already full.');
      return false;
    }
    state.can = TUNING.canMax;
    world.say('Can refilled at the pond.');
    return true;
  };

  /** Pick a tool (keys 1-4, or the panel). */
  world.selectTool = function selectTool(tool) {
    if (!['hoe', 'plant', 'water', 'harvest'].includes(tool)) return false;
    state.tool = tool;
    return true;
  };

  /** Use the current tool on a plot; returns the sound the action should play. */
  world.useTool = function useTool(index) {
    if (state.over) return null;
    const plot = state.plots[index];
    if (!plot) return null;
    if (state.tool === 'hoe') return world.till(index) ? 'till' : 'error';
    if (state.tool === 'plant') return world.plant(index) ? 'plant' : 'error';
    if (state.tool === 'water') return world.water(index) ? 'water' : 'error';
    if (state.tool === 'harvest') return world.harvest(index) ? 'harvest' : 'error';
    return null;
  };

  /** Walk the gardener, clamped to the garden and its paths. */
  world.walk = function walk(dx, dy, dt) {
    const g = state.gardener;
    const speed = WALK_SPEED * dt;
    const nx = Math.min(GRID.x + GRID.cell * GRID.cols - 8, Math.max(GRID.x - 24, g.x + dx * speed));
    const ny = Math.min(GRID.y + GRID.cell * GRID.rows + 40, Math.max(GRID.y - 56, g.y + dy * speed));
    g.moving = nx !== g.x || ny !== g.y;
    if (dx !== 0) g.face = dx > 0 ? 1 : -1;
    g.x = nx;
    g.y = ny;
  };

  /** Night falls: crops grow on the day's moisture, soil dries, rain may soak the beds, weeds
   *  sprout on tilled empty beds, and the calendar turns. Returns EVENT_DAY_END / EVENT_GAME_OVER. */
  world.endDay = function endDay() {
    if (state.over) return 0;
    // Grow on the moisture the beds hold as the day ends.
    for (const plot of state.plots) {
      if (!plot.crop) continue;
      const rate = world.growthRate(plot, plot.crop.type);
      plot.crop.progress = Math.min(1, plot.crop.progress + rate / CROPS[plot.crop.type].days);
    }
    // Soil dries overnight.
    for (const plot of state.plots) {
      plot.moisture = Math.max(0, plot.moisture - TUNING.moistureDrainPerDay);
    }
    // Rain soaks every bed free; the chance depends on the season just ending.
    const season = world.season();
    const rained = random.next() < season.rainChance;
    if (rained) {
      for (const plot of state.plots) plot.moisture = 100;
    }
    // Weeds sprout on tilled, empty, weed-free beds.
    const empty = state.plots.map((plot, i) => ({ plot, i })).filter(({ plot }) => plot.tilled && !plot.crop && !plot.weed);
    const weedCount = random.int(TUNING.maxWeedsPerNight + 1);
    for (let n = 0; n < weedCount && empty.length > 0; n += 1) {
      const pick = empty.splice(random.int(empty.length), 1)[0];
      pick.plot.weed = true;
    }
    state.day += 1;
    state.timeInDay = 0;
    state.weather = rained ? 'rain' : 'sunny';
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      state.grade = world.grade();
      world.say(`Season over! Grade ${state.grade}. Press R to play again.`);
      return EVENT_GAME_OVER;
    }
    world.say(rained
      ? `Day ${state.day} — ${world.season().name}. Last night's rain soaked the beds!`
      : `Day ${state.day} — ${world.season().name}. A fresh morning.`);
    return EVENT_DAY_END;
  };

  /** The final grade from harvests and earnings. */
  world.grade = function grade() {
    const harvests = CROP_ORDER.reduce((sum, id) => sum + state.harvested[id], 0);
    const score = state.earnings + harvests * 5;
    for (const band of GRADES) {
      if (score >= band.min) return band.grade;
    }
    return 'D';
  };

  world.totalHarvests = function totalHarvests() {
    return CROP_ORDER.reduce((sum, id) => sum + state.harvested[id], 0);
  };

  world.score = function score() {
    return state.earnings + world.totalHarvests() * 5;
  };

  /** Advance the day clock; at 60 s the day ends by itself. Returns endDay's events. */
  world.tick = function tick(dt) {
    if (state.over) return 0;
    state.timeInDay += dt;
    state.messageTime += dt;
    if (state.timeInDay >= DAY_SECONDS) return world.endDay();
    return 0;
  };

  return world;
}

export { CROPS, CROP_ORDER, SEASONS, TOTAL_DAYS, TUNING };
