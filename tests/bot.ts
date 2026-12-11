import { CELLS, Game, START, at, cx, cy, type Dir } from '../src/engine';
/** A simple player: heads for the nearest sock by a route that keeps away from cats, and drops a box when one is close behind. */
export function steer(g: Game, useBoxes = true) {
  if (g.phase !== 'play') return;
  const m = g.robot, pos = at(m);
  const awake = g.cats.filter(k => k.state !== 'box' && k.state !== 'sleep');
  const danger = new Float32Array(CELLS).fill(9);
  for (const k of awake) { const d = g.maze.dist(k.p > 0.5 ? k.b : k.a, c => g.boxedAt(c)); for (let c = 0; c < CELLS; c++) if (d[c] >= 0) danger[c] = Math.min(danger[c], d[c]); }
  const here = m.b;
  if (useBoxes && g.charges > 0) for (const k of awake) {
    const q = at(k); const d = Math.hypot(q.x - pos.x, q.y - pos.y);
    if (d < 2.6 && d > 0.8 && m.moving && (q.x - pos.x) * (cx(m.b) - cx(m.a)) + (q.y - pos.y) * (cy(m.b) - cy(m.a)) < 0) { g.dropBox(); break; }
  }
  // cheapest route (Dijkstra with a price for going near cats)
  const cost = new Float32Array(CELLS).fill(1e9), first: (Dir | null)[] = Array(CELLS).fill(null);
  cost[here] = 0; const todo = new Set([here]);
  while (todo.size) {
    let c = -1; for (const q of todo) if (c < 0 || cost[q] < cost[c]) c = q;
    todo.delete(c);
    for (const d of g.maze.ways(c)) {
      const n = g.maze.next(c, d); if (g.boxedAt(n)) continue;
      const w = cost[c] + 1 + (danger[n] <= 1 ? 60 : danger[n] <= 2 ? 25 : danger[n] <= 3 ? 8 : 0) + (g.boxes.has(n) ? 2 : 0);
      if (w < cost[n]) { cost[n] = w; first[n] = c === here ? d : first[c]; todo.add(n); }
    }
  }
  const goals = g.dockOpen ? [START] : g.socks.filter(s => !s.got).map(s => s.c);
  if (goals.includes(here) && m.a !== m.b) return;   // nearly on it
  let best = -1; for (const c of goals) if (c !== here && (best < 0 || cost[c] < cost[best])) best = c;
  if (m.a !== m.b && first[best] === (m.dir + 2) % 4 && danger[here] > 2) return;   // finish this step before turning back
  if (best >= 0 && first[best] !== null) g.want = first[best];
}
