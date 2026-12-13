// Canvas rendering for Thornbanner: painted terrain, token heroes with
// cloaks and weapons, turn-order chips, unit cards and the battle log.
import { COLS, ROWS, TERRAIN, HEROES, BATTLES, tileAt, unitById, currentUnit } from './engine.js';

export const W = 1280;
export const H = 800;
export const TILE = 68;
export const BX = 28;
export const BY = 124;
export const tileCenter = (x, y) => ({ px: BX + x * TILE + TILE / 2, py: BY + y * TILE + TILE / 2 });

const INK = '#f4ead2';
const DIM = '#b8a888';
const PANEL = 'rgba(24,20,32,0.88)';
const GOLD = '#e8b13c';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.fillStyle = color || INK;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = '400 ' + size + 'px Georgia, serif';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color, 'left', 400);
      line = word; cy += lineHeight;
    } else line = test;
  }
  if (line) text(ctx, line, x, cy, size, color, 'left', 400);
  return cy + lineHeight;
}

// Deterministic per-tile jitter so terrain detail never flickers.
function jitter(x, y, n) {
  let s = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
}

function drawTile(ctx, battle, x, y, t) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const code = battle.map[y][x];
  const checker = (x + y) % 2 === 0;
  const base = {
    '.': checker ? '#5d7a43' : '#55703e',
    f: checker ? '#3f6038' : '#3a5834',
    h: checker ? '#8a7a4e' : '#817148',
    F: checker ? '#7d7468' : '#746c60',
    '~': '#2e5f7a',
    '^': checker ? '#6b6259' : '#625a52',
    '=': '#8a6b48',
  }[code];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // soft vignette per tile
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, 'rgba(255,244,200,0.07)');
  grad.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  if (code === '.' || code === 'f') {
    ctx.strokeStyle = 'rgba(30,50,24,0.5)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + jitter(x, y, i) * (TILE - 16);
      const gy = py + 10 + jitter(x, y, i + 9) * (TILE - 18);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 7); ctx.stroke();
    }
  }
  if (code === 'f') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + jitter(x, y, i + 20) * (TILE - 32);
      const ty = py + 20 + jitter(x, y, i + 30) * (TILE - 30);
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(tx - 2, ty + 6, 4, 9);
      ctx.fillStyle = i % 2 ? '#2c4f2c' : '#35603a';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18); ctx.lineTo(tx - 13, ty + 9); ctx.lineTo(tx + 13, ty + 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(190,230,160,0.35)';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18); ctx.lineTo(tx - 6, ty - 2); ctx.lineTo(tx + 2, ty - 2);
      ctx.closePath(); ctx.fill();
    }
  } else if (code === 'h') {
    ctx.fillStyle = '#9c8a5c';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 12);
    ctx.quadraticCurveTo(px + TILE / 2, py + 8, px + TILE - 8, py + TILE - 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,58,32,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#c9b47e';
    ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + 24, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (code === 'F') {
    ctx.strokeStyle = 'rgba(40,36,30,0.6)'; ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px + 4, py + i * TILE / 3); ctx.lineTo(px + TILE - 4, py + i * TILE / 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + i * TILE / 3, py + 4); ctx.lineTo(px + i * TILE / 3, py + TILE - 4); ctx.stroke();
    }
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(px + TILE - 16, py + 6); ctx.lineTo(px + TILE - 4, py + 10); ctx.lineTo(px + TILE - 16, py + 15);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a3226'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + TILE - 16, py + 5); ctx.lineTo(px + TILE - 16, py + 22); ctx.stroke();
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(180,225,245,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 20 + Math.sin(t / 500 + x + i) * 2;
      ctx.beginPath();
      for (let sx = 0; sx <= TILE - 12; sx += 6) {
        const yy = wy + Math.sin((sx + t / 90) / 9) * 2.4;
        if (sx === 0) ctx.moveTo(px + 6 + sx, yy); else ctx.lineTo(px + 6 + sx, yy);
      }
      ctx.stroke();
    }
  } else if (code === '^') {
    ctx.fillStyle = '#847a6e';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 10); ctx.lineTo(px + 26, py + 14); ctx.lineTo(px + 40, py + TILE - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#978b7c';
    ctx.beginPath();
    ctx.moveTo(px + 30, py + TILE - 10); ctx.lineTo(px + 47, py + 24); ctx.lineTo(px + TILE - 6, py + TILE - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.moveTo(px + 21, py + 24); ctx.lineTo(px + 26, py + 14); ctx.lineTo(px + 31, py + 24); ctx.closePath(); ctx.fill();
  } else if (code === '=') {
    ctx.fillStyle = '#a07c52';
    ctx.fillRect(px, py + 10, TILE, TILE - 20);
    ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * TILE / 4, py + 10); ctx.lineTo(px + i * TILE / 4, py + TILE - 10); ctx.stroke();
    }
    ctx.fillStyle = '#6e5232';
    ctx.fillRect(px, py + 6, TILE, 5); ctx.fillRect(px, py + TILE - 11, TILE, 5);
  }
  ctx.strokeStyle = 'rgba(18,24,16,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawUnit(ctx, unit, view, t) {
  const anim = view.anims.get(unit.id);
  let { px, py } = tileCenter(unit.x, unit.y);
  let lungeX = 0, lungeY = 0;
  if (anim) {
    if (anim.kind === 'move') {
      const k = Math.min(1, anim.k);
      const from = tileCenter(anim.fromX, anim.fromY);
      px = from.px + (px - from.px) * k;
      py = from.py + (py - from.py) * k - Math.sin(k * Math.PI) * 8;
    } else if (anim.kind === 'lunge') {
      const k = Math.sin(Math.min(1, anim.k) * Math.PI);
      lungeX = anim.dx * 18 * k; lungeY = anim.dy * 18 * k;
    }
  }
  const bob = Math.sin(t / 420 + unit.id * 1.7) * 1.6;
  const cx = px + lungeX, cy = py + lungeY + bob;
  const isCurrent = view.currentId === unit.id && view.screen === 'battle';
  const hero = unit.side === 'hero';

  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(px, py + 24, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hero ? 'rgba(126,200,255,0.9)' : 'rgba(255,96,80,0.9)';
  ctx.lineWidth = isCurrent ? 3.5 : 2;
  ctx.beginPath(); ctx.ellipse(px, py + 23, 24, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (isCurrent) {
    const pulse = 27 + Math.sin(t / 180) * 3;
    ctx.strokeStyle = 'rgba(232,177,60,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py + 23, pulse, pulse * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    const ay = cy - 46 + Math.sin(t / 200) * 3;
    ctx.beginPath(); ctx.moveTo(cx - 7, ay); ctx.lineTo(cx + 7, ay); ctx.lineTo(cx, ay + 10); ctx.closePath(); ctx.fill();
  }

  // cloak body
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22);
  ctx.quadraticCurveTo(cx + 17, cy - 8, cx + 15, cy + 22);
  ctx.quadraticCurveTo(cx, cy + 27, cx - 15, cy + 22);
  ctx.quadraticCurveTo(cx - 17, cy - 8, cx, cy - 22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,8,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  // cloak shading + belt
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22);
  ctx.quadraticCurveTo(cx + 17, cy - 8, cx + 15, cy + 22);
  ctx.quadraticCurveTo(cx + 6, cy + 25, cx, cy + 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(cx - 11, cy + 8, 22, 4);
  // head + hood/helm
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(cx, cy - 24, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,8,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.arc(cx, cy - 27, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  if (unit.glyph === 'K' || unit.glyph === 'B' || unit.glyph === 'W') {
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(cx, cy - 26, 11, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 11, cy - 27, 22, 3);
    if (unit.glyph === 'W') { // horned helm for the warchief
      ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx - 10, cy - 30); ctx.quadraticCurveTo(cx - 20, cy - 38, cx - 17, cy - 46); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 10, cy - 30); ctx.quadraticCurveTo(cx + 20, cy - 38, cx + 17, cy - 46); ctx.stroke();
    }
  }
  // eyes
  ctx.fillStyle = '#241a10';
  ctx.beginPath(); ctx.arc(cx - 3.4, cy - 23, 1.5, 0, Math.PI * 2); ctx.arc(cx + 3.4, cy - 23, 1.5, 0, Math.PI * 2); ctx.fill();
  // weapon by class
  ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const wx = cx + 15, wy = cy + 2;
  if (unit.glyph === 'A' || unit.glyph === 'b') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx, wy - 6, 15, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1.2;
    const ax = wx + Math.cos(-1.15) * 15, ay2 = wy - 6 + Math.sin(-1.15) * 15;
    const bx2 = wx + Math.cos(1.15) * 15, by2 = wy - 6 + Math.sin(1.15) * 15;
    ctx.beginPath(); ctx.moveTo(ax, ay2); ctx.lineTo(bx2, by2); ctx.stroke();
  } else if (unit.glyph === 'M' || unit.glyph === 'w' || unit.glyph === 'C' || unit.glyph === 's') {
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(wx, wy + 16); ctx.lineTo(wx + 3, wy - 24); ctx.stroke();
    ctx.fillStyle = unit.glyph === 'C' || unit.glyph === 's' ? '#9fe8a8' : '#ffb04a';
    const glow = 4.6 + Math.sin(t / 160 + unit.id) * 1.1;
    ctx.beginPath(); ctx.arc(wx + 3, wy - 27, glow, 0, Math.PI * 2); ctx.fill();
  } else if (unit.glyph === 'R' || unit.glyph === 'r') {
    ctx.beginPath(); ctx.moveTo(wx, wy + 6); ctx.lineTo(wx + 10, wy - 8); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(wx, wy + 10); ctx.lineTo(wx + 7, wy - 16); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx - 4, wy + 6); ctx.lineTo(wx + 5, wy + 9); ctx.stroke();
    // shield
    ctx.fillStyle = hero ? '#4a6a9c' : '#7a3a34';
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 8); ctx.lineTo(cx - 8, cy - 8); ctx.lineTo(cx - 9, cy + 10);
    ctx.quadraticCurveTo(cx - 14, cy + 16, cx - 19, cy + 10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,14,8,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.lineCap = 'butt';

  // HP bar + name
  const bw = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,14,0.78)';
  rr(ctx, px - bw / 2 - 1, py + 30, bw + 2, 9, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8b13c' : '#e04a3c';
  if (frac > 0) { rr(ctx, px - bw / 2, py + 31.5, bw * frac, 6, 2.5); ctx.fill(); }
  text(ctx, String(unit.hp), px, py + 35.5, 10.5, '#fff', 'center', 800);
}

function drawHeader(ctx, view) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#241d33');
  grad.addColorStop(0.55, '#1a1626');
  grad.addColorStop(1, '#120e1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // faint stars / embers
  for (let i = 0; i < 70; i++) {
    const sx = jitter(i, 3, 1) * W, sy = jitter(i, 7, 2) * H;
    ctx.fillStyle = 'rgba(255,220,160,' + (0.05 + jitter(i, 1, 4) * 0.12) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, '⚔ THORNBANNER', 28, 32, 30, GOLD, 'left', 800);
  if (view.battle) {
    text(ctx, view.battle.title, 330, 32, 21, INK, 'left', 700);
    text(ctx, 'Round ' + view.battle.round, 700, 32, 18, DIM, 'left', 600);
    text(ctx, 'Score ' + view.totalScore, 830, 32, 18, INK, 'left', 700);
    text(ctx, 'Best ' + view.best, 990, 32, 16, DIM, 'left', 600);
  }
  text(ctx, view.muted ? 'M: sound off' : 'M: sound on', W - 28, 32, 15, DIM, 'right', 600);
  // campaign progress dots
  for (let i = 0; i < BATTLES.length; i++) {
    const cx = 28 + i * 30, cy = 84;
    ctx.beginPath(); ctx.arc(cx + 9, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < view.battleIndex ? GOLD : i === view.battleIndex ? '#f4ead2' : 'rgba(255,255,255,0.16)';
    ctx.fill();
    text(ctx, String(i + 1), cx + 9, cy + 0.5, 12, i <= view.battleIndex ? '#241d33' : DIM, 'center', 800);
  }
  text(ctx, 'Campaign', 28 + BATTLES.length * 30 + 8, 84, 15, DIM, 'left', 600);
}

function drawTurnStrip(ctx, view, t) {
  if (!view.battle) return;
  const battle = view.battle;
  const order = [];
  const seen = new Set();
  for (const id of battle.queue) {
    const u = unitById(battle, id);
    if (u && u.alive && !seen.has(id)) { order.push(u); seen.add(id); }
  }
  // units that already acted this round trail behind, dimmed
  const acted = battle.units.filter((u) => u.alive && !seen.has(u.id))
    .sort((a, b) => b.speed - a.speed);
  const all = order.concat(acted);
  text(ctx, 'TURN ORDER', 300, 70, 12, DIM, 'left', 800);
  let x = 300;
  const y = 92;
  all.slice(0, 13).forEach((u, i) => {
    const w = 62;
    const isCurrent = i === 0 && order.length > 0;
    const dimmed = i >= order.length;
    ctx.globalAlpha = dimmed ? 0.42 : 1;
    ctx.fillStyle = isCurrent ? 'rgba(232,177,60,0.28)' : PANEL;
    rr(ctx, x, y - 17, w, 34, 8); ctx.fill();
    ctx.strokeStyle = isCurrent ? GOLD : u.side === 'hero' ? 'rgba(126,200,255,0.7)' : 'rgba(255,96,80,0.7)';
    ctx.lineWidth = isCurrent ? 2.4 : 1.4;
    rr(ctx, x, y - 17, w, 34, 8); ctx.stroke();
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(x + 14, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, u.glyph, x + 14, y + 0.5, 12, '#1a1426', 'center', 800);
    text(ctx, u.hp + ' HP', x + 27, y, 12.5, INK, 'left', 700);
    ctx.globalAlpha = 1;
    x += w + 7;
  });
}

function drawSidePanel(ctx, view, t) {
  const x = 868, y = BY, w = 384, h = ROWS * TILE;
  ctx.fillStyle = PANEL;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,177,60,0.4)'; ctx.lineWidth = 1.6;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
  let cy = y + 26;
  const battle = view.battle;
  const focus = view.focusUnit;
  if (focus) {
    ctx.fillStyle = focus.color;
    ctx.beginPath(); ctx.arc(x + 34, cy + 12, 19, 0, Math.PI * 2); ctx.fill();
    text(ctx, focus.glyph, x + 34, cy + 13, 20, '#1a1426', 'center', 800);
    text(ctx, focus.name, x + 64, cy + 4, 22, INK, 'left', 800);
    text(ctx, focus.cls + (focus.side === 'hero' ? '  ·  Lv ' + view.level : '  ·  enemy'), x + 64, cy + 28, 15, DIM, 'left', 600);
    cy += 58;
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rr(ctx, x + 20, cy, w - 40, 14, 6); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8b13c' : '#e04a3c';
    if (frac > 0) { rr(ctx, x + 20, cy, (w - 40) * frac, 14, 6); ctx.fill(); }
    text(ctx, 'HP ' + focus.hp + ' / ' + focus.maxHp, x + w / 2, cy + 7.5, 13, '#fff', 'center', 800);
    cy += 32;
    const stats = [
      ['Attack', focus.atk], ['Defence', focus.def], ['Move', focus.move],
      ['Range', focus.range[0] + '–' + focus.range[1] + (focus.range[1] >= 3 ? ' (+hill)' : '')],
      ['Speed', focus.speed],
    ];
    if (focus.heal) stats.push(['Mend', focus.heal + ' HP']);
    if (focus.splash) stats.push(['Splash', 'half dmg']);
    if (focus.crit) stats.push(['Critical', Math.round(focus.crit * 100) + '%']);
    stats.forEach(([label, value], i) => {
      const sx = x + 20 + (i % 3) * 118, sy = cy + Math.floor(i / 3) * 40;
      text(ctx, label.toUpperCase(), sx, sy, 11, DIM, 'left', 800);
      text(ctx, String(value), sx, sy + 17, 18, INK, 'left', 700);
    });
    cy += Math.ceil(stats.length / 3) * 40 + 8;
    if (focus.blurb) cy = wrap(ctx, focus.blurb, x + 20, cy, w - 40, 15, DIM, 20) + 4;
  }
  if (battle) {
    const terrain = tileAt(battle, view.cursor.x, view.cursor.y);
    text(ctx, 'Tile: ' + terrain.name
      + (terrain.cover ? '  ·  +' + terrain.cover + ' cover' : '')
      + (terrain.heal ? '  ·  +' + terrain.heal + ' HP/turn' : '')
      + (Number.isFinite(terrain.cost) ? '  ·  move cost ' + terrain.cost : '  ·  impassable'),
      x + 20, cy, 15, '#cfe3b8', 'left', 600);
    cy += 26;
  }
  if (view.forecastText) {
    const boxH = 24 + view.forecastText.length * 20;
    ctx.fillStyle = 'rgba(232,177,60,0.16)';
    rr(ctx, x + 14, cy - 14, w - 28, boxH, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(232,177,60,0.65)'; ctx.lineWidth = 1.4;
    rr(ctx, x + 14, cy - 14, w - 28, boxH, 10); ctx.stroke();
    view.forecastText.forEach((line, i) => {
      text(ctx, line, x + 26, cy + 2 + i * 20, 16.5, i === 0 ? GOLD : INK, 'left', i === 0 ? 800 : 600);
    });
    cy += boxH + 8;
  }
  if (view.prompt) {
    cy = wrap(ctx, view.prompt, x + 20, cy + 4, w - 40, 16.5, '#ffe9b0', 21) + 2;
  }
  // battle log, newest last
  const logTop = y + h - 196;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 16, logTop - 14); ctx.lineTo(x + w - 16, logTop - 14); ctx.stroke();
  text(ctx, 'BATTLE LOG', x + 20, logTop, 12, DIM, 'left', 800);
  if (battle) {
    const lines = battle.log.slice(-7);
    lines.forEach((line, i) => {
      const alpha = 0.45 + 0.55 * ((i + 1) / lines.length);
      ctx.globalAlpha = alpha;
      text(ctx, line.length > 52 ? line.slice(0, 51) + '…' : line, x + 20, logTop + 24 + i * 21, 14.5, INK, 'left', 400);
      ctx.globalAlpha = 1;
    });
  }
}

function drawBoard(ctx, view, t) {
  const battle = view.battle;
  // board frame
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, battle, x, y, t);

  const current = currentUnit(battle);
  // reachable tiles for the acting hero
  if (view.reach && view.phase === 'move') {
    for (const tile of view.reach.values()) {
      if (tile.x === current.x && tile.y === current.y) continue;
      const px = BX + tile.x * TILE, py = BY + tile.y * TILE;
      ctx.fillStyle = 'rgba(90,170,255,0.34)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,215,255,0.75)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  // path preview dots
  if (view.path && view.path.length > 1) {
    ctx.fillStyle = '#ffe9b0';
    for (const step of view.path.slice(1)) {
      const c = tileCenter(step.x, step.y);
      ctx.beginPath(); ctx.arc(c.px, c.py, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // cursor
  if (view.screen === 'battle') {
    const px = BX + view.cursor.x * TILE, py = BY + view.cursor.y * TILE;
    ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = 2.6;
    const c = 13;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
  }
  // units sorted by row for overlap
  const units = battle.units.filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of units) drawUnit(ctx, unit, view, t);
  // target rings
  if (view.targets && (view.phase === 'act' || view.phase === 'move')) {
    for (const target of view.targets) {
      const c = tileCenter(target.x, target.y);
      const pulse = 30 + Math.sin(t / 170) * 3.5;
      ctx.strokeStyle = target.side === 'foe' ? 'rgba(255,70,55,0.98)' : 'rgba(110,240,140,0.98)';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(c.px, c.py, pulse, 0, Math.PI * 2); ctx.stroke();
      text(ctx, target.side === 'foe' ? '⚔' : '✚', c.px + pulse * 0.72, c.py - pulse * 0.72, 17,
        target.side === 'foe' ? '#ff8a7a' : '#9fe8a8', 'center', 800);
    }
  }
  // particles
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // floating damage numbers
  for (const f of view.floaters) {
    const k = f.age / f.life;
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    text(ctx, f.text, f.x, f.y - k * 52, f.big ? 34 : 25, f.color, 'center', 800);
    ctx.globalAlpha = 1;
  }
  if (view.shake > 0) { /* shake applied by caller transform */ }
}

function drawStart(ctx, view, t) {
  text(ctx, 'THORNBANNER', W / 2, 118, 76, GOLD, 'center', 800);
  text(ctx, 'A turn-based tactics campaign in five battles', W / 2, 172, 24, INK, 'center', 600);
  wrap(ctx, 'Raiders are burning the border farms. Your five-strong banner — knight, archer, mage, cleric and rogue — '
    + 'is all that stands in their way. Units act one at a time in initiative order: move, then strike or mend. '
    + 'Forest and forts give cover, hills stretch a bow\'s range, and every hero levels up between battles.',
    240, 216, 800, 18.5, DIM, 26);
  // squad cards
  HEROES.forEach((hero, i) => {
    const x = 90 + i * 224, y = 330, w = 204, h = 228;
    ctx.fillStyle = PANEL;
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = hero.color; ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 14); ctx.stroke();
    ctx.fillStyle = hero.color;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 52, 30, 0, Math.PI * 2); ctx.fill();
    text(ctx, hero.glyph, x + w / 2, y + 54, 32, '#1a1426', 'center', 800);
    text(ctx, hero.name, x + w / 2, y + 106, 20, INK, 'center', 800);
    text(ctx, hero.cls.toUpperCase(), x + w / 2, y + 130, 13, DIM, 'center', 800);
    text(ctx, 'HP ' + hero.hp + '   ATK ' + hero.atk + '   DEF ' + hero.def, x + w / 2, y + 158, 15, INK, 'center', 700);
    text(ctx, 'Move ' + hero.move + '   Range ' + hero.range[0] + '–' + hero.range[1], x + w / 2, y + 182, 15, INK, 'center', 700);
    wrap(ctx, hero.blurb, x + 16, y + 208, w - 32, 13.5, DIM, 17);
  });
  // battle list
  BATTLES.forEach((b, i) => {
    text(ctx, b.title, 150 + i * 205, 612, 15.5, i === 0 ? GOLD : DIM, 'left', 700);
  });
  const pulse = 0.75 + Math.sin(t / 300) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to begin the campaign', W / 2, 678, 26, '#ffe9b0', 'center', 800);
  ctx.globalAlpha = 1;
  text(ctx, 'Mouse or arrows/WASD + Enter · Space waits · U undoes a move · M mutes', W / 2, 722, 16, DIM, 'center', 600);
  if (view.best > 0) text(ctx, 'Best campaign score: ' + view.best, W / 2, 754, 16, DIM, 'center', 600);
}

function drawEndPanel(ctx, view, t) {
  ctx.fillStyle = 'rgba(10,8,18,0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 640, h = 478, x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = 'rgba(28,22,42,0.97)';
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  rr(ctx, x, y, w, h, 18); ctx.stroke();
  const won = view.screen === 'victory' || view.screen === 'campaign';
  text(ctx, view.endTitle, W / 2, y + 58, 42, won ? GOLD : '#ff8a7a', 'center', 800);
  wrap(ctx, view.endStory, x + 56, y + 108, w - 112, 18, DIM, 25);
  let cy = y + 196;
  for (const [label, value] of view.endRows) {
    text(ctx, label, x + 90, cy, 18, DIM, 'left', 600);
    text(ctx, String(value), x + w - 90, cy, 18, INK, 'right', 800);
    cy += 32;
  }
  const pulse = 0.75 + Math.sin(t / 300) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, view.endPrompt, W / 2, y + h - 42, 21, '#ffe9b0', 'center', 800);
  ctx.globalAlpha = 1;
}

export function draw(ctx, view, t) {
  ctx.save();
  if (view.shake > 0) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }
  drawHeader(ctx, view);
  if (view.screen === 'start') {
    drawStart(ctx, view, t);
  } else if (view.battle) {
    drawTurnStrip(ctx, view, t);
    drawBoard(ctx, view, t);
    drawSidePanel(ctx, view, t);
    text(ctx, 'Click a blue tile to move · click a ringed foe to strike · Space: Wait · U: undo move · Arrows/WASD + Enter work too',
      28, H - 26, 15.5, DIM, 'left', 600);
    if (view.screen === 'intro') {
      ctx.fillStyle = 'rgba(10,8,18,0.55)';
      ctx.fillRect(0, 0, W, H);
      const w = 700, h = 250, x = (W - w) / 2, y = (H - h) / 2 - 40;
      ctx.fillStyle = 'rgba(28,22,42,0.97)';
      rr(ctx, x, y, w, h, 18); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
      rr(ctx, x, y, w, h, 18); ctx.stroke();
      text(ctx, view.battle.title, W / 2, y + 54, 38, GOLD, 'center', 800);
      wrap(ctx, view.battle.story, x + 60, y + 108, w - 120, 19, INK, 27);
      text(ctx, 'Defeat every foe. Click or press Enter to fight.', W / 2, y + h - 40, 19, '#ffe9b0', 'center', 800);
    }
    if (view.screen === 'victory' || view.screen === 'defeat' || view.screen === 'campaign') {
      drawEndPanel(ctx, view, t);
    }
  }
  ctx.restore();
}
