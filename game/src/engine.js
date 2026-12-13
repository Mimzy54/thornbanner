// Thornbanner engine: pure turn-based tactics logic, no DOM, no network.
// The browser shell (main.js) and the headless balance sim both drive this.

export const COLS = 12;
export const ROWS = 9;

// Terrain codes used in the hand-built maps below.
// . plain   f forest   h hill   F fort   ~ river   ^ crags   = bridge
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0 },
  f: { name: 'Thornwood', cost: 2, cover: 2 },
  h: { name: 'Hill', cost: 2, cover: 1 },
  F: { name: 'Old fort', cost: 1, cover: 3, heal: 4 },
  '~': { name: 'River', cost: Infinity, cover: 0 },
  '^': { name: 'Crags', cost: Infinity, cover: 0 },
  '=': { name: 'Bridge', cost: 1, cover: 0 },
};

// Hero classes: the five of the banner. range is [min, max] in Manhattan tiles.
export const HEROES = [
  { id: 'brann', name: 'Ser Brann', cls: 'Knight', glyph: 'K', hp: 34, atk: 11, def: 5, move: 4, range: [1, 1], speed: 5, color: '#e8b13c', blurb: 'Armoured wall of the banner.' },
  { id: 'wren', name: 'Wren', cls: 'Archer', glyph: 'A', hp: 22, atk: 10, def: 2, move: 5, range: [2, 3], speed: 8, color: '#7ec850', blurb: 'Hills stretch her range.' },
  { id: 'pyre', name: 'Sister Pyre', cls: 'Mage', glyph: 'M', hp: 20, atk: 12, def: 1, move: 4, range: [1, 2], speed: 6, color: '#e0643c', splash: true, blurb: 'Thornfire splashes neighbours.' },
  { id: 'ansel', name: 'Brother Ansel', cls: 'Cleric', glyph: 'C', hp: 24, atk: 7, def: 3, move: 4, range: [1, 2], speed: 6, color: '#f2e6c8', heal: 9, blurb: 'Mends 9 HP, or smites foes.' },
  { id: 'tamsin', name: 'Tamsin', cls: 'Rogue', glyph: 'R', hp: 24, atk: 10, def: 2, move: 6, range: [1, 1], speed: 10, color: '#b07ee0', crit: 0.3, blurb: 'Fastest feet; 30% criticals.' },
];

export const FOES = {
  raider: { cls: 'Raider', glyph: 'r', hp: 20, atk: 9, def: 2, move: 5, range: [1, 1], speed: 7, color: '#c94f4f' },
  bowman: { cls: 'Bowman', glyph: 'b', hp: 16, atk: 9, def: 1, move: 4, range: [2, 3], speed: 7, color: '#a8583c' },
  warlock: { cls: 'Warlock', glyph: 'w', hp: 17, atk: 11, def: 1, move: 4, range: [1, 2], speed: 6, color: '#8c4fa8', splash: true },
  brute: { cls: 'Brute', glyph: 'B', hp: 32, atk: 12, def: 4, move: 3, range: [1, 1], speed: 4, color: '#9c3d34' },
  shaman: { cls: 'Shaman', glyph: 's', hp: 18, atk: 7, def: 2, move: 4, range: [1, 2], speed: 6, color: '#5f8f6a', heal: 8 },
  warchief: { cls: 'Korvath, Thorn-Burner', glyph: 'W', hp: 38, atk: 13, def: 5, move: 4, range: [1, 1], speed: 6, color: '#e03c3c' },
};

// Five hand-built battlefields. heroes/foes are [kind, x, y] spawn lists.
export const BATTLES = [
  {
    title: 'I. The Ford Ambush',
    story: 'Raiders hold the bridge and the farms beyond it are already smoking. Cross the river and break them.',
    map: [
      '....f~~.....',
      '..f...~~..f.',
      '.....h~~....',
      '.f....==..f.',
      '......~~....',
      '..h...~~.f..',
      '....f.~~....',
      '.f....~~..h.',
      '......~~....',
    ],
    heroes: [[1, 4], [0, 2], [0, 5], [1, 6], [2, 3]],
    foes: [['raider', 8, 3], ['raider', 9, 5], ['bowman', 10, 2], ['raider', 8, 6]],
  },
  {
    title: 'II. The Thornwood',
    story: 'The old road runs through thornwood thick enough to hide an army. It is hiding one.',
    map: [
      '.ff....ff...',
      'f..f..f..f..',
      '..ff....ff..',
      '.f...hh...f.',
      '....hFFh....',
      '.f...hh...f.',
      '..ff....ff..',
      'f..f..f..f..',
      '.ff....ff...',
    ],
    heroes: [[0, 4], [1, 2], [1, 6], [0, 7], [2, 4]],
    foes: [['raider', 9, 3], ['bowman', 10, 1], ['warlock', 9, 5], ['raider', 8, 7], ['bowman', 10, 7]],
  },
  {
    title: 'III. The Broken Fort',
    story: 'A ruined fort still commands the pass. Its walls mend whoever holds them — take them first.',
    map: [
      '....^^......',
      '..f.^^..f...',
      '....FF......',
      '.h..FF..h...',
      '....FF......',
      '..f....f....',
      '.....^^.....',
      '.f...^^..f..',
      '............',
    ],
    heroes: [[1, 3], [0, 5], [2, 7], [1, 8], [3, 4]],
    foes: [['brute', 7, 3], ['raider', 8, 5], ['bowman', 9, 2], ['shaman', 9, 6], ['raider', 7, 6], ['warlock', 10, 4]],
  },
  {
    title: 'IV. The Ashen Fields',
    story: 'Nothing grows here any more. Korvath\'s warband waits in the ash, and it does not wait alone.',
    map: [
      '..^....^....',
      '.f..hh...f..',
      '....^^......',
      '.h......h...',
      '...f..f.....',
      '.h......h...',
      '....^^......',
      '.f..hh...f..',
      '..^....^....',
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [1, 7], [2, 3]],
    foes: [['brute', 8, 4], ['raider', 9, 2], ['raider', 9, 6], ['warlock', 10, 4], ['bowman', 10, 1], ['shaman', 11, 5], ['bowman', 10, 7]],
  },
  {
    title: 'V. Korvath the Thorn-Burner',
    story: 'The man who burned the border stands at the far end of the field. End it.',
    map: [
      '.f...^^...f.',
      '....hFFh....',
      '..f..FF..f..',
      '.....^^.....',
      '.h........h.',
      '.....^^.....',
      '..f..FF..f..',
      '....hFFh....',
      '.f...^^...f.',
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [1, 7], [2, 3]],
    foes: [['warchief', 9, 4], ['brute', 8, 2], ['brute', 8, 6], ['warlock', 10, 1], ['shaman', 11, 4], ['bowman', 10, 7], ['raider', 7, 4]],
  },
];

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function tileAt(battle, x, y) {
  return TERRAIN[battle.map[y][x]] || TERRAIN['.'];
}

let nextId = 1;
function spawn(template, side, x, y, level) {
  const bonusHp = side === 'hero' ? (level - 1) * 3 : 0;
  const bonusAtk = side === 'hero' ? level - 1 : 0;
  return {
    id: nextId++, side, x, y,
    name: template.name || template.cls,
    cls: template.cls, glyph: template.glyph, color: template.color,
    maxHp: template.hp + bonusHp, hp: template.hp + bonusHp,
    atk: template.atk + bonusAtk, def: template.def,
    move: template.move, range: template.range.slice(), speed: template.speed,
    splash: !!template.splash, heal: template.heal || 0, crit: template.crit || 0,
    blurb: template.blurb || '', alive: true, actedRound: -1,
  };
}

// A battle state: units, initiative queue, round counter, score tally, log.
export function startBattle(index, level, seed) {
  const def = BATTLES[index];
  const battle = {
    index, title: def.title, story: def.story, map: def.map,
    units: [], queue: [], round: 1, over: false, won: false,
    rng: makeRng(seed * 7919 + index * 104729 + 13),
    log: [], kills: 0, damage: 0, healing: 0, turns: 0,
  };
  HEROES.forEach((h, i) => battle.units.push(spawn(h, 'hero', def.heroes[i][0], def.heroes[i][1], level)));
  def.foes.forEach(([kind, x, y]) => battle.units.push(spawn(FOES[kind], 'foe', x, y, 1)));
  battle.queue = initiative(battle);
  battle.log.push(def.title + ' — ' + def.foes.length + ' foes to defeat.');
  return battle;
}

// Speed-sorted activation order; ties break heroes first, then by id.
export function initiative(battle) {
  return battle.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1))
    .map((u) => u.id);
}

export function unitById(battle, id) {
  return battle.units.find((u) => u.id === id) || null;
}
export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function currentUnit(battle) {
  while (battle.queue.length) {
    const u = unitById(battle, battle.queue[0]);
    if (u && u.alive) return u;
    battle.queue.shift();
  }
  return null;
}

// Dijkstra over terrain costs. Returns Map key -> {x, y, cost, from}.
export function reachable(battle, unit) {
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, from: null };
  seen.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = tileAt(battle, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const blocker = unitAt(battle, x, y);
      if (blocker && blocker.id !== unit.id) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (!seen.has(k) || seen.get(k).cost > cost) {
        const node = { x, y, cost, from: cur };
        seen.set(k, node);
        frontier.push(node);
      }
    }
  }
  return seen;
}

export function pathTo(reach, x, y) {
  let node = reach.get(key(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.from; }
  return path;
}

// Effective attack range: bows shoot one tile farther from a hill.
export function rangeOf(battle, unit) {
  const [lo, hi] = unit.range;
  const hillBonus = battle.map[unit.y][unit.x] === 'h' && hi >= 3 ? 1 : 0;
  return [lo, hi + hillBonus];
}

export function targetsFrom(battle, unit, x, y) {
  const probe = { ...unit, x, y };
  const [lo, hi] = rangeOf(battle, probe);
  return battle.units.filter((u) => {
    if (!u.alive || u.id === unit.id) return false;
    const d = Math.abs(u.x - x) + Math.abs(u.y - y);
    if (d < lo || d > hi) return false;
    return u.side !== unit.side || (unit.heal > 0 && u.hp < u.maxHp);
  });
}

// Expected damage of one strike, before the dice roll.
export function forecast(battle, attacker, defender) {
  const cover = tileAt(battle, defender.x, defender.y).cover;
  const base = Math.max(1, attacker.atk - defender.def - cover);
  const critBonus = attacker.crit ? attacker.crit * 0.6 : 0;
  return Math.round(base * (1 + critBonus) * 10) / 10;
}

function strike(battle, attacker, defender, events, scale) {
  const cover = tileAt(battle, defender.x, defender.y).cover;
  const roll = Math.floor(battle.rng() * 3) - 1; // -1, 0 or +1
  let dmg = Math.max(1, Math.round((attacker.atk - defender.def - cover + roll) * scale));
  const crit = attacker.crit > 0 && battle.rng() < attacker.crit;
  if (crit) dmg = Math.round(dmg * 1.6);
  defender.hp = Math.max(0, defender.hp - dmg);
  if (attacker.side === 'hero') battle.damage += dmg;
  events.push({ type: 'hit', from: attacker.id, to: defender.id, dmg, crit, x: defender.x, y: defender.y });
  battle.log.push(attacker.name + ' hits ' + defender.name + ' for ' + dmg + (crit ? ' — CRITICAL!' : '') + '.');
  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    if (attacker.side === 'hero' && defender.side === 'foe') battle.kills++;
    events.push({ type: 'death', id: defender.id, x: defender.x, y: defender.y });
    battle.log.push(defender.name + ' falls!');
  }
  return dmg;
}

// Resolve an attack (or heal) by `unit` on `target`. Returns event list for FX.
export function actOn(battle, unit, target) {
  const events = [];
  if (target.side === unit.side && unit.heal > 0) {
    const healed = Math.min(unit.heal, target.maxHp - target.hp);
    target.hp += healed;
    if (unit.side === 'hero') battle.healing += healed;
    events.push({ type: 'heal', from: unit.id, to: target.id, dmg: healed, x: target.x, y: target.y });
    battle.log.push(unit.name + ' mends ' + target.name + ' for ' + healed + ' HP.');
    return events;
  }
  strike(battle, unit, target, events, 1);
  if (unit.splash) {
    for (const other of battle.units) {
      if (!other.alive || other.id === target.id || other.side === unit.side) continue;
      if (Math.abs(other.x - target.x) + Math.abs(other.y - target.y) === 1) {
        strike(battle, unit, other, events, 0.5);
      }
    }
  }
  // Counterattack at 60% if the defender survives and can reach back.
  if (target.alive) {
    const [lo, hi] = rangeOf(battle, target);
    const d = dist(unit, target);
    if (d >= lo && d <= hi) {
      battle.log.push(target.name + ' counterattacks!');
      strike(battle, target, unit, events, 0.6);
    }
  }
  return events;
}

// End the current activation: fort rest, next in queue, new round, win/lose.
export function endActivation(battle) {
  const unit = currentUnit(battle);
  const events = [];
  if (unit && unit.alive) {
    const tile = tileAt(battle, unit.x, unit.y);
    if (tile.heal && unit.hp < unit.maxHp) {
      const healed = Math.min(tile.heal, unit.maxHp - unit.hp);
      unit.hp += healed;
      events.push({ type: 'heal', from: unit.id, to: unit.id, dmg: healed, x: unit.x, y: unit.y });
      battle.log.push(unit.name + ' rests on the fort (+' + healed + ' HP).');
    }
    unit.actedRound = battle.round;
  }
  battle.turns++;
  battle.queue.shift();
  const heroesAlive = battle.units.some((u) => u.alive && u.side === 'hero');
  const foesAlive = battle.units.some((u) => u.alive && u.side === 'foe');
  if (!foesAlive) { battle.over = true; battle.won = true; }
  else if (!heroesAlive) { battle.over = true; battle.won = false; }
  else if (!currentUnit(battle)) {
    battle.round++;
    battle.queue = initiative(battle);
    battle.log.push('— Round ' + battle.round + ' —');
  }
  return events;
}

export function battleScore(battle) {
  const survivors = battle.units.filter((u) => u.alive && u.side === 'hero').length;
  const hpLeft = battle.units.filter((u) => u.alive && u.side === 'hero')
    .reduce((sum, u) => sum + u.hp, 0);
  return battle.kills * 300 + battle.damage * 8 + battle.healing * 10
    + survivors * 150 + hpLeft * 2 + Math.max(0, 600 - battle.turns * 12);
}

// --- Scoring AI: drives the foes, and both sides in the balance sim. ---
// For every reachable tile and every legal act from it, score the outcome:
// secure kills, focus wounded targets, hunt healers, keep cover, avoid
// eating a counterattack, and otherwise close the distance.
export function chooseAiAction(battle, unit) {
  const reach = reachable(battle, unit);
  const foes = battle.units.filter((u) => u.alive && u.side !== unit.side);
  const allies = battle.units.filter((u) => u.alive && u.side === unit.side && u.id !== unit.id);
  let best = null;
  for (const tile of reach.values()) {
    const cover = tileAt(battle, tile.x, tile.y).cover;
    const targets = targetsFrom(battle, unit, tile.x, tile.y);
    for (const target of targets) {
      let score;
      if (target.side === unit.side) {
        score = 40 + (target.maxHp - target.hp) * 4; // mend the most wounded
      } else {
        const expected = forecast(battle, unit, target);
        score = expected * 6 + cover * 3;
        if (expected >= target.hp) score += 120; // secure the kill
        if (target.heal > 0) score += 35; // hunt the healer
        score += (1 - target.hp / target.maxHp) * 30; // focus fire
        if (unit.splash) {
          const neighbours = foes.filter((f) => f.id !== target.id
            && Math.abs(f.x - target.x) + Math.abs(f.y - target.y) === 1).length;
          score += neighbours * 18;
        }
        const [lo, hi] = rangeOf(battle, target);
        const d = Math.abs(target.x - tile.x) + Math.abs(target.y - tile.y);
        if (target.hp > expected && d >= lo && d <= hi) {
          score -= forecast(battle, target, { ...unit, x: tile.x, y: tile.y }) * 3;
        }
      }
      score += battle.rng() * 2; // break ties, keep sims varied
      if (!best || score > best.score) best = { score, x: tile.x, y: tile.y, targetId: target.id };
    }
    // No act from here: value closing on the nearest foe (or wounded ally).
    let goal = null;
    if (unit.heal > 0) {
      const wounded = allies.filter((a) => a.hp < a.maxHp * 0.6)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (wounded) goal = wounded;
    }
    if (!goal && foes.length) {
      goal = foes.slice().sort((a, b) =>
        (Math.abs(a.x - tile.x) + Math.abs(a.y - tile.y))
        - (Math.abs(b.x - tile.x) + Math.abs(b.y - tile.y)))[0];
    }
    if (goal) {
      const d = Math.abs(goal.x - tile.x) + Math.abs(goal.y - tile.y);
      const score = -d * 4 + cover * 2 + battle.rng() * 2;
      if (!best || score > best.score) best = { score, x: tile.x, y: tile.y, targetId: null };
    }
  }
  return best || { x: unit.x, y: unit.y, targetId: null };
}

// Play one full AI activation (move + act + end). Returns events for FX.
export function aiActivation(battle) {
  const unit = currentUnit(battle);
  if (!unit || battle.over) return [];
  const choice = chooseAiAction(battle, unit);
  unit.x = choice.x; unit.y = choice.y;
  let events = [];
  if (choice.targetId) {
    const target = unitById(battle, choice.targetId);
    if (target && target.alive) events = actOn(battle, unit, target);
  } else {
    battle.log.push(unit.name + ' advances.');
  }
  return events.concat(endActivation(battle));
}
