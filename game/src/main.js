// Thornbanner shell: input, turn pacing, effects and campaign flow.
// All rules live in engine.js; all drawing lives in render.js.
import {
  BATTLES, startBattle, currentUnit, unitById, unitAt, reachable, pathTo,
  targetsFrom, forecast, actOn, endActivation, aiActivation, battleScore, rangeOf,
} from './engine.js';
import { draw, W, H, TILE, BX, BY, tileCenter } from './render.js';
import { initAudio, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');

const view = {
  screen: 'start', battle: null, battleIndex: 0, level: 1,
  campaignScore: 0, totalScore: 0, best: Number(localStorage.getItem('thornbanner-best') || 0),
  cursor: { x: 0, y: 0 }, phase: 'move', reach: null, path: null, targets: [],
  focusUnit: null, forecastText: null, prompt: '', currentId: null,
  floaters: [], particles: [], anims: new Map(), shake: 0, muted: false,
  endTitle: '', endStory: '', endRows: [], endPrompt: '',
};
let movedFrom = null; // {x, y} before the acting hero moved, for undo
let busyUntil = 0;
let aiTimer = null;

function refreshScore() {
  view.totalScore = view.campaignScore
    + (view.battle && (view.screen === 'battle' || view.screen === 'intro') ? battleScore(view.battle) : 0);
}

function burst(x, y, color, n) {
  const c = tileCenter(x, y);
  for (let i = 0; i < (n || 16); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.6 + Math.random() * 2.4;
    view.particles.push({
      x: c.px, y: c.py - 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2,
      r: 2 + Math.random() * 3.4, color, age: 0, life: 520 + Math.random() * 420,
    });
  }
}

function playEvents(events, attacker) {
  for (const ev of events) {
    const c = tileCenter(ev.x, ev.y);
    if (ev.type === 'hit') {
      view.floaters.push({
        text: '-' + ev.dmg + (ev.crit ? ' CRIT!' : ''), x: c.px, y: c.py - 44,
        color: ev.crit ? '#ffd24a' : '#ff9a8a', big: ev.crit, age: 0, life: 1250,
      });
      burst(ev.x, ev.y, ev.crit ? '#ffd24a' : '#e0643c', ev.crit ? 30 : 16);
      if (ev.crit) { view.shake = 9; sfx.crit(); }
      else if (attacker && attacker.range[1] >= 3) sfx.bow();
      else if (attacker && attacker.splash) sfx.fire();
      else sfx.sword();
    } else if (ev.type === 'heal') {
      view.floaters.push({ text: '+' + ev.dmg + ' HP', x: c.px, y: c.py - 44, color: '#9fe8a8', big: false, age: 0, life: 1250 });
      burst(ev.x, ev.y, '#9fe8a8', 14);
      sfx.heal();
    } else if (ev.type === 'death') {
      burst(ev.x, ev.y, '#c8b8e8', 34);
      sfx.death();
    }
  }
}

function beginBattle(index) {
  view.battleIndex = index;
  view.level = index + 1;
  view.battle = startBattle(index, view.level, seed);
  view.screen = 'intro';
  view.floaters = []; view.particles = []; view.anims.clear();
  movedFrom = null;
  const first = currentUnit(view.battle);
  if (first) view.cursor = { x: first.x, y: first.y };
  refreshScore();
}

function heroTurnSetup() {
  const unit = currentUnit(view.battle);
  view.currentId = unit ? unit.id : null;
  view.focusUnit = unit;
  view.forecastText = null;
  movedFrom = null;
  if (!unit) return;
  view.cursor = { x: unit.x, y: unit.y };
  if (unit.side === 'hero') {
    view.phase = 'move';
    view.reach = reachable(view.battle, unit);
    view.targets = targetsFrom(view.battle, unit, unit.x, unit.y);
    view.prompt = unit.name + ' to act. Blue tiles are in reach (move ' + unit.move
      + '); ringed foes can be struck now, or move first for a better angle.';
    sfx.turn();
  } else {
    view.phase = 'ai';
    view.reach = null; view.targets = []; view.path = null;
    view.prompt = unit.name + ' is moving…';
    scheduleAi();
  }
  refreshScore();
}

function scheduleAi() {
  clearTimeout(aiTimer);
  aiTimer = setTimeout(() => {
    if (view.screen !== 'battle' || !view.battle || view.battle.over) return;
    const unit = currentUnit(view.battle);
    if (!unit || unit.side !== 'foe') return;
    const fromX = unit.x, fromY = unit.y;
    const events = aiActivation(view.battle);
    if (unit.x !== fromX || unit.y !== fromY) {
      view.anims.set(unit.id, { kind: 'move', fromX, fromY, k: 0, started: performance.now(), dur: 380 });
      sfx.move();
    }
    const hit = events.find((e) => e.type === 'hit' || e.type === 'heal');
    if (hit) {
      view.anims.set(unit.id, { kind: 'lunge', dx: Math.sign(hit.x - unit.x), dy: Math.sign(hit.y - unit.y), k: 0, started: performance.now(), dur: 420 });
    }
    playEvents(events, unit);
    afterActivation();
  }, shot ? 60 : 780);
}

function afterActivation() {
  refreshScore();
  if (view.battle.over) {
    setTimeout(showBattleEnd, shot ? 60 : 950);
    view.phase = 'done';
    view.reach = null; view.targets = [];
    return;
  }
  setTimeout(heroTurnSetup, shot ? 30 : 420);
}

function showBattleEnd() {
  const battle = view.battle;
  const score = battleScore(battle);
  const survivors = battle.units.filter((u) => u.alive && u.side === 'hero').length;
  if (battle.won) {
    view.campaignScore += score;
    const last = view.battleIndex >= BATTLES.length - 1;
    view.screen = last ? 'campaign' : 'victory';
    view.endTitle = last ? '🏆 THE BANNER STANDS' : '⚔ VICTORY';
    view.endStory = last
      ? 'Korvath falls and the border farms can be rebuilt. The thornbanner flies over a quiet road home.'
      : 'The field is yours. The banner rests, mends its wounds, and grows stronger for the next battle.';
    view.endRows = [
      ['Foes defeated', battle.kills],
      ['Damage dealt', battle.damage],
      ['Healing done', battle.healing],
      ['Heroes standing', survivors + ' / 5'],
      ['Rounds fought', battle.round],
      ['Battle score', score],
      ['Campaign score', view.campaignScore],
    ];
    view.endPrompt = last ? 'Click or press Enter to play again' : 'Click or press Enter for the next battle';
    if (last && view.campaignScore > view.best) {
      view.best = view.campaignScore;
      localStorage.setItem('thornbanner-best', String(view.best));
    }
    sfx.win();
  } else {
    view.screen = 'defeat';
    view.endTitle = '☠ THE BANNER FALLS';
    view.endStory = 'Every hero is down — but a banner can be raised again. Retry this battle with a fresh plan: '
      + 'hold the cover, focus one foe at a time, and keep Ansel behind the line.';
    view.endRows = [
      ['Foes defeated', battle.kills],
      ['Damage dealt', battle.damage],
      ['Rounds survived', battle.round],
      ['Campaign score so far', view.campaignScore],
    ];
    view.endPrompt = 'Click or press Enter to retry this battle';
    sfx.lose();
  }
  refreshScore();
}

function finishHeroActivation(events, attacker) {
  playEvents(events, attacker);
  const rest = endActivation(view.battle);
  playEvents(rest, attacker);
  view.reach = null; view.targets = []; view.path = null; view.forecastText = null;
  movedFrom = null;
  afterActivation();
}

function heroAct(target) {
  const unit = currentUnit(view.battle);
  if (!unit || unit.side !== 'hero') return;
  view.anims.set(unit.id, {
    kind: 'lunge', dx: Math.sign(target.x - unit.x), dy: Math.sign(target.y - unit.y),
    k: 0, started: performance.now(), dur: 420,
  });
  const events = actOn(view.battle, unit, target);
  finishHeroActivation(events, unit);
}

function heroWait() {
  const unit = currentUnit(view.battle);
  if (!unit || unit.side !== 'hero' || view.phase === 'ai') return;
  view.battle.log.push(unit.name + ' waits.');
  finishHeroActivation([], unit);
}

function heroMoveTo(x, y) {
  const unit = currentUnit(view.battle);
  if (!unit || unit.side !== 'hero' || view.phase !== 'move') return false;
  if (!view.reach || !view.reach.has(x + ',' + y)) return false;
  if (x === unit.x && y === unit.y) return false;
  movedFrom = { x: unit.x, y: unit.y };
  view.anims.set(unit.id, { kind: 'move', fromX: unit.x, fromY: unit.y, k: 0, started: performance.now(), dur: 380 });
  unit.x = x; unit.y = y;
  sfx.move();
  view.phase = 'act';
  view.reach = null; view.path = null;
  view.targets = targetsFrom(view.battle, unit, unit.x, unit.y);
  view.cursor = { x, y };
  view.prompt = view.targets.length
    ? unit.name + ' moved. Click a ringed target to strike or mend — or press Space to Wait, U to undo the move.'
    : unit.name + ' moved, but nothing is in range. Press Space to Wait, or U to undo the move.';
  updateForecast();
  return true;
}

function undoMove() {
  const unit = currentUnit(view.battle);
  if (!unit || !movedFrom || view.phase !== 'act') return;
  unit.x = movedFrom.x; unit.y = movedFrom.y;
  movedFrom = null;
  view.phase = 'move';
  view.reach = reachable(view.battle, unit);
  view.targets = targetsFrom(view.battle, unit, unit.x, unit.y);
  view.cursor = { x: unit.x, y: unit.y };
  view.prompt = unit.name + ' steps back. Choose another tile, strike a ringed foe, or Wait.';
  sfx.select();
}

function updateForecast() {
  view.forecastText = null;
  if (view.screen !== 'battle' || !view.battle) return;
  const unit = currentUnit(view.battle);
  const hovered = unitAt(view.battle, view.cursor.x, view.cursor.y);
  if (hovered) view.focusUnit = hovered;
  else if (unit) view.focusUnit = unit;
  if (!unit || unit.side !== 'hero' || !hovered || hovered.id === unit.id) return;
  const isTarget = view.targets.some((t) => t.id === hovered.id);
  if (!isTarget) return;
  if (hovered.side === 'hero') {
    view.forecastText = ['✚ Mend ' + hovered.name, 'Restores ' + Math.min(unit.heal, hovered.maxHp - hovered.hp) + ' HP'];
    return;
  }
  const expected = forecast(view.battle, unit, hovered);
  const kills = expected >= hovered.hp;
  const [lo, hi] = rangeOf(view.battle, hovered);
  const d = Math.abs(hovered.x - unit.x) + Math.abs(hovered.y - unit.y);
  const counter = !kills && d >= lo && d <= hi ? forecast(view.battle, hovered, unit) : 0;
  view.forecastText = [
    '⚔ ' + unit.name + ' → ' + hovered.name,
    'Expected damage ~' + expected + (kills ? ' — killing blow!' : '  ·  foe HP ' + hovered.hp),
    counter ? 'Counterattack ~' + counter + ' back' : 'No counterattack',
  ];
}

function confirmTile(x, y) {
  if (view.screen !== 'battle' || performance.now() < busyUntil) return;
  const unit = currentUnit(view.battle);
  if (!unit || unit.side !== 'hero') return;
  view.cursor = { x, y };
  const clicked = unitAt(view.battle, x, y);
  if (clicked && view.targets.some((t) => t.id === clicked.id)) { heroAct(clicked); return; }
  if (view.phase === 'move' && heroMoveTo(x, y)) return;
  if (clicked && clicked.id === unit.id && view.phase === 'act') { heroWait(); return; }
  updateForecast();
}

function advance() {
  initAudio();
  if (view.screen === 'start') { view.campaignScore = 0; beginBattle(0); }
  else if (view.screen === 'intro') { view.screen = 'battle'; heroTurnSetup(); }
  else if (view.screen === 'victory') beginBattle(view.battleIndex + 1);
  else if (view.screen === 'defeat') beginBattle(view.battleIndex);
  else if (view.screen === 'campaign') { view.campaignScore = 0; view.screen = 'start'; view.battle = null; }
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (W / rect.width);
  const py = (event.clientY - rect.top) * (H / rect.height);
  const x = Math.floor((px - BX) / TILE);
  const y = Math.floor((py - BY) / TILE);
  return { x, y, px, py };
}

canvas.addEventListener('mousemove', (event) => {
  if (view.screen !== 'battle') return;
  const { x, y } = tileFromEvent(event);
  if (x < 0 || y < 0 || x >= 12 || y >= 9) return;
  if (x !== view.cursor.x || y !== view.cursor.y) {
    view.cursor = { x, y };
    view.path = (view.phase === 'move' && view.reach) ? pathTo(view.reach, x, y) : null;
    updateForecast();
  }
});
canvas.addEventListener('click', (event) => {
  initAudio();
  if (view.screen !== 'battle') { advance(); return; }
  const { x, y } = tileFromEvent(event);
  if (x >= 0 && y >= 0 && x < 12 && y < 9) confirmTile(x, y);
});
window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'm') { initAudio(); view.muted = toggleMute(); return; }
  if (view.screen !== 'battle') {
    if (k === 'enter' || k === ' ') { event.preventDefault(); advance(); }
    return;
  }
  initAudio();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    event.preventDefault();
    view.cursor.x = Math.max(0, Math.min(11, view.cursor.x + moves[k][0]));
    view.cursor.y = Math.max(0, Math.min(8, view.cursor.y + moves[k][1]));
    view.path = (view.phase === 'move' && view.reach) ? pathTo(view.reach, view.cursor.x, view.cursor.y) : null;
    updateForecast();
  } else if (k === 'enter') confirmTile(view.cursor.x, view.cursor.y);
  else if (k === ' ') { event.preventDefault(); heroWait(); }
  else if (k === 'u') undoMove();
});

// --- Screenshot staging (?shot=...): real states reached by playing the sim. ---
function stageBattleShot() {
  view.campaignScore = 1240;
  beginBattle(1);
  view.screen = 'battle';
  let guard = 0;
  while (guard++ < 60 && !view.battle.over) {
    const unit = currentUnit(view.battle);
    if (unit && unit.side === 'hero' && view.battle.round >= 2
      && targetsFrom(view.battle, unit, unit.x, unit.y).some((t) => t.side === 'foe')) break;
    aiActivation(view.battle);
  }
  heroTurnSetup();
  const foe = view.targets.find((t) => t.side === 'foe');
  if (foe) {
    view.cursor = { x: foe.x, y: foe.y };
    view.path = null;
    updateForecast();
  }
}

function stageAttackShot() {
  view.campaignScore = 2680;
  beginBattle(2);
  view.screen = 'battle';
  let guard = 0;
  let attacker = null;
  while (guard++ < 80 && !view.battle.over) {
    const unit = currentUnit(view.battle);
    if (unit && unit.side === 'hero' && view.battle.round >= 2) {
      const foes = targetsFrom(view.battle, unit, unit.x, unit.y).filter((t) => t.side === 'foe');
      if (foes.length) { attacker = unit; break; }
    }
    aiActivation(view.battle);
  }
  heroTurnSetup();
  if (attacker) {
    const foe = view.targets.find((t) => t.side === 'foe');
    if (foe) {
      view.cursor = { x: foe.x, y: foe.y };
      updateForecast();
      const events = actOn(view.battle, attacker, foe);
      for (const ev of events) {
        const c = tileCenter(ev.x, ev.y);
        if (ev.type === 'hit') {
          view.floaters.push({
            text: '-' + ev.dmg + (ev.crit ? ' CRIT!' : ''), x: c.px, y: c.py - 52,
            color: ev.crit ? '#ffd24a' : '#ff9a8a', big: true, age: 120, life: 4000,
          });
          burst(ev.x, ev.y, '#ffb04a', 22);
        }
      }
      view.battle.log.push(attacker.name + ' strikes — the line holds!');
      view.prompt = attacker.name + ' lands the strike. Ringed foes are in range; the forecast weighs '
        + 'expected damage against the counterattack before you commit.';
    }
  }
}

function stageVictoryShot() {
  // Simulate whole campaigns (AI both sides, levelling) until one is won,
  // then show its real end panel.
  let bestRun = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    view.campaignScore = 0;
    let wonAll = true;
    for (let i = 0; i < BATTLES.length; i++) {
      view.battleIndex = i;
      view.level = i + 1;
      view.battle = startBattle(i, view.level, seed + attempt * 131);
      let guard = 0;
      while (!view.battle.over && guard++ < 400) aiActivation(view.battle);
      if (!view.battle.won) { wonAll = false; break; }
      if (i < BATTLES.length - 1) view.campaignScore += battleScore(view.battle);
    }
    if (wonAll) {
      const survivors = view.battle.units.filter((u) => u.alive && u.side === 'hero').length;
      if (!bestRun || survivors > bestRun.survivors) {
        bestRun = { battle: view.battle, campaignScore: view.campaignScore, survivors };
      }
      if (survivors >= 4) break;
    }
  }
  if (bestRun) {
    view.battle = bestRun.battle;
    view.campaignScore = bestRun.campaignScore;
    view.battleIndex = BATTLES.length - 1;
    view.level = BATTLES.length;
  }
  view.screen = 'battle';
  heroTurnSetup();
  showBattleEnd();
}

if (shot === 'start') view.screen = 'start';
else if (shot === 'battle') stageBattleShot();
else if (shot === 'attack') stageAttackShot();
else if (shot === 'victory') stageVictoryShot();
refreshScore();

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  for (const f of view.floaters) f.age += dt;
  view.floaters = view.floaters.filter((f) => f.age < f.life);
  for (const p of view.particles) {
    p.age += dt; p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += 0.045 * dt / 16;
  }
  view.particles = view.particles.filter((p) => p.age < p.life);
  for (const [id, anim] of view.anims) {
    anim.k = (now - anim.started) / anim.dur;
    if (anim.k >= 1) view.anims.delete(id);
  }
  if (view.shake > 0) view.shake = Math.max(0, view.shake - dt * 0.03);
  view.muted = isMuted();
  draw(ctx, view, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
