import { describe, expect, it } from 'vitest';
import { CELLS, Game, Maze, ROBOT_SPEED, START, at, rng, setBoard, type Dir } from '../src/engine';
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
