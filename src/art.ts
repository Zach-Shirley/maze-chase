import { COLS, DIRS, ROWS, START, cx, cy, type Cat, type CatKind, type Dir, type Game, type Part } from './engine';

type G = CanvasRenderingContext2D;
export const HUES = ['#ff5d5d', '#35c9bd', '#ffd23f', '#a97bff', '#6bd45a'];
export const ROOMS = [
  { name: 'Living room', a: '#c98f5f', b: '#bf8454', wall: '#f5e8d6', side: '#8a6a55', kind: 'plank' },
  { name: 'Kitchen', a: '#f0e6d2', b: '#a9cfc6', wall: '#fffaf0', side: '#5f8a84', kind: 'check' },
  { name: 'Bedroom', a: '#9d8bc4', b: '#9583be', wall: '#f3ecff', side: '#5d4b86', kind: 'spot' },
  { name: 'Bathroom', a: '#8ec7e8', b: '#a5d6f0', wall: '#ffffff', side: '#4f87a8', kind: 'check' },
  { name: 'Playroom', a: '#f2b36d', b: '#f0a65a', wall: '#fff4d8', side: '#a8643c', kind: 'spot' },
  { name: 'Garden room', a: '#8fbf7a', b: '#85b570', wall: '#f7fbe8', side: '#4d7a45', kind: 'check' },
  { name: 'Attic', a: '#8d6f60', b: '#836556', wall: '#e0cdb8', side: '#4b382f', kind: 'plank' },
];
export const room = (level: number) => ROOMS[(level - 1) % ROOMS.length];

/** Floor, walls and dock, painted once per level. */
export function paintHouse(g: G, game: Game, S: number) {
  const R = room(game.level), W = COLS * S, H = ROWS * S;
  g.save();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(-S * 0.14, -S * 0.08, W + S * 0.28, H + S * 0.34, S * 0.3); g.fill();
  g.beginPath(); g.roundRect(-S * 0.02, -S * 0.02, W + S * 0.04, H + S * 0.04, S * 0.2); g.clip();
  g.fillStyle = R.a; g.fillRect(0, 0, W, H);
  g.fillStyle = R.b;
  if (R.kind === 'plank') {
    for (let y = 0; y < ROWS * 2; y++) {
      if (y % 2) { g.globalAlpha = 0.8; g.fillRect(0, y * S / 2, W, S / 2); g.globalAlpha = 1; }
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y * S / 2, W, 1.2);
      for (let x = 0; x < 4; x++) g.fillRect(((x * 2.4 + (y * 1.37) % 2.4) * S) % W, y * S / 2, 1.2, S / 2);
      g.fillStyle = R.b;
    }
  } else if (R.kind === 'check') {
    for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < COLS * 2; x++) if ((x + y) % 2) g.fillRect(x * S / 2, y * S / 2, S / 2, S / 2);
  } else {
    g.fillStyle = 'rgba(255,255,255,.13)';
    for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < COLS * 2; x++) if ((x + y) % 2) { g.beginPath(); g.arc((x + 0.5) * S / 2, (y + 0.5) * S / 2, S * 0.06, 0, 7); g.fill(); }
  }
  const dx = (cx(START) + 0.5) * S, dy = (cy(START) + 0.5) * S;
  g.fillStyle = 'rgba(20,20,40,.35)'; g.beginPath(); g.roundRect(dx - S * 0.36, dy - S * 0.36, S * 0.72, S * 0.72, S * 0.18); g.fill();
  // walls: shadow, side, top
  const segs: [number, number, number, number][] = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const o = game.maze.open[y * COLS + x];
    if (x < COLS - 1 && !o[1]) segs.push([(x + 1) * S, y * S, (x + 1) * S, (y + 1) * S]);
    if (y < ROWS - 1 && !o[2]) segs.push([x * S, (y + 1) * S, (x + 1) * S, (y + 1) * S]);
  }
  segs.push([0, 0, W, 0], [0, 0, 0, H], [W, 0, W, H], [0, H, W, H]);
  const pass = (style: string, w: number, ox: number, oy: number) => { g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (const [a, b, c, d] of segs) { g.moveTo(a + ox, b + oy); g.lineTo(c + ox, d + oy); } g.stroke(); };
  pass('rgba(30,15,20,.25)', S * 0.17, S * 0.04, S * 0.14);
  g.restore();
  pass(R.side, S * 0.16, 0, S * 0.05); pass(R.wall, S * 0.14, 0, -S * 0.03);
}

export function drawDock(g: G, S: number, open: boolean, t: number) {
  g.save(); g.translate((cx(START) + 0.5) * S, (cy(START) + 0.5) * S);
  if (open) {
    const k = 0.5 + 0.5 * Math.sin(t * 6);
    g.strokeStyle = `rgba(140,255,170,${0.9 - 0.5 * k})`; g.lineWidth = S * 0.06; g.beginPath(); g.arc(0, 0, S * (0.4 + 0.12 * k), 0, 7); g.stroke();
  }
  g.fillStyle = open ? '#8dffaa' : 'rgba(255,255,255,.35)';
  g.beginPath(); [[0.05, -0.24], [-0.14, 0.04], [-0.02, 0.04], [-0.06, 0.24], [0.14, -0.06], [0.02, -0.06]].forEach(([x, y], i) => i ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S)); g.fill();
  g.restore();
}

export function drawSock(g: G, x: number, y: number, r: number, hue: number) {
  g.save(); g.translate(x, y); g.rotate(-0.2); g.scale(r, r);
  g.beginPath(); g.moveTo(-0.45, -0.95); g.lineTo(0.3, -0.95); g.lineTo(0.3, 0.1); g.quadraticCurveTo(0.75, 0.3, 0.85, 0.5); g.quadraticCurveTo(0.95, 0.95, 0.45, 0.95); g.lineTo(0, 0.9); g.quadraticCurveTo(-0.5, 0.7, -0.45, 0.2); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 0.36; g.strokeStyle = '#2b1c36'; g.stroke(); g.fillStyle = HUES[hue]; g.fill();
  g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(-0.6, -1, 1.1, 0.34);
  g.fillStyle = 'rgba(255,255,255,.75)';
  if (hue % 3 === 0) { g.fillRect(-0.6, -0.4, 1.1, 0.16); g.fillRect(-0.6, -0.05, 1.1, 0.16); }
  else if (hue % 3 === 1) for (const [a, b] of [[-0.15, -0.3], [0.1, 0.1], [-0.2, 0.35], [0.45, 0.6]]) { g.beginPath(); g.arc(a, b, 0.13, 0, 7); g.fill(); }
  else { g.beginPath(); g.arc(0.8, 0.8, 0.4, 0, 7); g.fill(); g.beginPath(); g.arc(-0.3, 0.75, 0.3, 0, 7); g.fill(); }
  g.restore(); g.restore();
}

export function drawBox(g: G, x: number, y: number, r: number, back: boolean, front: boolean) {
  g.save(); g.translate(x, y); g.scale(r, r); g.lineJoin = 'round'; g.lineWidth = 0.1; g.strokeStyle = '#6b4320';
  if (back) {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0.05, 0.85, 1, 0.25, 0, 0, 7); g.fill();
    g.fillStyle = '#8a5a2c'; g.beginPath(); g.rect(-0.8, -0.35, 1.6, 0.6); g.fill(); g.stroke();
    g.fillStyle = '#dba765'; g.beginPath(); g.moveTo(-0.8, -0.35); g.lineTo(-0.6, -0.72); g.lineTo(0.6, -0.72); g.lineTo(0.8, -0.35); g.closePath(); g.fill(); g.stroke();
  }
  if (front) {
    g.fillStyle = '#cf9450'; g.beginPath(); g.rect(-0.85, 0.05, 1.7, 0.8); g.fill(); g.stroke();
    g.fillStyle = '#e3b275';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.85, 0.05); g.lineTo(s * 1.1, 0.35); g.lineTo(s * 0.5, 0.35); g.lineTo(s * 0.3, 0.05); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = '#f1deb8'; g.fillRect(-0.14, 0.12, 0.28, 0.7);
  }
  g.restore();
}

export function drawRobot(g: G, x: number, y: number, r: number, dir: Dir, t: number, moving: boolean, sad: boolean, parts?: { has(p: Part): boolean }, bumper = false) {
  g.save(); g.translate(x, y + (moving ? Math.sin(t * 30) * r * 0.02 : 0)); g.scale(r, r);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0.06, 0.2, 1, 0.95, 0, 0, 7); g.fill();
  const a = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][dir];
  if (parts) robotParts(g, a, t, moving, parts, bumper);
  g.strokeStyle = '#ffd98a'; g.lineWidth = 0.09; // spinning brush
  for (let i = 0; i < 4; i++) { const q = a + 0.7, b = t * (moving ? 14 : 3) + i * Math.PI / 2, bx = Math.cos(q) * 0.85, by = Math.sin(q) * 0.85; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(b) * 0.34, by + Math.sin(b) * 0.34); g.stroke(); }
  g.fillStyle = '#27314f'; g.beginPath(); g.arc(0, 0.07, 1, 0, 7); g.fill();
  const gr = g.createRadialGradient(-0.3, -0.45, 0.1, 0, 0, 1.1); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#b9c8ea');
  g.fillStyle = gr; g.beginPath(); g.arc(0, -0.03, 0.96, 0, 7); g.fill();
  g.strokeStyle = sad ? '#ff6a6a' : '#49e0ff'; g.lineWidth = 0.12; g.beginPath(); g.arc(0, -0.03, 0.74, 0, 7); g.stroke();
  g.fillStyle = '#1b2440'; g.beginPath(); g.arc(0, -0.03, 0.62, 0, 7); g.fill();
  const ex = DIRS[dir].x * 0.2, ey = DIRS[dir].y * 0.2 - 0.05, blink = Math.sin(t * 1.7) > 0.985;
  g.fillStyle = '#7df3ff'; g.strokeStyle = '#7df3ff'; g.lineWidth = 0.12; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    if (sad) { g.beginPath(); g.moveTo(s * 0.26 - 0.1, ey - 0.1); g.lineTo(s * 0.26 + 0.1, ey + 0.1); g.moveTo(s * 0.26 + 0.1, ey - 0.1); g.lineTo(s * 0.26 - 0.1, ey + 0.1); g.stroke(); }
    else { g.beginPath(); g.ellipse(s * 0.23 + ex, ey, 0.12, blink ? 0.03 : 0.19, 0, 0, 7); g.fill(); }
  }
  if (!sad) { g.lineWidth = 0.08; g.beginPath(); g.arc(ex * 0.8, ey + 0.2, 0.14, 0.3, Math.PI - 0.3); g.stroke(); }
  g.restore();
}

/** what you fitted shows: wheels and flames, a mop, a rubber ring, a magnet, boxes, a leaf */
function robotParts(g: G, a: number, t: number, moving: boolean, parts: { has(p: Part): boolean }, bumper: boolean) {
  g.save(); g.rotate(a);      // now +x is forward
  if (parts.has('wheels') || parts.has('climber')) { g.fillStyle = parts.has('climber') ? '#8a5a34' : '#1b2440'; const h = parts.has('climber') ? 0.42 : 0.26; for (const s of [-1, 1]) for (const f of [-0.45, 0.45]) { g.beginPath(); g.roundRect(f - 0.27, s * 0.98 - h / 2, 0.54, h, 0.1); g.fill(); } }
  if (parts.has('wheels') && moving) for (const s of [-0.35, 0.35]) { const l = 0.45 + Math.sin(t * 40 + s * 9) * 0.14; g.fillStyle = '#ff8a3a'; g.beginPath(); g.moveTo(-0.9, s - 0.17); g.lineTo(-1 - l, s); g.lineTo(-0.9, s + 0.17); g.fill(); g.fillStyle = '#ffe27a'; g.beginPath(); g.moveTo(-0.9, s - 0.09); g.lineTo(-1 - l * 0.5, s); g.lineTo(-0.9, s + 0.09); g.fill(); }
  if (parts.has('mop')) { g.fillStyle = '#5cc8ff'; g.beginPath(); g.roundRect(-1.3, -0.62, 0.36, 1.24, 0.15); g.fill(); }
  if (parts.has('arm')) { g.lineWidth = 0.2; g.strokeStyle = '#ff5a6a'; g.beginPath(); g.arc(1.12, 0, 0.26, Math.PI / 2, -Math.PI / 2); g.stroke(); g.strokeStyle = '#fff'; for (const s of [-0.26, 0.26]) { g.beginPath(); g.moveTo(1.14, s); g.lineTo(1.3, s); g.stroke(); } }
  g.restore();
  if (parts.has('bumper') && bumper) { g.lineWidth = 0.22; for (let i = 0; i < 8; i++) { g.strokeStyle = i % 2 ? '#ffffff' : '#ff5a4a'; g.beginPath(); g.arc(0, 0.02, 1.08, i * Math.PI / 4, (i + 1) * Math.PI / 4); g.stroke(); } }
}

const COAT: Record<CatKind, { fur: string; dark: string; mask?: string; eye: string }> = {
  ginger: { fur: '#ff9d47', dark: '#d96f1e', eye: '#3c7a2c' }, tabby: { fur: '#a9abb8', dark: '#6b6e80', eye: '#d9a400' },
  siamese: { fur: '#f3e4cf', dark: '#c4a98c', mask: '#5b4034', eye: '#2f7fe0' }, black: { fur: '#33304a', dark: '#1c1a2b', eye: '#ffe04a' },
};
const INK = '#20182c';
function head(g: G, kind: CatKind, shut: boolean, lx: number, ly: number) {
  const C = COAT[kind], ear = C.mask ?? C.fur;
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 0.09;
  for (const s of [-1, 1]) {
    g.fillStyle = ear; g.beginPath(); g.moveTo(s * 0.62, -0.1); g.lineTo(s * 0.6, -0.82); g.lineTo(s * 0.12, -0.45); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = '#ff9fae'; g.beginPath(); g.moveTo(s * 0.5, -0.3); g.lineTo(s * 0.51, -0.62); g.lineTo(s * 0.28, -0.44); g.closePath(); g.fill();
  }
  g.fillStyle = C.fur; g.beginPath(); g.ellipse(0, 0, 0.68, 0.58, 0, 0, 7); g.stroke(); g.fill();
  if (C.mask) { g.fillStyle = C.mask; g.beginPath(); g.ellipse(0, 0.16, 0.36, 0.36, 0, 0, 7); g.fill(); }
  else if (kind !== 'black') { g.strokeStyle = C.dark; g.lineWidth = 0.09; for (const q of [-0.16, 0, 0.16]) { g.beginPath(); g.moveTo(q, -0.52); g.lineTo(q * 0.8, -0.3); g.stroke(); } for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.64, 0.05); g.lineTo(s * 0.44, 0.1); g.stroke(); } }
  for (const s of [-1, 1]) {
    if (shut) { g.strokeStyle = kind === 'black' ? '#ffe04a' : INK; g.lineWidth = 0.08; g.beginPath(); g.arc(s * 0.28, -0.02, 0.13, 0.2, Math.PI - 0.2); g.stroke(); }
    else {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 0.28, -0.05, 0.17, 0.19, 0, 0, 7); g.fill();
      g.fillStyle = C.eye; g.beginPath(); g.arc(s * 0.28 + lx * 0.04, -0.05 + ly * 0.05, 0.14, 0, 7); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.ellipse(s * 0.28 + lx * 0.06, -0.05 + ly * 0.06, 0.06, 0.12, 0, 0, 7); g.fill();
    }
  }
  g.fillStyle = '#ff7f97'; g.beginPath(); g.moveTo(-0.08, 0.16); g.lineTo(0.08, 0.16); g.lineTo(0, 0.25); g.fill();
  g.strokeStyle = C.mask || kind === 'black' ? '#e8dcd0' : INK; g.lineWidth = 0.05;
  for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.09, 0.27, 0.09, 0, Math.PI); g.stroke(); }
}
export function drawCat(g: G, k: Cat, x: number, y: number, r: number, t: number) {
  const C = COAT[k.kind], d = DIRS[k.dir];
  g.save(); g.translate(x, y); g.scale(r, r);
  if (k.state === 'box') {
    if (k.t < 1.2) g.translate(Math.sin(t * 40) * 0.06, 0);   // about to climb out
    drawBox(g, 0, 0.15, 0.95, true, false);
    g.save(); g.translate(0, -0.2 + Math.sin(t * 3) * 0.05); head(g, k.kind, true, 0, 0); g.restore();
    drawBox(g, 0, 0.15, 0.95, false, true);
    g.restore(); return;
  }
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, 0.75, 0.75, 0.26, 0, 0, 7); g.fill();
  const walking = k.state === 'walk' || k.state === 'dash', step = walking ? Math.sin(t * (k.state === 'dash' ? 26 : 13)) : 0;
  const low = k.state === 'crouch' ? 0.16 : 0, wig = k.state === 'crouch' ? Math.sin(t * 34) * 0.1 : 0;
  g.lineCap = 'round'; g.strokeStyle = INK; const tw = Math.sin(t * 5) * 0.25;
  const tail = () => { g.beginPath(); g.moveTo(-d.x * 0.4 + wig, 0.45); g.quadraticCurveTo(-d.x * 0.9 + (d.x ? 0 : 0.5), 0.3, -d.x * 0.85 + (d.x ? 0 : 0.8) + tw * 0.4, -0.35 + tw); g.stroke(); };
  g.lineWidth = 0.34; tail(); g.lineWidth = 0.2; g.strokeStyle = C.mask ?? C.fur; tail();
  g.fillStyle = C.fur; g.strokeStyle = INK; g.lineWidth = 0.09;
  if (k.state === 'sleep') {
    g.beginPath(); g.ellipse(0, 0.35, 0.85, 0.48 + Math.sin(t * 2) * 0.03, 0, 0, 7); g.stroke(); g.fill();
    g.strokeStyle = C.dark; for (const q of [-0.1, 0.2, 0.5]) { g.beginPath(); g.moveTo(q, -0.02); g.lineTo(q + 0.06, 0.3); g.stroke(); }
    g.save(); g.translate(-0.35, 0.22); g.scale(0.8, 0.8); head(g, k.kind, true, 0, 0); g.restore();
    g.fillStyle = '#fff'; g.font = '900 0.6px system-ui'; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2); g.fillText('z', 0.4, -0.35); g.fillText('Z', 0.7, -0.7); g.restore(); return;
  }
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.3, 0.72 + step * s * 0.08, 0.17, 0.14, 0, 0, 7); g.stroke(); g.fill(); }
  g.beginPath(); g.ellipse(wig, 0.4 + low, 0.52, 0.42, 0, 0, 7); g.stroke(); g.fill();
  if (k.kind === 'ginger' || k.kind === 'tabby') { g.strokeStyle = C.dark; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.5 + wig, 0.35); g.lineTo(s * 0.3 + wig, 0.42); g.stroke(); } }
  g.save(); g.translate(d.x * 0.12, -0.15 + low * 1.6 + step * 0.03 + (k.state === 'stretch' ? Math.sin(t * 20) * 0.05 : 0)); head(g, k.kind, k.state === 'wash' || k.state === 'rest', d.x, d.y); g.restore();
  if (k.state === 'wash') { g.fillStyle = C.fur; g.strokeStyle = INK; g.lineWidth = 0.09; g.beginPath(); g.ellipse(0.35, 0.2 + Math.sin(t * 9) * 0.14, 0.17, 0.24, 0.3, 0, 7); g.stroke(); g.fill(); }
  if (k.state === 'crouch' || k.state === 'stretch') { g.fillStyle = '#ffe04a'; g.strokeStyle = INK; g.lineWidth = 0.18; g.font = '900 1px system-ui'; g.textAlign = 'center'; g.strokeText('!', 0, -0.9); g.fillText('!', 0, -0.9); }
  g.restore();
}
