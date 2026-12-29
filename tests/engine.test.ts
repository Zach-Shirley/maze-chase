import { describe, expect, it } from 'vitest';
import { CELLS, Game, Maze, PARTS, ROBOT_SPEED, START, at, earned, offerParts, rng, setBoard, type Dir, type Part } from '../src/engine';
import { steer } from './bot';

const DT = 1 / 60;
function play(g: Game, secs: number, boxes = true, until?: () => boolean) { let f = 0; for (let t = 0; t < secs && g.phase !== 'over' && !until?.(); t += DT) { if (f++ % 6 === 0) steer(g, boxes); g.step(DT); } }
const ready = (g: Game) => { while (g.phase === 'ready') g.step(DT); };

describe('the maze', () => {
  it('levels 1-60 are connected, with no dead ends, and links go both ways', () => {
    for (let l = 1; l <= 60; l++) {
      const g = new Game('normal', l, 1), m = g.maze;
      expect(Math.min(...m.dist(START))).toBe(0);
      expect(m.dist(START).every(d => d >= 0)).toBe(true);
      for (let c = 0; c < CELLS; c++) if (m.ways(c).length < 2 || m.ways(c).some(d => !m.open[m.next(c, d)][(d + 2) % 4])) throw new Error(`level ${l} cell ${c}`);
      expect(new Set(g.socks.map(s => s.c)).size).toBe(g.socks.length);
      expect(g.socks.length % 2).toBe(0);
      const hues = g.socks.map(s => s.hue); for (const h of new Set(hues)) expect(hues.filter(x => x === h).length % 2).toBe(0);
      expect(g.cats.every(k => m.dist(START)[k.a] >= 5)).toBe(true);
    }
  }, 30000);
  it('the same level is the same maze every time', () => {
    expect(new Game('easy', 5, 1).maze.open).toEqual(new Game('hard', 5, 99).maze.open);
    expect(Maze.make(rng(3)).open).not.toEqual(Maze.make(rng(4)).open);
  });
});
describe('the robot', () => {
  it('keeps rolling, stops at walls, and can turn back mid-corridor', () => {
    const g = new Game('easy', 1, 1); ready(g); g.cats = [];
    const d = g.maze.ways(START)[0]; g.want = d;
    for (let i = 0; i < 8; i++) g.step(DT);
    const p = at(g.robot); expect(g.robot.b).toBe(g.maze.next(START, d));
    g.want = ((d + 2) % 4) as Dir; g.step(DT);
    expect(g.robot.b).toBe(START); expect(at(g.robot)).not.toEqual(p);
    for (let i = 0; i < 120; i++) g.step(DT);
    expect(g.robot.moving).toBe(false);
    expect(ROBOT_SPEED).toBeGreaterThan(3.35);
  });
  it('matching socks in a row score a pair, and the dock opens after the last sock', () => {
    const g = new Game('easy', 1, 1); ready(g); g.cats = [];
    play(g, 200, false, () => g.phase === 'clear');
    expect(g.phase).toBe('clear'); expect(g.left).toBe(0);
    for (let i = 0; i < 150; i++) g.step(DT);
    expect(g.level).toBe(2);
  });
});
describe('boxes and cats', () => {
  it('a cat that meets a box sits in it, blocks the way, then flattens it', () => {
    const g = new Game('normal', 1, 1); ready(g);
    const k = g.cats[0]; const d = g.maze.ways(k.a)[0]; const n = g.maze.next(k.a, d);
    g.boxes.add(n);
    for (let i = 0; i < 120 && k.state !== 'box'; i++) g.step(DT);
    expect(k.state).toBe('box'); expect(k.a).toBe(n); expect(g.boxedAt(n)).toBe(true); expect(g.boxes.size).toBe(0);
    for (let i = 0; i < 60 * 7; i++) g.step(DT);
    expect(k.state).not.toBe('box'); expect(g.boxedAt(n)).toBe(false);
  });
  it('picking your own box back up returns it, and you cannot drop what you do not have', () => {
    const g = new Game('hard', 1, 1); ready(g); g.cats = [];
    const d = g.maze.ways(START)[0]; g.want = d;
    for (let i = 0; i < 6; i++) g.step(DT);
    expect(g.dropBox()).toBe(true); expect(g.charges).toBe(1);
    g.want = ((d + 2) % 4) as Dir; for (let i = 0; i < 12; i++) g.step(DT);
    expect(g.charges).toBe(2); expect(g.boxes.size).toBe(0);
    g.charges = 0; expect(g.dropBox()).toBe(false);
  });
  it('a catch costs a life but keeps the socks; three end the game', () => {
    const g = new Game('hard', 8, 4); ready(g);
    g.socks[0].got = true;
    for (let i = 0; i < 60 * 120 && g.phase !== 'over'; i++) g.step(DT);
    expect(g.lives).toBe(0); expect(g.phase).toBe('over'); expect(g.socks[0].got).toBe(true);
  });
});
describe('difficulty', () => {
  it('a simple bot gets further on easy than on hard', () => {
    const run = (d: 'easy' | 'hard', boxes: boolean) => { let level = 0, score = 0; for (let i = 1; i <= 3; i++) { const g = new Game(d, 1, i); play(g, 180, boxes); level += g.level; score += g.score; } return { level, score }; };
    const hard = run('hard', true);
    expect(run('easy', true).level).toBeGreaterThan(hard.level);
  }, 120000);
  it('the wide house works too: every cell reachable, no dead ends, cats start well away', () => {
    setBoard(true);
    try {
      for (let l = 1; l <= 30; l++) {
        const g = new Game('hard', l, 3), d = g.maze.dist(START);
        expect(d.length).toBe(112); expect(d.every(x => x >= 0)).toBe(true); expect(g.cats.every(k => d[k.a] >= 5)).toBe(true);
        for (let c = 0; c < CELLS; c++) expect(g.maze.ways(c).length).toBeGreaterThan(1);
      }
    } finally { setBoard(false); }
  });
});

describe('robot parts', () => {
  const fit = (...p: Part[]) => { const g = new Game('normal', 1, 1); p.forEach(x => g.parts.add(x)); ready(g); return g; };
  it('are earned after levels 1, 2, 4 and 6, three different ones on offer, never one you have', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 40].map(earned)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
    for (let i = 1; i < 40; i++) { const o = offerParts(['mop', 'bag', 'arm'], rng(i)); expect(new Set(o).size).toBe(3); expect(o.some(p => ['mop', 'bag', 'arm'].includes(p))).toBe(false); }
    expect(PARTS.length).toBe(8);
  });
  it('fast wheels roll faster, and a plain robot is as before', () => {
    const run = (g: Game) => { g.cats = []; g.want = g.maze.ways(START)[0]; for (let i = 0; i < 10; i++) g.step(DT); return g.robot.p; };
    expect(run(fit('wheels')) / run(fit())).toBeCloseTo(1.12, 2);
  });
  it('the mop slows a cat on the wet squares, and they dry', () => {
    const go = (g: Game) => { const k = g.cats[0]; const d = g.maze.ways(k.a)[0]; k.b = g.maze.next(k.a, d); k.dir = d; g.wet.set(k.a, 0.3 + g.t); for (let i = 0; i < 6; i++) g.step(DT); return k.p; };
    const g = fit('mop'); g.robot.b = g.maze.next(START, g.maze.ways(START)[0]);
    const slow = go(g); const h = fit(); h.wet.clear(); const k = h.cats[0]; k.b = h.maze.next(k.a, h.maze.ways(k.a)[0]); for (let i = 0; i < 6; i++) h.step(DT);
    expect(slow / k.p).toBeCloseTo(0.6, 1); for (let i = 0; i < 60; i++) g.step(DT); expect(g.isWet(g.cats[0].home)).toBe(false);
    const w = fit('mop'); w.cats = []; w.want = w.maze.ways(START)[0]; for (let i = 0; i < 40; i++) w.step(DT); expect(w.wet.size).toBeGreaterThan(0);
  });
  it('the bumper stops one cat in each level', () => {
    const g = fit('bumper'); const hit = () => { const k = g.cats[0]; k.a = k.b = g.robot.a; k.p = 0; k.state = 'walk'; g.step(DT); };
    hit(); expect(g.lives).toBe(3); expect(g.phase).toBe('play'); hit(); expect(g.lives).toBe(2);
    g.level = 1; g.nextLevel(); expect(g.bumper).toBe(true);
  });
  it('the magnet takes a matching sock two steps away, but not another colour', () => {
    for (const [hue, got] of [[2, true], [3, false]] as const) {
      const g = fit('arm'); g.cats = []; const d = g.maze.ways(START)[0], n = g.maze.next(START, d), far = g.maze.dist(n), two = far.findIndex((x, c) => x === 2 && c !== START);
      g.socks = [{ c: n, hue: 2, got: false }, { c: two, hue, got: false }, { c: far.findIndex(x => x > 5), hue: 4, got: false }];
      g.want = d; for (let i = 0; i < 18; i++) g.step(DT);
      expect(g.socks[0].got).toBe(true); expect(g.socks[1].got).toBe(got); expect(g.score).toBe(got ? 60 : 10);
    }
  });
  it('the box maker gives a box every 3 socks', () => {
    const count = (g: Game) => { g.cats = []; g.charges = 0; play(g, 200, false, () => g.sockCount >= 3); return g.charges; };
    expect(count(fit('bag'))).toBe(1); expect(count(fit())).toBe(0);
  });
  it('comfy boxes hold a cat longer, and climbing wheels roll over it', () => {
    const boxed = (g: Game) => { const k = g.cats[0]; const n = g.maze.next(k.a, g.maze.ways(k.a)[0]); g.boxes.add(n); for (let i = 0; i < 120 && k.state !== 'box'; i++) g.step(DT); return k.t; };
    expect(boxed(fit('cushion')) / boxed(fit())).toBeCloseTo(1.6, 1);
    const pass = (g: Game) => { const k = g.cats[0], d = g.maze.ways(START)[0]; k.a = k.b = g.maze.next(START, d); k.p = 0; k.state = 'box'; k.t = 9; g.want = d; for (let i = 0; i < 30; i++) g.step(DT); return g.robot.a !== START && g.lives === 3; };
    expect(pass(fit('climber'))).toBe(true); expect(pass(fit())).toBe(false);
  });
  it('catnip tempts a cat from twice as far', () => {
    const lured = (g: Game) => { const k = g.cats[0]; k.kind = 'ginger'; const d = g.maze.dist(k.a), c = d.findIndex(x => x === 5); g.boxes.add(c); for (let i = 0; i < 240 && k.state !== 'box'; i++) { g.robot.a = g.robot.b = START; g.step(DT); if (g.phase !== 'play') break; } return k.state === 'box'; };
    expect(lured(fit('catnip'))).toBe(true);
  });
});
