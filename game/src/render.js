// Dewdrop Acres: all the canvas art — the garden, the gardener, the pond, the HUD with its
// season calendar, the right-hand panel, and the title and season-end screens. It only reads
// the world state and paints it; it never changes a rule. Every shape is drawn by hand here:
// no images, no fonts and no files beyond this code.
import { CROPS, CROP_ORDER, DAY_SECONDS, GRID, PANEL, POND, SEASONS, TOOLS, TOPBAR, TOTAL_DAYS, TUNING, VIEW, seasonForDay } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Panel geometry the click handling in main.js shares with the drawing below. */
const TOOL_BUTTONS = TOOLS.map((tool, i) => ({
  tool: tool.id, x: PANEL.x + i * 148, y: 150, w: 132, h: 60,
}));
const SHOP_ROWS = CROP_ORDER.map((id, i) => ({
  id, x: PANEL.x, y: 252 + i * 46, w: PANEL.w, h: 42,
}));
const END_DAY_BUTTON = { x: PANEL.x, y: 652, w: PANEL.w, h: 36 };
const CALENDAR = { x: 463, y: 28, box: 34, gap: 6 };

/** Which plot, if any, a canvas point falls on; -1 when none. */
export function plotAtPoint(x, y) {
  const col = Math.floor((x - GRID.x) / GRID.cell);
  const row = Math.floor((y - GRID.y) / GRID.cell);
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
  const px = GRID.x + col * GRID.cell;
  const py = GRID.y + row * GRID.cell;
  if (x < px || x > px + GRID.plot || y < py || y > py + GRID.plot) return -1;
  return row * GRID.cols + col;
}

/** What a canvas point hits in the panel or the pond, for main.js click handling. */
export function panelHit(x, y) {
  for (let i = 0; i < TOOL_BUTTONS.length; i += 1) {
    const b = TOOL_BUTTONS[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { kind: 'tool', index: i };
  }
  for (let i = 0; i < SHOP_ROWS.length; i += 1) {
    const r = SHOP_ROWS[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'shop', index: i };
  }
  if (x >= END_DAY_BUTTON.x && x <= END_DAY_BUTTON.x + END_DAY_BUTTON.w
    && y >= END_DAY_BUTTON.y && y <= END_DAY_BUTTON.y + END_DAY_BUTTON.h) return { kind: 'endDay' };
  if (x >= POND.x && x <= POND.x + POND.w && y >= POND.y && y <= POND.y + POND.h) return { kind: 'pond' };
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 14, weight = '400', color = '#2c2417', align = 'left', baseline = 'alphabetic' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, options) {
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, cy, options);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) text(ctx, line, x, cy, options);
  return cy;
}

function drawSun(ctx, x, y, r) {
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f7c948';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
    ctx.lineTo(x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8));
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = '#eef3f7';
  ctx.beginPath();
  ctx.arc(x, y, 10 * s, 0, Math.PI * 2);
  ctx.arc(x + 11 * s, y - 4 * s, 12 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fb8e8';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(x + 4 * s + i * 9 * s, y + 14 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One crop plant at its growth stage: sprout, growing, ripe. */
function drawCrop(ctx, cx, baseY, type, progress) {
  const crop = CROPS[type];
  const stage = progress >= 1 ? 2 : progress >= 0.34 ? 1 : 0;
  ctx.strokeStyle = crop.leaf;
  ctx.fillStyle = crop.leaf;
  ctx.lineWidth = 2;
  if (type === 'sunflower') {
    const h = stage === 0 ? 10 : stage === 1 ? 26 : 40;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY - h);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx - 7, baseY - h * 0.55, 7, 3.5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 7, baseY - h * 0.45, 7, 3.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (stage === 2) {
      ctx.fillStyle = '#f2b705';
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * 11, baseY - h - 2 + Math.sin(a) * 11, 5, 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath();
      ctx.arc(cx, baseY - h - 2, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (stage === 1) {
      ctx.fillStyle = '#8fae3e';
      ctx.beginPath();
      ctx.arc(cx, baseY - h - 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (type === 'pumpkin') {
    ctx.beginPath();
    ctx.moveTo(cx - 18, baseY);
    ctx.quadraticCurveTo(cx, baseY - 8, cx + 18, baseY - 2);
    ctx.stroke();
    if (stage === 0) {
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 5, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (stage === 1) {
      ctx.beginPath();
      ctx.ellipse(cx - 8, baseY - 6, 8, 5, -0.3, 0, Math.PI * 2);
      ctx.ellipse(cx + 8, baseY - 6, 8, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 12, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c96a1e';
      ctx.lineWidth = 1.5;
      for (const off of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.ellipse(cx + off, baseY - 12, 4, 11, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 23);
      ctx.quadraticCurveTo(cx + 4, baseY - 30, cx + 9, baseY - 28);
      ctx.stroke();
    }
    return;
  }
  if (type === 'lettuce') {
    const r = stage === 0 ? 5 : stage === 1 ? 10 : 15;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.55, baseY - r * 0.5 + Math.sin(a) * r * 0.35, r * 0.55, r * 0.4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (type === 'tomato') {
    const r = stage === 0 ? 6 : stage === 1 ? 12 : 16;
    ctx.beginPath();
    ctx.arc(cx, baseY - r * 0.7, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stage === 2 ? crop.color : '#7a9b3a';
    for (const [dx, dy, rr] of [[-7, -4, 4], [7, -7, 4], [0, -12, 4.5], [-2, 2, 3.5]]) {
      if (stage === 0) break;
      ctx.beginPath();
      ctx.arc(cx + dx, baseY + dy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Carrot: feathery tops, and the orange shoulder shows when ripe.
  const h = stage === 0 ? 8 : stage === 1 ? 16 : 22;
  ctx.lineWidth = 2.5;
  for (const dx of [-7, -2, 3, 8]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 0.5, baseY);
    ctx.quadraticCurveTo(cx + dx, baseY - h * 0.7, cx + dx * 1.2, baseY - h);
    ctx.stroke();
  }
  if (stage === 2) {
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 2, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWeed(ctx, cx, baseY) {
  ctx.strokeStyle = '#2f6b2f';
  ctx.lineWidth = 2.5;
  for (const dx of [-9, -4, 0, 5, 10]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 0.6, baseY);
    ctx.quadraticCurveTo(cx + dx, baseY - 12, cx + dx * 1.3, baseY - 18 - Math.abs(dx) * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#b678d8';
  ctx.beginPath();
  ctx.arc(cx + 2, baseY - 20, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlot(ctx, plot, col, row, hovered) {
  const x = GRID.x + col * GRID.cell;
  const y = GRID.y + row * GRID.cell;
  const s = GRID.plot;
  if (!plot.tilled) {
    ctx.fillStyle = '#69a84f';
    roundRect(ctx, x, y, s, s, 8);
    ctx.fill();
    ctx.strokeStyle = '#55853f';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i += 1) {
      const bx = x + 10 + i * 14;
      ctx.beginPath();
      ctx.moveTo(bx, y + s - 8);
      ctx.quadraticCurveTo(bx + 3, y + s - 22, bx + 1, y + s - 30);
      ctx.stroke();
    }
  } else {
    const wet = plot.moisture >= TUNING.wetThreshold;
    ctx.fillStyle = wet ? '#6b4423' : '#8a5a33';
    roundRect(ctx, x, y, s, s, 8);
    ctx.fill();
    ctx.strokeStyle = wet ? '#5a3a1e' : '#744a28';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + 8, y + i * 16);
      ctx.lineTo(x + s - 8, y + i * 16);
      ctx.stroke();
    }
    if (plot.crop) drawCrop(ctx, x + s / 2, y + s - 10, plot.crop.type, plot.crop.progress);
    else if (plot.weed) drawWeed(ctx, x + s / 2, y + s - 8);
    // Moisture bar along the bed's foot.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 6, y + s - 7, s - 12, 4);
    ctx.fillStyle = '#5db7e8';
    ctx.fillRect(x + 6, y + s - 7, (s - 12) * (plot.moisture / 100), 4);
  }
  if (hovered) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x - 1, y - 1, s + 2, s + 2, 9);
    ctx.stroke();
  }
}

function drawGardener(ctx, g, tool, now) {
  const bob = g.moving ? Math.sin(now / 90) * 1.5 : 0;
  const x = g.x;
  const y = g.y + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs and overalls.
  ctx.fillStyle = '#4a6fa5';
  ctx.fillRect(x - 8, y - 16, 7, 16);
  ctx.fillRect(x + 1, y - 16, 7, 16);
  // Shirt.
  ctx.fillStyle = '#e07856';
  roundRect(ctx, x - 10, y - 32, 20, 18, 6);
  ctx.fill();
  // Head and straw hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(x, y - 38, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c15a';
  ctx.beginPath();
  ctx.ellipse(x, y - 44, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 45, 7, Math.PI, 0);
  ctx.fill();
  // The watering can, in hand whenever the Water tool is selected.
  if (tool === 'water') {
    const dir = g.face >= 0 ? 1 : -1;
    const cx = x + dir * 14;
    ctx.fillStyle = '#7f8c99';
    roundRect(ctx, cx - 7, y - 26, 14, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#7f8c99';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 6, y - 24);
    ctx.lineTo(cx + dir * 15, y - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - dir * 7, y - 25);
    ctx.quadraticCurveTo(cx - dir * 13, y - 28, cx - dir * 12, y - 20);
    ctx.stroke();
    ctx.fillStyle = '#5db7e8';
    ctx.beginPath();
    ctx.arc(cx + dir * 16, y - 17, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + dir * 13, y - 13, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPond(ctx) {
  ctx.fillStyle = '#3d7ea6';
  roundRect(ctx, POND.x, POND.y, POND.w, POND.h, 18);
  ctx.fill();
  ctx.fillStyle = '#5db7e8';
  roundRect(ctx, POND.x + 8, POND.y + 8, POND.w - 16, POND.h - 16, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (const [ry, rw] of [[30, 60], [52, 90], [74, 70]]) {
    ctx.beginPath();
    ctx.ellipse(POND.x + POND.w / 2, POND.y + ry, rw / 2, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Reeds at the pond's edge.
  ctx.strokeStyle = '#3f8f3a';
  ctx.lineWidth = 2.5;
  for (const rx of [POND.x + 16, POND.x + 28, POND.x + POND.w - 20]) {
    ctx.beginPath();
    ctx.moveTo(rx, POND.y + 12);
    ctx.lineTo(rx + 3, POND.y - 8);
    ctx.stroke();
  }
  text(ctx, 'Pond — click to refill the can', POND.x, POND.y - 8, { size: 13, color: '#4a5a3a' });
}

function drawTopBar(ctx, state) {
  const season = seasonForDay(state.day);
  text(ctx, 'Dewdrop Acres', 32, 38, { size: 28, weight: '700', color: '#2c4a22' });
  text(ctx, 'A tiny gardening game · 9 days, 3 seasons', 32, 62, { size: 13, color: '#5a6b4a' });
  // Season calendar: 9 boxes, past days ticked, today ringed.
  text(ctx, `Day ${state.day} / ${TOTAL_DAYS} · ${season.name}`, CALENDAR.x + (9 * (CALENDAR.box + CALENDAR.gap) - CALENDAR.gap) / 2, 18, { size: 13, weight: '700', color: '#2c4a22', align: 'center' });
  for (let d = 1; d <= TOTAL_DAYS; d += 1) {
    const s = seasonForDay(d);
    const bx = CALENDAR.x + (d - 1) * (CALENDAR.box + CALENDAR.gap);
    const by = CALENDAR.y;
    ctx.fillStyle = d < state.day ? '#c9c2b4' : s.color;
    if (d > state.day) ctx.globalAlpha = 0.45;
    roundRect(ctx, bx, by, CALENDAR.box, CALENDAR.box, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (d === state.day) {
      ctx.strokeStyle = '#2c2417';
      ctx.lineWidth = 3;
      roundRect(ctx, bx - 2, by - 2, CALENDAR.box + 4, CALENDAR.box + 4, 9);
      ctx.stroke();
    }
    text(ctx, String(d), bx + CALENDAR.box / 2, by + CALENDAR.box / 2 + 1, { size: 15, weight: '700', color: '#ffffff', align: 'center', baseline: 'middle' });
    if (d < state.day) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx + 10, by + 18);
      ctx.lineTo(bx + 15, by + 23);
      ctx.lineTo(bx + 25, by + 11);
      ctx.stroke();
    }
  }
  // Coins, can and weather on the right.
  const rx = 1000;
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(rx + 10, 30, 9, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '$', rx + 10, 31, { size: 13, weight: '700', color: '#7a5a10', align: 'center', baseline: 'middle' });
  text(ctx, `Coins: ${state.coins}`, rx + 26, 35, { size: 17, weight: '700', color: '#2c2417' });
  text(ctx, `Can: ${state.can}/${TUNING.canMax}`, rx, 62, { size: 14, weight: '700', color: '#2c5a7a' });
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRect(ctx, rx + 108, 50, 140, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#5db7e8';
  roundRect(ctx, rx + 108, 50, 140 * (state.can / TUNING.canMax), 12, 6);
  ctx.fill();
  if (state.weather === 'rain') drawCloud(ctx, 1160, 82, 0.9);
  else drawSun(ctx, 1168, 84, 9);
  text(ctx, state.weather === 'rain' ? 'Rain' : 'Sunny', 1190, 89, { size: 14, color: '#2c4a22' });
  // Daylight left in the day.
  const dayLeft = state.over ? 0 : 1 - state.timeInDay / DAY_SECONDS;
  text(ctx, 'Daylight', GRID.x, 500, { size: 12, color: '#5a6b4a' });
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, GRID.x + 62, 490, GRID.cell * GRID.cols - 62, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#f7c948';
  roundRect(ctx, GRID.x + 62, 490, (GRID.cell * GRID.cols - 62) * dayLeft, 12, 6);
  ctx.fill();
}

function drawPanel(ctx, state) {
  ctx.fillStyle = '#fbf6e9';
  roundRect(ctx, PANEL.x - 12, PANEL.y - 12, PANEL.w + 24, PANEL.h + 24, 14);
  ctx.fill();
  ctx.strokeStyle = '#d8c9a3';
  ctx.lineWidth = 1.5;
  roundRect(ctx, PANEL.x - 12, PANEL.y - 12, PANEL.w + 24, PANEL.h + 24, 14);
  ctx.stroke();

  text(ctx, 'Tools  (keys 1–4)', PANEL.x, 138, { size: 15, weight: '700', color: '#2c4a22' });
  TOOLS.forEach((tool, i) => {
    const b = TOOL_BUTTONS[i];
    const selected = state.tool === tool.id;
    ctx.fillStyle = selected ? '#2c4a22' : '#ffffff';
    roundRect(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? '#2c4a22' : '#d8c9a3';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.stroke();
    const fg = selected ? '#ffffff' : '#2c2417';
    const dim = selected ? '#cfe3b8' : '#7a6a55';
    text(ctx, `${tool.key}  ${tool.name}`, b.x + 10, b.y + 24, { size: 16, weight: '700', color: fg });
    text(ctx, tool.hint, b.x + 10, b.y + 44, { size: 11, color: dim });
  });

  text(ctx, 'Seed Shop — click a row to buy & select', PANEL.x, 240, { size: 15, weight: '700', color: '#2c4a22' });
  CROP_ORDER.forEach((id, i) => {
    const crop = CROPS[id];
    const r = SHOP_ROWS[i];
    const selected = state.selectedSeed === id;
    ctx.fillStyle = selected ? '#e8f3d8' : '#ffffff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#2c4a22' : '#e3dcc8';
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(r.x + 20, r.y + 21, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, r.x + 38, r.y + 26, { size: 15, weight: '700', color: '#2c2417' });
    const seasonTag = crop.season ? `♥ ${crop.season}` : 'any season';
    text(ctx, `${crop.days}d · seed $${crop.seedPrice} → sells $${crop.sellPrice} · ${seasonTag}`, r.x + 130, r.y + 26, { size: 13, color: '#5a6b4a' });
    text(ctx, `owned ×${state.seeds[id] ?? 0}`, r.x + r.w - 14, r.y + 26, { size: 14, weight: '700', color: '#2c4a22', align: 'right' });
  });

  text(ctx, 'Harvest', PANEL.x, 500, { size: 15, weight: '700', color: '#2c4a22' });
  CROP_ORDER.forEach((id, i) => {
    const bx = PANEL.x + i * 115;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, bx, 512, 106, 42, 8);
    ctx.fill();
    ctx.strokeStyle = '#e3dcc8';
    ctx.lineWidth = 1;
    roundRect(ctx, bx, 512, 106, 42, 8);
    ctx.stroke();
    ctx.fillStyle = CROPS[id].color;
    ctx.beginPath();
    ctx.arc(bx + 15, 533, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${CROPS[id].name} ×${state.harvested[id]}`, bx + 26, 538, { size: 12, weight: '700', color: '#2c2417' });
  });
  text(ctx, `Earned so far: $${state.earnings}   ·   Total harvests: ${CROP_ORDER.reduce((s, id) => s + state.harvested[id], 0)}`, PANEL.x, 576, { size: 14, color: '#2c4a22' });

  text(ctx, 'Goal', PANEL.x, 600, { size: 15, weight: '700', color: '#2c4a22' });
  ctx.font = `13px ${FONT}`;
  wrapText(ctx, 'Grow, harvest and earn across 9 days. A crop in its favourite season grows 25% faster and sells for 1.5× — plant for the season and keep the beds wet.', PANEL.x, 620, PANEL.w, 17, { size: 13, color: '#5a6b4a' });

  ctx.fillStyle = '#2c4a22';
  roundRect(ctx, END_DAY_BUTTON.x, END_DAY_BUTTON.y, END_DAY_BUTTON.w, END_DAY_BUTTON.h, 9);
  ctx.fill();
  text(ctx, 'End Day  (E) — let night fall', END_DAY_BUTTON.x + END_DAY_BUTTON.w / 2, END_DAY_BUTTON.y + 24, { size: 15, weight: '700', color: '#ffffff', align: 'center' });
}

function drawToast(ctx, state) {
  ctx.fillStyle = 'rgba(251,246,233,0.95)';
  roundRect(ctx, 272, 560, 336, 110, 12);
  ctx.fill();
  ctx.strokeStyle = '#d8c9a3';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 272, 560, 336, 110, 12);
  ctx.stroke();
  ctx.font = `14px ${FONT}`;
  wrapText(ctx, state.message, 286, 584, 308, 19, { size: 14, color: '#2c2417' });
  text(ctx, 'WASD walk · 1–4 tools · click a bed to use it · E end day · R restart', 32, 700, { size: 12, color: '#5a6b4a' });
}

function drawTitleCard(ctx, state) {
  ctx.fillStyle = 'rgba(30,45,25,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fbf6e9';
  roundRect(ctx, 340, 150, 600, 420, 18);
  ctx.fill();
  ctx.strokeStyle = '#2c4a22';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 340, 150, 600, 420, 18);
  ctx.stroke();
  text(ctx, 'Dewdrop Acres', 640, 220, { size: 46, weight: '800', color: '#2c4a22', align: 'center' });
  text(ctx, 'A tiny gardening game', 640, 256, { size: 18, color: '#5a6b4a', align: 'center' });
  ctx.font = `15px ${FONT}`;
  wrapText(ctx, 'Till the grass, sow seeds, keep the beds wet and pick your crops ripe. Each season loves different crops: Spring carrots, Summer tomatoes and sunflowers, Autumn pumpkins — plant for the season and they grow 25% faster and sell for 1.5×.', 400, 300, 480, 22, { size: 15, color: '#2c2417', align: 'center' });
  text(ctx, 'You have 9 days across 3 seasons. Mind the weeds, mind the rain, mind the pond.', 640, 420, { size: 14, color: '#5a6b4a', align: 'center' });
  text(ctx, 'Click or press Space to start', 640, 500, { size: 19, weight: '700', color: '#2c4a22', align: 'center' });
  text(ctx, 'WASD / arrows walk · 1–4 tools · click beds, shop & pond · E end day · R restart', 640, 534, { size: 13, color: '#7a6a55', align: 'center' });
}

function drawOverCard(ctx, state) {
  ctx.fillStyle = 'rgba(30,45,25,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fbf6e9';
  roundRect(ctx, 390, 160, 500, 400, 18);
  ctx.fill();
  ctx.strokeStyle = '#2c4a22';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 390, 160, 500, 400, 18);
  ctx.stroke();
  text(ctx, 'Season Complete!', 640, 220, { size: 36, weight: '800', color: '#2c4a22', align: 'center' });
  text(ctx, `Grade ${state.grade}`, 640, 310, { size: 72, weight: '800', color: '#e8862e', align: 'center' });
  text(ctx, `Harvests: ${CROP_ORDER.reduce((s, id) => s + state.harvested[id], 0)}  ·  Earnings: $${state.earnings}`, 640, 380, { size: 17, color: '#2c2417', align: 'center' });
  const best = CROP_ORDER.map((id) => `${CROPS[id].name} ×${state.harvested[id]}`).join('   ');
  text(ctx, best, 640, 412, { size: 14, color: '#5a6b4a', align: 'center' });
  text(ctx, 'Press R to play again', 640, 500, { size: 18, weight: '700', color: '#2c4a22', align: 'center' });
}

/** Paint one frame: `screen` is title / play / over, `hoverPlot` the plot under the mouse. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, screen, hoverPlot = -1, now = 0) {
    const season = seasonForDay(state.day);
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, season.sky[0]);
    sky.addColorStop(1, season.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // The lawn the beds sit on.
    ctx.fillStyle = '#7fb85c';
    roundRect(ctx, 20, 100, 600, 384, 16);
    ctx.fill();
    drawTopBar(ctx, state);
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const plot = state.plots[row * GRID.cols + col];
        drawPlot(ctx, plot, col, row, hoverPlot === row * GRID.cols + col);
      }
    }
    drawPond(ctx);
    drawPanel(ctx, state);
    drawToast(ctx, state);
    drawGardener(ctx, state.gardener, state.tool, now);
    if (screen === SCREEN_TITLE) drawTitleCard(ctx, state);
    else if (screen === SCREEN_OVER) drawOverCard(ctx, state);
  }
  return { draw };
}
