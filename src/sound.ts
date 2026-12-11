// Web Audio plumbing: every sound is synthesised, there are no audio files.
let ctx: AudioContext | null = null;
let master: GainNode;
export let fx: GainNode, music: GainNode;
let KEY = '', musicVol = 0.3;
let muted = false, musicOn = true;
let tick: ((t: number, step: number) => number) | null = null;   // schedules one step, returns its length in seconds
let timer = 0, next = 0, step = 0;

/** id: storage prefix. onStep(t, step) plays one step of music at time t and returns seconds until the next. */
export function setup(id: string, vol: number, onStep: (t: number, step: number) => number) {
  KEY = id; musicVol = vol; tick = onStep;
  muted = localStorage.getItem(`${KEY}.mute`) === '1';
  musicOn = localStorage.getItem(`${KEY}.music`) !== '0';
}
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ctx.destination);
    fx = ctx.createGain(); fx.gain.value = 0.8; fx.connect(master);
    music = ctx.createGain(); music.gain.value = musicOn ? musicVol : 0; music.connect(master);
    next = ctx.currentTime + 0.1;
    timer = window.setInterval(() => {
      if (!ctx || !tick || ctx.state !== 'running') return;
      if (next < ctx.currentTime - 0.5) next = ctx.currentTime + 0.05;
      while (next < ctx.currentTime + 0.25) next += tick(next, step++);
    }, 40);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
}
export const now = () => (ctx && !muted ? ctx.currentTime + 0.005 : null);
export const isMuted = () => muted;
export const isMusicOn = () => musicOn;
export function setMuted(on: boolean) { muted = on; localStorage.setItem(`${KEY}.mute`, on ? '1' : '0'); if (ctx) master.gain.setTargetAtTime(on ? 0 : 0.85, ctx.currentTime, 0.03); }
export function setMusic(on: boolean) { musicOn = on; localStorage.setItem(`${KEY}.music`, on ? '1' : '0'); if (ctx) music.gain.setTargetAtTime(on ? musicVol : 0, ctx.currentTime, 0.1); }
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

export function tone(bus: AudioNode, t: number, f: number, vol: number, dur: number, type: OscillatorType = 'sine', f2?: number, attack = 0.006) {
  if (!ctx) return;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + attack + dur + 0.05);
}
let noiseBuf: AudioBuffer | null = null;
export function noise(bus: AudioNode, t: number, vol: number, dur: number, freq: number, type: BiquadFilterType = 'bandpass') {
  if (!ctx) return;
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(bus); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
}
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) void ctx.suspend(); else void ctx.resume(); });
