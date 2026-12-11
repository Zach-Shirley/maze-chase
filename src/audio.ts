import { fx, isMuted, mtof, music, noise, now, setup, tone } from './sound';

// Music: an original tiptoe tune in D minor, plucked like pizzicato strings. It hurries when a cat is close.
const ROOT = [38, 38, 34, 36, 38, 43, 45, 45];
const BASS = [0, -1, -1, 7, -1, -1, 12, -1];
const MINOR = [0, 3, 7], TUNE = [
  [74, -1, 77, -1, 76, 74, -1, -1], [69, -1, -1, 72, -1, 70, 69, -1], [70, -1, 74, -1, 77, -1, 74, -1], [72, -1, -1, 76, 74, -1, 72, -1],
  [74, -1, 77, -1, 81, -1, 79, 77], [79, -1, -1, 74, -1, 70, -1, -1], [73, -1, 76, -1, 79, -1, 76, 73], [69, -1, 69, -1, 73, -1, -1, -1],
];
let mood = 0;
export const setMood = (m: number) => { mood = m; };
setup('maze-chase', 0.34, (t, s) => {
  const bar = Math.floor(s / 8) % 8, pos = s % 8, round = Math.floor(s / 64) % 3, root = ROOT[bar];
  if (BASS[pos] >= 0) tone(music, t, mtof(root + BASS[pos]), 0.2, 0.22, 'triangle');
  if (pos % 4 === 2) for (const k of MINOR) tone(music, t, mtof(root + 24 + (bar === 2 || bar === 3 || bar >= 6 ? (k === 3 ? 4 : k) : k)), 0.035, 0.09, 'triangle');
  const n = TUNE[bar][pos];
  if (n > 0 && round > 0) { tone(music, t, mtof(n), 0.09, 0.16, 'triangle'); tone(music, t, mtof(n + 12), 0.02, 0.08, 'square'); }
  noise(music, t, pos % 2 ? 0.018 : 0.035, 0.03, 6500, 'highpass');
  return (pos % 2 ? 0.17 : 0.23) * (1 - 0.18 * mood);
});

export type Sfx = 'sock' | 'pair' | 'drop' | 'nobox' | 'pickup' | 'boxed' | 'out' | 'wake' | 'crouch' | 'caught' | 'dock' | 'clear' | 'life' | 'click' | 'over';
let run = 0;
const meow = (t: number, f: number, dur: number, vol: number) => { tone(fx, t, f, vol, dur * 0.45, 'sawtooth', f * 1.6, 0.04); tone(fx, t + dur * 0.4, f * 1.6, vol, dur * 0.6, 'sawtooth', f * 0.8, 0.02); };
export function sfx(k: Sfx) {
  const t = now(); if (t === null || isMuted()) return;
  const seq = (ms: number[], gap: number, vol: number, dur: number, type: OscillatorType = 'triangle') => ms.forEach((m, i) => tone(fx, t + i * gap, mtof(m), vol, dur, type));
  switch (k) {
    case 'sock': noise(fx, t, 0.12, 0.12, 1800); tone(fx, t + 0.03, mtof(74 + [0, 2, 3, 5, 7][run++ % 5]), 0.12, 0.14, 'triangle'); break;
    case 'pair': noise(fx, t, 0.12, 0.12, 1800); seq([74, 78, 81, 86], 0.06, 0.13, 0.16); break;
    case 'drop': tone(fx, t, 190, 0.3, 0.12, 'triangle', 90); noise(fx, t, 0.2, 0.09, 700); break;
    case 'nobox': tone(fx, t, 130, 0.1, 0.12, 'square', 100); break;
    case 'pickup': seq([67, 74], 0.05, 0.12, 0.1); break;
    case 'boxed': noise(fx, t, 0.2, 0.15, 900); meow(t + 0.08, 520, 0.3, 0.06); seq([79, 83], 0.08, 0.1, 0.15); break;
    case 'out': noise(fx, t, 0.2, 0.2, 1300); break;
    case 'wake': meow(t, 380, 0.5, 0.06); break;
    case 'crouch': tone(fx, t, 700, 0.1, 0.1, 'square', 900); tone(fx, t + 0.14, 900, 0.1, 0.12, 'square', 1200); break;
    case 'caught': meow(t, 480, 0.6, 0.1); seq([69, 65, 62, 57], 0.12, 0.14, 0.2, 'square'); break;
    case 'dock': seq([74, 77, 81, 86], 0.09, 0.13, 0.25); break;
    case 'clear': seq([62, 69, 74, 78, 81, 86], 0.09, 0.14, 0.3); break;
    case 'life': seq([81, 86, 90], 0.08, 0.1, 0.25); break;
    case 'click': tone(fx, t, 700, 0.07, 0.05, 'triangle'); break;
    case 'over': seq([62, 61, 60, 57], 0.22, 0.14, 0.3); break;
  }
}
