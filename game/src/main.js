// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between three screens: title, play and season over.
//
// ?seed=N fixes the weather and weeds. ?shot=start|water|harvest|autumn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
//
// Each frame the key actions are handled BEFORE the clicks, so a tool key pressed in the same
// frame as a click applies to that click.
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY_END, EVENT_GAME_OVER } from './world.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_RESTART, ACTION_TOOL_HARVEST,
  ACTION_TOOL_HOE, ACTION_TOOL_PLANT, ACTION_TOOL_WATER, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, panelHit, plotAtPoint } from './render.js';
import { stageShot } from './shots.js';
import { playSound, unlockAudio } from './audio.js';
import { CROP_ORDER } from './config.js';

const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, -1, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Till the grass, plant seeds, water the beds.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    playSound('day');
    announce(`Season over. Grade ${world.state.grade}. Press R to play again.`);
  }

  function endDayNow() {
    const events = world.endDay();
    playSound(world.state.weather === 'rain' ? 'rain' : 'day');
    announce(world.state.message);
    if (events & EVENT_GAME_OVER) endGame();
  }

  // Keys first: tool selection, end day, restart and confirm all land before any click.
  function handleActions() {
    for (const action of input.takeActions()) {
      unlockAudio();
      if (action & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
      else if (action & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
      else if (action & ACTION_END_DAY && screen === SCREEN_PLAY) endDayNow();
      else if (action & ACTION_TOOL_HOE) world.selectTool('hoe');
      else if (action & ACTION_TOOL_PLANT) world.selectTool('plant');
      else if (action & ACTION_TOOL_WATER) world.selectTool('water');
      else if (action & ACTION_TOOL_HARVEST) world.selectTool('harvest');
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      unlockAudio();
      if (screen === SCREEN_TITLE) {
        startGame();
        continue;
      }
      if (screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      const hit = panelHit(click.x, click.y);
      if (hit) {
        if (hit.kind === 'tool') {
          world.selectTool(['hoe', 'plant', 'water', 'harvest'][hit.index]);
          playSound('click');
        } else if (hit.kind === 'shop') {
          const before = world.state.seeds[CROP_ORDER[hit.index]];
          if (world.selectSeed(CROP_ORDER[hit.index])) {
            playSound(world.state.seeds[CROP_ORDER[hit.index]] > before ? 'buy' : 'click');
          } else playSound('error');
        } else if (hit.kind === 'pond') {
          if (world.refillCan()) playSound('water');
          else playSound('error');
        } else if (hit.kind === 'endDay') {
          endDayNow();
        }
        announce(world.state.message);
        continue;
      }
      const plot = plotAtPoint(click.x, click.y);
      if (plot >= 0) {
        const sound = world.useTool(plot);
        if (sound) playSound(sound);
        if (sound === 'harvest') playSound('coin');
        announce(world.state.message);
      }
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const dir = input.direction();
    if (dir.x !== 0 || dir.y !== 0) world.walk(dir.x, dir.y, STEP);
    const events = world.tick(STEP);
    if (events & EVENT_GAME_OVER) endGame();
    else if (events & EVENT_DAY_END) {
      playSound(world.state.weather === 'rain' ? 'rain' : 'day');
      announce(world.state.message);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const mouse = input.mouse();
    renderer.draw(world.state, screen, plotAtPoint(mouse.x, mouse.y), now);
  }

  // Leaving the tab ends the day rather than letting daylight burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) endDayNow();
  });

  // A handle for playtests and screenshots: the live state, never a network call.
  window.__dewdrop = { state: world.state, screen: () => screen };
  announce('Dewdrop Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
