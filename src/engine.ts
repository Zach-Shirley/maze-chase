// Maze Chase rules: you are a robot vacuum picking up lost socks, and the cats want to ride you.
// You leave cardboard boxes behind you. No cat can walk past an empty box: it has to sit in it.

export let COLS = 8, ROWS = 12, CELLS = COLS * ROWS;
/** the charging dock, at the bottom */
export let START = (ROWS - 1) * COLS + 3;
/** A tall house for upright screens, a wide one for wide screens. Set it before making a Game. */
export function setBoard(wide: boolean) {
  [COLS, ROWS] = wide ? [14, 8] : [8, 12]; CELLS = COLS * ROWS; START = (ROWS - 1) * COLS + (wide ? 6 : 3);
}
export const DIRS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }]; // up right down left
export type Dir = 0 | 1 | 2 | 3;
const opp = (d: Dir) => ((d + 2) % 4) as Dir;
export const cx = (c: number) => c % COLS, cy = (c: number) => Math.floor(c / COLS);

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export class Maze {
  open: boolean[][] = Array.from({ length: CELLS }, () => [false, false, false, false]);
  next(c: number, d: Dir) {
    const x = cx(c) + DIRS[d].x, y = cy(c) + DIRS[d].y;
    return x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : y * COLS + x;
  }
  link(c: number, d: Dir) { const n = this.next(c, d); if (n < 0) return false; this.open[c][d] = true; this.open[n][opp(d)] = true; return true; }
  ways(c: number) { return ([0, 1, 2, 3] as Dir[]).filter(d => this.open[c][d]); }
  /** steps from `from` to every cell; blocked cells are walls */
  dist(from: number, blocked?: (c: number) => boolean) {
    const out = new Int16Array(CELLS).fill(-1); out[from] = 0;
    const q = [from];
    for (let i = 0; i < q.length; i++) for (const d of this.ways(q[i])) {
      const n = this.next(q[i], d);
      if (out[n] < 0 && !blocked?.(n)) { out[n] = out[q[i]] + 1; q.push(n); }
    }
    return out;
  }
  /** A twisty maze with every dead end opened up, so there is always another way out. */
  static make(r: () => number) {
    const m = new Maze();
    const seen = new Set([START]), st = [START];
    while (st.length) {
      const c = st[st.length - 1];
      const ds = ([0, 1, 2, 3] as Dir[]).filter(d => { const n = m.next(c, d); return n >= 0 && !seen.has(n); });
      if (!ds.length) { st.pop(); continue; }
      const d = ds[Math.floor(r() * ds.length)], n = m.next(c, d);
      m.link(c, d); seen.add(n); st.push(n);
    }
    for (let c = 0; c < CELLS; c++) while (m.ways(c).length < 2) {
      const shut = ([0, 1, 2, 3] as Dir[]).filter(d => m.next(c, d) >= 0 && !m.open[c][d]);
      m.link(c, shut[Math.floor(r() * shut.length)]);
    }
    for (let k = 0; k < 9; k++) m.link(Math.floor(r() * CELLS), Math.floor(r() * 4) as Dir);
    return m;
  }
}

export type Level = 'easy' | 'normal' | 'hard';
export type CatKind = 'ginger' | 'tabby' | 'siamese' | 'black';
const TUNE = {
  easy: { speed: 1.75, grow: 0.03, top: 2.5, box: 8, start: 4, wash: 2.2 },
  normal: { speed: 2.4, grow: 0.04, top: 3.0, box: 6.5, start: 3, wash: 1.5 },
  hard: { speed: 2.8, grow: 0.05, top: 3.4, box: 5, start: 2, wash: 0.9 },
};
export const ROBOT_SPEED = 3.7;
export const MAX_BOXES = 5, SOCKS_PER_BOX = 4;
const SQUADS: CatKind[][] = [
  ['ginger'], ['ginger', 'tabby'], ['ginger', 'siamese'], ['ginger', 'black'], ['ginger', 'siamese', 'tabby'],
  ['ginger', 'black', 'tabby'], ['ginger', 'siamese', 'black'], ['ginger', 'ginger', 'black'], ['ginger', 'siamese', 'black', 'tabby'],
];
/** new cats join more slowly on easy */
export const squad = (level: number, diff: Level) => SQUADS[Math.min(SQUADS.length, diff === 'easy' ? Math.ceil(level / 2) : level) - 1];

/** Parts for the robot. It has room for four of the eight, so which four is up to you. */
export type Part = 'wheels' | 'mop' | 'bumper' | 'arm' | 'bag' | 'catnip' | 'cushion' | 'climber';
export const PARTS: { id: Part; icon: string; name: string; does: string }[] = [
  { id: 'wheels', icon: '⚡', name: 'Fast wheels', does: 'You roll a bit faster' },
  { id: 'mop', icon: '💧', name: 'Wet mop', does: 'Cats slow down on your wet trail' },
  { id: 'bumper', icon: '🛟', name: 'Bumper', does: 'Bounces off the first cat in each level' },
  { id: 'arm', icon: '🧲', name: 'Sock magnet', does: 'Pulls in a matching sock from two steps away' },
  { id: 'bag', icon: '📦', name: 'Box maker', does: 'A new box every 3 socks, not 4' },
  { id: 'catnip', icon: '🌿', name: 'Catnip', does: 'Boxes tempt cats from twice as far' },
  { id: 'cushion', icon: '🛏️', name: 'Comfy boxes', does: 'Cats stay in their box much longer' },
  { id: 'climber', icon: '⛰️', name: 'Climbing wheels', does: 'You can roll over a cat in a box' },
];
export const SLOTS = [1, 2, 4, 6];   // clearing these levels earns a part
/** how many parts you should have at a level */
export const earned = (level: number) => SLOTS.filter(l => l < level).length;
export function offerParts(own: Iterable<Part>, r: () => number, n = 3): Part[] {
  const has = new Set(own), left = PARTS.map(p => p.id).filter(p => !has.has(p));
  for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
  return left.slice(0, n);
}
export const WET = 3.5;   // seconds a wet floor lasts

export interface Mover { a: number; b: number; p: number; dir: Dir }   // walking from cell a to cell b, p = 0..1
export interface Sock { c: number; hue: number; got: boolean }
export interface Cat extends Mover {
  kind: CatKind; home: number;
  state: 'walk' | 'wash' | 'box' | 'sleep' | 'stretch' | 'crouch' | 'dash' | 'rest';
  t: number;        // seconds left in this state (walk: until the next wash)
  path: number; goal: number;
}
export type Event =
  | { type: 'sock'; x: number; y: number; hue: number; pair: boolean; points: number }
  | { type: 'drop' } | { type: 'nobox' } | { type: 'pickup' } | { type: 'newbox' }
  | { type: 'boxed'; x: number; y: number } | { type: 'out'; c: number } | { type: 'wake' } | { type: 'crouch' } | { type: 'dash' }
  | { type: 'bumped'; x: number; y: number } | { type: 'dock' } | { type: 'caught'; kind: CatKind } | { type: 'clear'; bonus: number } | { type: 'ready' } | { type: 'over' } | { type: 'life' };

export const at = (m: Mover) => ({ x: cx(m.a) + (cx(m.b) - cx(m.a)) * m.p, y: cy(m.a) + (cy(m.b) - cy(m.a)) * m.p });

export class Game {
  maze!: Maze; socks: Sock[] = []; cats: Cat[] = []; boxes = new Set<number>();
  robot!: Mover & { moving: boolean }; want: Dir | null = null;
  charges = 0; lives = 3; score = 0; level: number; t = 0;
  phase: 'ready' | 'play' | 'caught' | 'clear' | 'over' = 'ready';
  timer = 0; dockOpen = false; lastHue = -1; sockCount = 0; catsBoxed = 0;
  events: Event[] = [];
  parts = new Set<Part>(); bumper = false;
  wet = new Map<number, number>();   // wet squares and when they dry
  private r: () => number;
  private cool = 0;

  constructor(public diff: Level = 'normal', level = 1, seed = (Math.random() * 1e9) | 0) {
    this.level = level; this.r = rng(seed);
    this.load();
  }
  get tune() { return TUNE[this.diff]; }
  get left() { return this.socks.filter(s => !s.got).length; }
  drain() { const e = this.events; this.events = []; return e; }

  /** The maze and the socks for a level are always the same. */
  load() {
    const r = rng(this.level * 7 + 11);
    this.maze = Maze.make(r);
    const far = this.maze.dist(START);
    const n = Math.min(16, 8 + 2 * Math.floor((this.level + 1) / 2));
    const spots = [...Array(CELLS).keys()].filter(c => far[c] >= 3).sort((a, b) => hash(a, this.level) - hash(b, this.level));
    const pick: number[] = [];
    for (let gap = 3; pick.length < n; gap--) for (const c of spots) {
      if (pick.length >= n) break;
      if (pick.every(p => Math.abs(cx(p) - cx(c)) + Math.abs(cy(p) - cy(c)) >= gap)) pick.push(c);
    }
    this.socks = pick.map((c, i) => ({ c, hue: Math.floor(i / 2) % 5, got: false }));
    for (let i = this.socks.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [this.socks[i].hue, this.socks[j].hue] = [this.socks[j].hue, this.socks[i].hue]; }
    this.charges = Math.max(this.charges, this.tune.start);
    this.dockOpen = false; this.lastHue = -1; this.sockCount = 0;
    this.bumper = true;
    this.place();
  }
  place() {
    // coming back with the dock already open: start away from it, so losing a life isn't a shortcut home
    let c0 = START;
    if (this.dockOpen) { const d = this.maze.dist(START); for (let c = CELLS - 3 * COLS; c < CELLS; c++) if (d[c] > d[c0]) c0 = c; }
    this.robot = { a: c0, b: c0, p: 0, dir: 0, moving: false }; this.want = null;
    this.boxes.clear(); this.wet.clear();
    const wide = COLS > ROWS, homes = [0, COLS - 1, (wide ? 1 : 3) * COLS + (wide ? 6 : 4), (wide ? 3 : 5) * COLS];
    this.cats = squad(this.level, this.diff).map((kind, i) => {
      const c = kind === 'tabby' ? (wide ? 4 * COLS + 10 : 6 * COLS + 5) : homes[i];
      return { kind, home: c, a: c, b: c, p: 0, dir: 2, state: kind === 'tabby' ? 'sleep' : 'walk', t: 7 + i * 2.5, path: 0, goal: -1 };
    });
    this.phase = 'ready'; this.timer = 1.1; this.started = false;
  }
  nextLevel() {
    this.level++;
    if (this.level % 3 === 1 && this.lives < 3) { this.lives++; this.events.push({ type: 'life' }); }   // a life back every three levels
    this.load();
  }

  dropBox() {
    if (this.phase !== 'play' || this.cool > 0) return false;
    const c = this.robot.a;
    if (this.charges <= 0 || this.boxes.has(c) || (c === START && this.dockOpen) || this.boxedAt(c)) { this.events.push({ type: 'nobox' }); return false; }
    this.charges--; this.boxes.add(c); this.cool = 0.25;
    this.events.push({ type: 'drop' });
    return true;
  }
  /** a cat sitting in a box blocks the way */
  boxedAt(c: number) { return this.cats.some(k => k.state === 'box' && k.a === c); }

  step(dt: number) {
    this.t += dt;
    if (this.phase === 'ready') { if ((this.timer -= dt) <= 0) { this.phase = 'play'; this.events.push({ type: 'ready' }); } return; }
    if (this.phase === 'caught') {
      if ((this.timer -= dt) <= 0) { if (this.lives <= 0) { this.phase = 'over'; this.events.push({ type: 'over' }); } else { this.charges = Math.max(this.charges, this.tune.start); this.place(); } }
      return;
    }
    if (this.phase === 'clear') { if ((this.timer -= dt) <= 0) this.nextLevel(); return; }
    if (this.phase !== 'play') return;
    this.cool = Math.max(0, this.cool - dt);
    this.moveRobot(dt);
    if (this.phase !== 'play') return;
    for (const k of this.cats) this.stepCat(k, dt);
    const me = at(this.robot);
    for (const k of this.cats) {
      if (k.state === 'box' || k.state === 'sleep' || k.state === 'stretch') continue;
      const q = at(k);
      if (Math.hypot(q.x - me.x, q.y - me.y) < 0.5) {
        if (this.parts.has('bumper') && this.bumper) {      // boing: the cat sits down, dizzy, and you roll on
          this.bumper = false; k.state = 'stretch'; k.t = 2.5; this.events.push({ type: 'bumped', x: q.x, y: q.y }); continue;
        }
        this.lives--; this.phase = 'caught'; this.timer = 1.7; this.events.push({ type: 'caught', kind: k.kind });
        return;
      }
    }
  }

  private moveRobot(dt: number) {
    const m = this.robot; let go = ROBOT_SPEED * (this.parts.has('wheels') ? 1.12 : 1) * dt;
    const shut = (c: number) => !this.parts.has('climber') && this.boxedAt(c);
    const ok = (c: number, d: Dir) => this.maze.open[c][d] && !shut(this.maze.next(c, d));
    if (m.a !== m.b && ((this.want !== null && this.want === opp(m.dir)) || shut(m.b))) {
      [m.a, m.b] = [m.b, m.a]; m.p = 1 - m.p; m.dir = opp(m.dir);
      if (this.want !== m.dir) this.want = null;
    }
    m.moving = false;
    while (go > 1e-6) {
      if (m.a === m.b) {
        const d = this.want !== null && ok(m.a, this.want) ? this.want : ok(m.a, m.dir) && this.started ? m.dir : null;
        if (d === null) return;
        this.started = true; m.dir = d; m.b = this.maze.next(m.a, d); m.p = 0;
      }
      m.moving = true;
      const use = Math.min(go, 1 - m.p); m.p += use; go -= use;
      if (m.p >= 1 - 1e-6) { m.a = m.b; m.p = 0; this.arrive(m.a); if (this.phase !== 'play') return; }
    }
  }
  private started = false;
  private arrive(c: number) {
    if (this.parts.has('mop')) this.wet.set(c, this.t + WET);
    if (this.boxes.delete(c)) { this.charges = Math.min(MAX_BOXES, this.charges + 1); this.events.push({ type: 'pickup' }); }
    this.grab(this.socks.find(q => !q.got && q.c === c));
    if (this.parts.has('arm') && this.lastHue >= 0) {
      const d = this.maze.dist(c);
      this.grab(this.socks.find(q => !q.got && q.hue === this.lastHue && d[q.c] <= 2));
    }
    if (this.dockOpen && c === START) {
      const bonus = 100 + 20 * this.charges; this.score += bonus;
      this.phase = 'clear'; this.timer = 2; this.events.push({ type: 'clear', bonus });
    }
  }
  private grab(s?: Sock) {
    if (s) {
      const c = s.c;
      s.got = true; this.sockCount++;
      const pair = s.hue === this.lastHue; this.lastHue = pair ? -1 : s.hue;
      const points = pair ? 50 : 10; this.score += points;
      this.events.push({ type: 'sock', x: cx(c), y: cy(c), hue: s.hue, pair, points });
      if (this.sockCount % (this.parts.has('bag') ? 3 : SOCKS_PER_BOX) === 0 && this.charges < MAX_BOXES) { this.charges++; this.events.push({ type: 'newbox' }); }
      if (!this.left) { this.dockOpen = true; this.boxes.delete(START); this.events.push({ type: 'dock' }); }
    }
  }

  isWet(c: number) { return (this.wet.get(c) ?? 0) > this.t; }
  catSpeed(k: Cat) {
    const base = Math.min(this.tune.top, this.tune.speed + this.tune.grow * (this.level - 1));
    return k.state === 'dash' ? base * 2 : k.kind === 'siamese' ? base * 0.95 : k.kind === 'black' ? base * 0.85 : base;
  }
  private stepCat(k: Cat, dt: number) {
    k.t -= dt;
    switch (k.state) {
      case 'box': if (k.t <= 0) { k.state = 'walk'; k.t = 8 + this.r() * 4; this.events.push({ type: 'out', c: k.a }); } return;
      case 'wash': case 'rest': if (k.t <= 0) { k.state = k.kind === 'tabby' ? 'sleep' : 'walk'; k.t = 8 + this.r() * 4; } return;
      case 'sleep': if (this.maze.dist(k.a)[this.robot.a] <= 3) { k.state = 'stretch'; k.t = 0.9; this.events.push({ type: 'wake' }); } return;
      case 'stretch': if (k.t <= 0) { k.state = 'walk'; k.t = 9; } return;
      case 'crouch': if (k.t <= 0) { k.state = 'dash'; k.t = 5; this.events.push({ type: 'dash' }); } return;
    }
    let go = this.catSpeed(k) * (this.isWet(k.p < 0.5 ? k.a : k.b) ? 0.6 : 1) * dt;
    while (go > 1e-6) {
      if (k.a === k.b) { if (!this.think(k)) return; }
      if (this.boxedAt(k.b)) { [k.a, k.b] = [k.b, k.a]; k.p = 1 - k.p; k.dir = opp(k.dir); }
      const use = Math.min(go, 1 - k.p); k.p += use; go -= use;
      if (k.p >= 1 - 1e-6) {
        k.a = k.b; k.p = 0;
        if (this.boxes.delete(k.a)) {
          k.state = 'box'; k.t = this.tune.box * (this.parts.has('cushion') ? 1.6 : 1); this.catsBoxed++; this.score += 50;
          this.events.push({ type: 'boxed', x: cx(k.a), y: cy(k.a) });
          return;
        }
        if (k.state === 'walk' && k.t <= 0) { k.state = 'wash'; k.t = k.kind === 'tabby' ? 0.6 : this.tune.wash; return; }
      }
    }
  }
  /** pick the next cell to walk to */
  private think(k: Cat): boolean {
    const free = (c: number) => this.boxedAt(c);
    const me = this.robot.b;
    const set = (d: Dir) => { k.dir = d; k.b = this.maze.next(k.a, d); k.p = 0; return true; };
    const ways = this.maze.ways(k.a).filter(d => !this.boxedAt(this.maze.next(k.a, d)));
    if (!ways.length) return false;
    if (k.state === 'dash') {
      if (ways.includes(k.dir) && k.t > 0) { k.t--; return set(k.dir); }
      k.state = 'rest'; k.t = 1.3; return false;
    }
    const from = this.maze.dist(k.a, free);
    let goal = me;
    const lure = [...this.boxes].filter(c => from[c] >= 0 && from[c] <= (this.parts.has('catnip') ? 6 : 3)).sort((a, b) => from[a] - from[b])[0];
    if (lure !== undefined) goal = lure;
    else if (k.kind === 'siamese' && from[me] > 3) {
      const mine = this.maze.dist(me);
      const s = this.socks.filter(q => !q.got).sort((a, b) => mine[a.c] - mine[b.c])[0];
      if (s && s.c !== k.a) goal = s.c;
    } else if (k.kind === 'black') {
      for (const d of ways) {            // a clear line to the robot: get ready to pounce
        let c = k.a;
        for (let i = 0; i < 5 && this.maze.open[c][d]; i++) {
          c = this.maze.next(c, d);
          if (this.boxedAt(c)) break;
          if (c === this.robot.a || c === me) { k.dir = d; k.state = 'crouch'; k.t = 0.6; this.events.push({ type: 'crouch' }); return false; }
        }
      }
      if (k.goal < 0 || k.goal === k.a) {
        const near = this.maze.dist(me); const opts = [...Array(CELLS).keys()].filter(c => near[c] <= 4);
        k.goal = opts[Math.floor(this.r() * opts.length)];
      }
      goal = k.goal;
    }
    if (from[goal] < 0 || goal === k.a) goal = me;
    const to = this.maze.dist(goal, c => free(c) && c !== goal);
    let best: Dir = ways[0], bs = Infinity;
    for (const d of ways) {
      const n = this.maze.next(k.a, d);
      let s = to[n] < 0 ? 999 : to[n];
      if (d === opp(k.dir)) s += 1.5;
      s += this.r() * (this.diff === 'easy' ? 1.6 : this.diff === 'normal' ? 0.8 : 0.3);
      if (s < bs) { bs = s; best = d; }
    }
    return set(best);
  }
}
function hash(a: number, b: number) { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
