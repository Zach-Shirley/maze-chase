import './style.css';
import { COLS, Game, PARTS, ROWS, SLOTS, WET, earned, offerParts, setBoard, at, cx, cy, squad, type CatKind, type Dir, type Level, type Part } from './engine';
import { HUES, drawBox, drawCat, drawDock, drawRobot, drawSock, paintHouse, room } from './art';
import { setMood, sfx } from './audio';
import { isMusicOn, isMuted, setMusic, setMuted, unlock } from './sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('scene'), g = cv.getContext('2d')!;
const KEY = 'maze-chase.save';
const LEVELS: Level[] = ['easy', 'normal', 'hard'];
interface Save { diff: Level; level: Record<Level, number>; best: Record<Level, number>; met: CatKind[]; learned: number; parts: Record<Level, Part[]> }
const save: Save = { diff: 'normal', level: { easy: 1, normal: 1, hard: 1 }, best: { easy: 0, normal: 0, hard: 0 }, met: [], learned: 0, parts: { easy: [], normal: [], hard: [] } };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* a broken save starts fresh */ }
if (!LEVELS.includes(save.diff)) save.diff = 'normal';
save.parts = Object.fromEntries(LEVELS.map(d => [d, (Array.isArray(save.parts?.[d]) ? save.parts[d] : []).filter(p => PARTS.some(q => q.id === p))])) as Save['parts'];
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

setBoard(innerWidth > innerHeight);
let game = new Game('easy', 1, 7);
let state: 'menu' | 'play' | 'pick' | 'paused' | 'over' = 'menu';
let W = 0, H = 0, S = 40, ox = 0, oy = 0, dpr = 1, clock = 0, shake = 0, shown = 0;
let back: HTMLCanvasElement | null = null;
let house: HTMLCanvasElement | null = null, painted = '';
const pops: { x: number; y: number; text: string; t: number; hue?: string }[] = [];
const bits: { x: number; y: number; vx: number; vy: number; t: number; color: string; r: number }[] = [];
const coarse = matchMedia('(pointer: coarse)').matches;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  const top = 58, side = W > H, bottom = side ? 14 : 98, wide = side ? W - 300 : W - 12;
  S = Math.floor(Math.min(wide / COLS, (H - top - bottom) / ROWS));
  ox = Math.round((W - S * COLS) / 2); oy = Math.round(top + Math.max(0, (H - top - bottom - S * ROWS) / 2));
  painted = ''; wallpaper();
  document.body.classList.toggle('side', side);
}
addEventListener('resize', resize); resize();

function paint() {
  const tag = `${COLS}/${game.level}/${S}/${dpr}`;
  if (painted === tag) return;
  painted = tag;
  house = document.createElement('canvas'); const m = S;
  house.width = (S * COLS + m * 2) * dpr; house.height = (S * ROWS + m * 2) * dpr;
  const q = house.getContext('2d')!; q.scale(dpr, dpr); q.translate(m, m);
  paintHouse(q, game, S);
}
function wallpaper() {
  back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
  const g = back.getContext('2d')!; g.scale(dpr, dpr);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2b2150'); sky.addColorStop(1, '#171029'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.035)';   // paw-print wallpaper
  for (let y = 0; y * 110 < H + 80; y++) for (let x = 0; x * 120 < W + 80; x++) { const px = x * 120 + (y % 2) * 60, py = y * 110; g.beginPath(); g.ellipse(px, py + 8, 13, 10, 0, 0, 7); for (const k of [-15, -5, 5, 15]) { const ky = py - 9 + Math.abs(k) * 0.3; g.moveTo(px + k + 4.5, ky); g.arc(px + k, ky, 4.5, 0, 7); } g.fill(); }
}
const mid = (v: number) => (v + 0.5) * S;
function draw() {
  paint();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (back) g.drawImage(back, 0, 0, W, H);
  g.save(); g.translate(ox + (Math.random() - 0.5) * shake * 10, oy + (Math.random() - 0.5) * shake * 10);
  if (house) g.drawImage(house, -S, -S, S * COLS + S * 2, S * ROWS + S * 2);
  drawDock(g, S, game.dockOpen, clock);
  for (const [c, dry] of game.wet) if (dry > game.t) {      // the wet trail
    const x = mid(cx(c)), y = mid(cy(c)); g.globalAlpha = Math.min(1, (dry - game.t) / WET * 1.6); g.fillStyle = 'rgba(92,200,255,.5)'; g.beginPath(); g.ellipse(x, y, S * 0.42, S * 0.36, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - S * 0.14, y - S * 0.12, S * 0.1, S * 0.05, -0.5, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  for (const s of game.socks) if (!s.got) {
    const x = mid(cx(s.c)), y = mid(cy(s.c)), match = s.hue === game.lastHue, bob = Math.sin(clock * (match ? 8 : 3) + s.c) * S * (match ? 0.07 : 0.03);
    if (match) { g.fillStyle = `rgba(255,255,255,${0.35 + 0.2 * Math.sin(clock * 8)})`; g.beginPath(); g.arc(x, y, S * 0.38, 0, 7); g.fill(); }
    drawSock(g, x, y + bob, S * 0.25, s.hue);
  }
  for (const c of game.boxes) drawBox(g, mid(cx(c)), mid(cy(c)), S * 0.33, true, true);
  const r = at(game.robot), caught = game.phase === 'caught' || game.phase === 'over';
  drawRobot(g, mid(r.x), mid(r.y), S * 0.34, game.robot.dir, clock, game.robot.moving && state === 'play', caught, game.parts, game.bumper);
  if (game.phase === 'clear') sparkle(mid(r.x), mid(r.y));
  for (const k of [...game.cats].sort((a, b) => at(a).y - at(b).y)) {
    const q = at(k); let x = mid(q.x), y = mid(q.y);
    if (caught && Math.hypot(q.x - r.x, q.y - r.y) < 0.55) { x = mid(r.x) + Math.sin(clock * 12) * S * 0.06; y = mid(r.y) - S * 0.28; }   // the cat hops on for a ride
    drawCat(g, k, x, y, S * 0.38, clock + k.home);
  }
  for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / 0.7); g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const p of pops) {
    g.globalAlpha = Math.max(0, Math.min(1, 2 - p.t * 2)); g.font = `900 ${Math.max(15, S * 0.36)}px ui-rounded, system-ui, sans-serif`;
    const x = Math.max(50, Math.min(S * COLS - 50, mid(p.x))), y = mid(p.y) - S * 0.3 - p.t * S * 0.8;
    g.lineWidth = 5; g.strokeStyle = 'rgba(25,12,40,.85)'; g.strokeText(p.text, x, y); g.fillStyle = p.hue ?? '#fff'; g.fillText(p.text, x, y);
  }
  g.globalAlpha = 1; g.restore();
}
function burst(x: number, y: number, color: string, n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = S * (1 + Math.random() * 2.5); bits.push({ x: mid(x), y: mid(y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, color, r: 2 + Math.random() * S * 0.06 }); } }
function sparkle(x: number, y: number) { if (bits.length < 60) bits.push({ x: x + (Math.random() - 0.5) * S * 1.6, y: y + (Math.random() - 0.5) * S * 1.6, vx: 0, vy: -S, t: 0, color: HUES[(Math.random() * 5) | 0], r: 3 }); }

// ---------- loop ----------
let last = performance.now(), acc = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  if (state !== 'paused') {
    clock += dt;
    shake = Math.max(0, shake - dt * 2.5);
    for (const p of pops) p.t += dt;
    while (pops.length && pops[0].t > 1) pops.shift();
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.95; b.vy *= 0.95; }
    while (bits.length && bits[0].t > 0.7) bits.shift();
  }
  if (state === 'play') {
    acc += dt;
    while (acc >= 1 / 120) { acc -= 1 / 120; game.step(1 / 120); }
    events(); hud(); hints();
    const me = at(game.robot); let near = 9;
    for (const k of game.cats) if (k.state === 'walk' || k.state === 'dash') { const q = at(k); near = Math.min(near, Math.hypot(q.x - me.x, q.y - me.y)); }
    setMood(Math.max(0, Math.min(1, (4 - near) / 3)));
  }
  draw();
}
const CAT_INFO: Record<CatKind, [string, string]> = { ginger: ['Marmalade', 'follows you everywhere'], tabby: ['Biscuit', 'naps until you roll past'], siamese: ['Duchess', 'guards the nearest sock'], black: ['Shadow', 'pounces when it sees you'] };
function intro() {
  const fresh = squad(game.level, game.diff).find(k => !save.met.includes(k));
  if (fresh) { save.met.push(fresh); store(); if (game.level > 1) game.timer = 2.4; }
  banner(`Level ${game.level}`, fresh ? `${CAT_INFO[fresh][0]} the cat ${CAT_INFO[fresh][1]}` : room(game.level).name);
}
function events() {
  for (const e of game.drain()) switch (e.type) {
    case 'sock': sfx(e.pair ? 'pair' : 'sock'); burst(e.x, e.y, HUES[e.hue], e.pair ? 16 : 7); pops.push({ x: e.x, y: e.y, text: e.pair ? 'Pair! +50' : '+10', t: 0, hue: e.pair ? HUES[e.hue] : undefined }); break;
    case 'newbox': { const r = at(game.robot); pops.push({ x: r.x, y: r.y + 0.8, text: '+1 📦', t: -0.2 }); pulse(); break; }
    case 'drop': sfx('drop'); save.learned |= 2; store(); break;
    case 'nobox': sfx('nobox'); pulse(); break;
    case 'pickup': sfx('pickup'); pulse(); break;
    case 'boxed': sfx('boxed'); burst(e.x, e.y, '#e3b275', 10); pops.push({ x: e.x, y: e.y, text: 'Boxed! +50', t: 0, hue: '#ffd98a' }); break;
    case 'bumped': sfx('pickup'); shake = 0.4; burst(e.x, e.y, '#ff5a4a', 14); pops.push({ x: e.x, y: e.y, text: 'Boing!', t: 0, hue: '#ffd98a' }); break;
    case 'out': sfx('out'); burst(cx(e.c), cy(e.c), '#cf9450', 12); break;
    case 'wake': sfx('wake'); break;
    case 'crouch': sfx('crouch'); break;
    case 'dock': sfx('dock'); banner('All socks found!', 'Back to the glowing dock'); break;
    case 'caught': sfx('caught'); shake = 1; banner(`${CAT_INFO[e.kind][0]} hopped on!`, game.lives ? `${game.lives} ${game.lives === 1 ? 'life' : 'lives'} left` : ''); break;
    case 'clear': sfx('clear'); banner('All tidy!', `Level bonus +${e.bonus}`); save.learned |= 4; record(game.level + 1); break;
    case 'life': sfx('life'); pops.push({ x: 3, y: 9, text: 'Extra life!', t: -0.8, hue: '#ff9fae' }); break;
    case 'over': over(); break;
  }
  if (state === 'play' && game.level !== shown) { if (game.parts.size < earned(game.level)) pick(); else { shown = game.level; intro(); } }
}
/** Between levels: choose one of three parts for the robot. */
function pick() {
  state = 'pick';
  const n = game.parts.size, all = PARTS.filter(p => game.parts.has(p.id));
  $('pick-slots').innerHTML = SLOTS.map((_, i) => `<i class="${i === n ? 'next' : ''}">${all[i]?.icon ?? ''}</i>`).join('');
  $('pick-cards').innerHTML = '';
  for (const id of offerParts(game.parts, Math.random)) {
    const p = PARTS.find(q => q.id === id)!, b = document.createElement('button');
    b.type = 'button'; b.className = 'part'; b.innerHTML = `<i>${p.icon}</i><b>${p.name}</b><span>${p.does}</span>`;
    b.addEventListener('click', () => { unlock(); sfx('life'); game.parts.add(id); save.parts[save.diff] = [...game.parts]; store(); fitted(); state = 'play'; show(null); last = performance.now(); if (game.parts.size < earned(game.level)) pick(); });
    $('pick-cards').append(b);
  }
  $('hint').hidden = true; show('pick');
}
/** the parts you have, beside the box button */
function fitted() { $('parts').innerHTML = PARTS.filter(p => game.parts.has(p.id)).map(p => `<i title="${p.name}: ${p.does}">${p.icon}</i>`).join(''); $('parts').hidden = !game.parts.size;
  $('fitted').innerHTML = PARTS.filter(p => game.parts.has(p.id)).map(p => `<li>${p.icon} <b>${p.name}</b>: ${p.does.toLowerCase()}</li>`).join(''); }
function record(level: number) {
  const d = game.diff;
  save.level[d] = Math.max(save.level[d], level); save.best[d] = Math.max(save.best[d], game.score); store();
}
function pulse() { const b = $('box'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
let hudTag = '';
function hud() {
  const tag = [game.lives, game.score, game.left, game.charges, game.dockOpen, game.level].join();
  if (tag === hudTag) return; hudTag = tag;
  $('lives').textContent = '❤'.repeat(Math.max(0, game.lives)) + '♡'.repeat(Math.max(0, 3 - game.lives));
  $('score').textContent = String(game.score); $('socks').textContent = game.dockOpen ? 'Dock!' : String(game.left);
  $('charges').textContent = String(game.charges); $('box').classList.toggle('none', !game.charges);
}
function hints() {
  let text = '';
  if (game.level === 1 && game.phase === 'play' && !(save.learned & 4)) {
    if (!(save.learned & 1)) { text = coarse ? 'Swipe to roll. Pick up every sock!' : 'Arrow keys to roll. Pick up every sock!'; if (game.sockCount >= 2) { save.learned |= 1; store(); } }
    else if (!(save.learned & 2)) text = coarse ? 'Cat behind you? Tap 📦. Cats can’t resist a box!' : 'Cat behind you? Press Space. Cats can’t resist a box!';
  }
  const h = $('hint'); if (h.textContent !== text) h.textContent = text; h.hidden = !text;
}
function banner(text: string, small = '') { const b = $('banner'); b.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); } b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

let bestBefore = 0;
function start(level: number) {
  bestBefore = save.best[save.diff];
  setBoard(innerWidth > innerHeight); resize();
  game = new Game(save.diff, level);
  if (level < 2) save.parts[save.diff] = [];      // a fresh start: the robot is plain again
  for (const id of save.parts[save.diff].slice(0, earned(level))) game.parts.add(id);
  fitted(); shown = 0; painted = ''; hudTag = ''; acc = 0; pops.length = bits.length = 0;
  state = 'play'; show(null); $('hud').hidden = false; $('pad').hidden = false; hud();
}
function over() {
  state = 'over'; sfx('over');
  const was = bestBefore, best = game.score > was;
  record(game.level);
  $('end-score').textContent = String(game.score);
  $('end-text').textContent = `Reached level ${game.level}. ${best ? (was ? `New best score! It was ${was}.` : '') : `Your best is ${was}.`}`;
  $('again').textContent = `Try level ${game.level} again`;
  $('hint').hidden = true; show('end');
}
function pause() { if (state !== 'play') return; state = 'paused'; record(game.level); show('paused'); }   // a run you quit still counts
function resume() { if (state !== 'paused') return; state = 'play'; show(null); last = performance.now(); }
const OVER = ['pick', 'menu', 'how', 'paused', 'end'];
function show(id: string | null) { for (const o of OVER) $(o).hidden = o !== id; (document.activeElement as HTMLElement | null)?.blur(); sync(); }
function menu() { state = 'menu'; $('hud').hidden = true; $('pad').hidden = true; $('hint').hidden = true; setBoard(innerWidth > innerHeight); resize(); game = new Game('easy', 1, 7); painted = ''; show('menu'); }
function sync() {
  for (const d of LEVELS) $(`d-${d}`).setAttribute('aria-pressed', String(save.diff === d));
  const l = save.level[save.diff], b = save.best[save.diff];
  $('play').textContent = l > 1 ? `Play level ${l}` : 'Play'; $('fresh').hidden = l < 2;
  $('records').textContent = b ? `Best score ${b}` : '';
  for (const id of ['mute', 'mute2', 'mute3']) { $(id).textContent = id === 'mute' ? (isMuted() ? '🔇' : '🔊') : isMuted() ? '🔇 Sound off' : '🔊 Sound on'; $(id).setAttribute('aria-pressed', String(!isMuted())); }
  for (const id of ['music', 'music3']) { $(id).textContent = isMusicOn() ? '♪ Music on' : '♪ Music off'; $(id).setAttribute('aria-pressed', String(isMusicOn())); }
}
const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play', () => start(save.level[save.diff])); click('fresh', () => start(1));
for (const d of LEVELS) click(`d-${d}`, () => { save.diff = d; store(); sync(); });
click('how-btn', () => show('how')); click('how-close', menu);
click('pause', pause); click('resume', resume); click('restart', () => start(game.level)); click('quit', menu);
click('again', () => start(game.level)); click('end-menu', menu);
for (const id of ['mute', 'mute2', 'mute3']) click(id, () => { setMuted(!isMuted()); sync(); if (id === 'mute') $(id).blur(); });
for (const id of ['music', 'music3']) click(id, () => { setMusic(!isMusicOn()); sync(); });

const KEYS: Record<string, Dir> = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 };
addEventListener('keydown', e => {
  unlock(); const k = e.key.toLowerCase();
  if (state === 'play') {
    if (k in KEYS) { e.preventDefault(); game.want = KEYS[k]; return; }
    if (k === ' ') { e.preventDefault(); if (!e.repeat) game.dropBox(); return; }
  }
  if (e.repeat) return;
  if (k === 'enter' && document.activeElement === document.body) { if (state === 'over') { e.preventDefault(); $('again').click(); } else if (state === 'menu' && !$('menu').hidden) { e.preventDefault(); $('play').click(); } }
  if (k === 'm') { setMuted(!isMuted()); sync(); }
  if (k === 'p' || k === 'escape') { if (state === 'play') pause(); else if (state === 'paused') resume(); else if (k === 'escape' && state !== 'pick') menu(); }
  if (state === 'pick' && '123'.includes(k)) ($('pick-cards').children[+k - 1] as HTMLElement | undefined)?.click();
});
$('box').addEventListener('pointerdown', e => { e.preventDefault(); unlock(); if (state === 'play') game.dropBox(); });
// swipe anywhere to steer; keep sliding to turn again
let from: { id: number; x: number; y: number } | null = null;
cv.addEventListener('pointerdown', e => { unlock(); from = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => {
  if (!from || e.pointerId !== from.id || state !== 'play') return;
  const dx = e.clientX - from.x, dy = e.clientY - from.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  game.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  from.x = e.clientX; from.y = e.clientY;
});
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (from && (e as PointerEvent).pointerId === from.id) from = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => pause());   // clicking into another window pauses too
addEventListener('contextmenu', e => e.preventDefault());

menu(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
(window as unknown as Record<string, unknown>).__maze = { get game() { return game; }, get state() { return state; }, start, save };
