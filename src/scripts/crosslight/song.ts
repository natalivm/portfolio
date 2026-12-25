/**
 * Crosslight's music and its chart, both made from a seed. Crosslight is an original rhythm level
 * written for this prototype: it stands in for the licensed songs in the menu, so nothing of theirs is
 * played or copied. The menu gives it a title (used only as the seed) and a tempo; `compose` plans a
 * piece of about 45 seconds, `render` plays it into a buffer, and `chart` lays targets on its beats.
 */
export const DIFFS = ['Easy', 'Normal', 'Hard', 'Expert', 'Expert+'];

export const rng = (str: string) => {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

type Part = 'intro' | 'verse' | 'drop' | 'break';
export type Song = {
  bpm: number;
  beat: number; // seconds
  bars: number;
  parts: Part[]; // one per four bars
  root: number; // midi
  chords: number[]; // scale steps, one per bar
  lead: (number | null)[]; // scale steps on sixteenths, two bars
  bass: number[]; // sixteenths, one bar: 0 rest, 1 low, 2 octave
  dur: number; // seconds, with the tail
};

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const note = (root: number, step: number) => root + 12 * Math.floor(step / 7) + MINOR[((step % 7) + 7) % 7];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export const compose = (title: string, bpm: number): Song => {
  const r = rng(`crosslight ${title}`);
  const beat = 60 / bpm;
  const n = Math.min(8, Math.max(5, Math.round(44 / (beat * 16))));
  const parts: Part[] = (
    { 5: ['intro', 'verse', 'drop', 'break', 'drop'], 6: ['intro', 'verse', 'drop', 'drop', 'break', 'drop'], 7: ['intro', 'verse', 'drop', 'drop', 'break', 'drop', 'drop'], 8: ['intro', 'verse', 'verse', 'drop', 'drop', 'break', 'drop', 'drop'] } as Record<number, Part[]>
  )[n];
  const chords = [[0, 5, 2, 6], [0, 3, 5, 4], [5, 6, 0, 0], [0, 6, 5, 6], [0, 2, 3, 5]][Math.floor(r() * 5)];
  // a motif over one bar, answered in the second: small steps, a leap now and then
  const lead: (number | null)[] = [];
  let at = 7 + Math.floor(r() * 3) * 2;
  const rhythm = [[0, 3, 6, 8, 11, 14], [0, 2, 6, 8, 10, 14], [0, 4, 6, 10, 12], [0, 3, 6, 10, 12, 14]][Math.floor(r() * 4)];
  for (let bar = 0; bar < 2; bar++) for (let s = 0; s < 16; s++) {
    if (!rhythm.includes(s) || (bar === 1 && s > 11 && r() < 0.4)) { lead.push(null); continue; }
    at += [-2, -1, 1, 2, r() < 0.2 ? 4 : -1][Math.floor(r() * 5)];
    if (at < 5) at += 4;
    if (at > 14) at -= 5;
    lead.push(at);
  }
  const bass = [[1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 2, 0], [0, 0, 1, 0, 0, 0, 1, 2, 0, 0, 1, 0, 0, 0, 1, 2], [1, 0, 1, 1, 0, 1, 2, 0, 1, 0, 1, 1, 0, 1, 2, 0]][Math.floor(r() * 3)];
  const bars = n * 4;
  return { bpm, beat, bars, parts, root: 45 + Math.floor(r() * 7), chords, lead, bass, dur: bars * 4 * beat + 1.6 };
};

const RATE = 44100, TAIL = 1.9; // seconds a stretch rings on, over the next
type Raw = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];

/**
 * Plays the piece into a buffer, faster than real time. It is played two bars at a time, a few stretches
 * at once, and a stretch that comes back is played only once; then they are laid end to end, tails and all.
 */
export const render = async (s: Song): Promise<AudioBuffer> => {
  const r = rng(`noise ${s.root}${s.bpm}`);
  const fill = (n: number, f: (i: number) => number): Raw => { const a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) { a[i] = f(i); b[i] = f(i); } return [a, b]; };
  const noise = fill(RATE * 2, () => r() * 2 - 1)[0];
  const len = Math.round(RATE * 1.6);
  const hall = fill(len, (i) => (r() * 2 - 1) * (1 - i / len) ** 3);
  const jobs = new Map<string, { part: Part | 'end'; from: number; rise: boolean; at: number[] }>();
  const two = s.beat * 8;
  s.parts.forEach((part, p) => {
    for (const from of [0, 2]) {
      const rise = from === 2 && s.parts[p + 1] === 'drop';
      const k = `${part}${from}${rise}`;
      const at = (p * 2 + from / 2) * two;
      if (jobs.has(k)) jobs.get(k)!.at.push(at); else jobs.set(k, { part, from, rise, at: [at] });
    }
  });
  jobs.set('end', { part: 'end', from: 0, rise: false, at: [s.parts.length * 2 * two] });
  const out = new AudioBuffer({ numberOfChannels: 2, length: Math.ceil(s.dur * RATE), sampleRate: RATE });
  const queue = [...jobs.values()];
  const worker = async () => {
    for (let j = queue.shift(); j; j = queue.shift()) {
      const b = await stretch(s, j.part, j.from, j.rise, noise, hall);
      for (const ch of [0, 1]) {
        const to = out.getChannelData(ch), d = b.getChannelData(ch);
        for (const at of j.at) { const o = Math.round(at * RATE), n = Math.min(d.length, to.length - o); for (let i = 0; i < n; i++) to[o + i] += d[i]; }
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return out;
};

const stretch = (s: Song, part: Part | 'end', from: number, rise: boolean, white: Float32Array<ArrayBuffer>, room: Raw): Promise<AudioBuffer> => {
  const c = new OfflineAudioContext(2, Math.ceil(((part === 'end' ? 0 : s.beat * 8) + TAIL) * RATE), RATE);
  const noise = c.createBuffer(1, white.length, RATE);
  noise.copyToChannel(white, 0);
  const out = c.createGain(); out.gain.value = 0.62;
  out.connect(c.destination);
  const drums = c.createGain(); drums.connect(out);
  const music = c.createGain(); music.connect(out); // ducks under the kick
  // a hall, made of fading noise
  const hall = c.createConvolver();
  const ir = c.createBuffer(2, room[0].length, RATE);
  ir.copyToChannel(room[0], 0); ir.copyToChannel(room[1], 1);
  hall.buffer = ir;
  const wet = c.createGain(); wet.gain.value = 0.3;
  hall.connect(wet).connect(music);
  const echo = c.createDelay(1); echo.delayTime.value = s.beat * 0.75;
  const fb = c.createGain(); fb.gain.value = 0.34;
  echo.connect(fb).connect(echo); echo.connect(hall); echo.connect(music);

  const env = (g: GainNode, t: number, a: number, peak: number, d: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const osc = (type: OscillatorType, f: number, t: number, len: number, to: AudioNode, det = 0) => {
    const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
    o.connect(to); o.start(t); o.stop(t + len); return o;
  };
  const hiss = (t: number, len: number, type: BiquadFilterType, f: number, peak: number, to: AudioNode = drums) => {
    const b = c.createBufferSource(); b.buffer = noise; b.loop = true;
    const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f;
    const g = c.createGain(); env(g, t, 0.001, peak, len);
    b.connect(q).connect(g).connect(to); b.start(t, (t * 7.3) % 1.9); b.stop(t + len + 0.05);
    return q;
  };
  const kick = (t: number) => {
    const g = c.createGain(); env(g, t, 0.002, 1, 0.28); g.connect(drums);
    const o = osc('sine', 150, t, 0.34, g); o.frequency.exponentialRampToValueAtTime(43, t + 0.1);
    music.gain.setValueAtTime(0.32, t); music.gain.linearRampToValueAtTime(1, t + s.beat * 0.55);
  };
  const clap = (t: number) => { hiss(t, 0.16, 'bandpass', 1750, 0.6); hiss(t + 0.012, 0.2, 'highpass', 3200, 0.22); };

  const six = s.beat / 4;
  if (part === 'end') {
    kick(0); hiss(0, 1.4, 'highpass', 4200, 0.28);
    const g = c.createGain(); env(g, 0, 0.004, 0.2, 1.4); g.connect(music); g.connect(hall);
    for (const step of [0, 2, 4, 7]) osc('sawtooth', hz(note(s.root, step)), 0, 1.5, g, step);
  } else {
    const loud = part === 'drop';
    for (let bar = from; bar < from + 2; bar++) {
      const b0 = (bar - from) * s.beat * 4;
      const ch = s.chords[bar];
      const last = bar === 3 && rise; // the bar before a drop empties and rises
      // chords
      const pad = c.createGain(); const pf = c.createBiquadFilter(); pf.type = 'lowpass';
      pf.frequency.setValueAtTime(part === 'intro' ? 420 + bar * 180 : loud ? 2600 : 900, b0);
      if (last) pf.frequency.exponentialRampToValueAtTime(5200, b0 + s.beat * 4);
      pad.gain.setValueAtTime(0.0001, b0); pad.gain.linearRampToValueAtTime(loud ? 0.07 : 0.055, b0 + 0.05);
      pad.gain.setValueAtTime(loud ? 0.07 : 0.055, b0 + s.beat * 3.8); pad.gain.linearRampToValueAtTime(0.0001, b0 + s.beat * 4);
      pf.connect(pad); pad.connect(music); pad.connect(hall);
      for (const step of [0, 2, 4, 6]) for (const d of [-11, 9]) osc('sawtooth', hz(note(s.root + 12, ch + step)), b0, s.beat * 4, pf, d + step);
      for (let i = 0; i < 16; i++) {
        const t = b0 + i * six;
        if (i % 4 === 0 && part !== 'break' && !last && !(part === 'intro' && bar < 2)) kick(t);
        if (i % 8 === 4 && (loud || part === 'verse') && !last) clap(t);
        if (last && (i < 8 ? i % 2 === 0 : true)) hiss(t, 0.07, 'bandpass', 1300 + i * 130, 0.12 + i * 0.018);
        if (loud ? i % 2 === 0 : part === 'verse' && i % 4 === 2) hiss(t, i % 4 === 2 ? 0.1 : 0.035, 'highpass', 8200, i % 4 === 2 ? 0.2 : 0.09);
        // bass
        if (s.bass[i] && part !== 'intro' && part !== 'break' && !last) {
          const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7;
          f.frequency.setValueAtTime(loud ? 1300 : 600, t); f.frequency.exponentialRampToValueAtTime(130, t + six * 1.7);
          const g = c.createGain(); env(g, t, 0.004, 0.34, six * 1.9); f.connect(g).connect(music);
          const m = hz(note(s.root - 12, ch) + (s.bass[i] === 2 ? 12 : 0));
          osc('sawtooth', m, t, six * 2.2, f, -6); osc('square', m, t, six * 2.2, f, 6);
        }
        // the tune: a bell in quiet parts, a bright double saw in the drops
        const step = s.lead[(bar % 2) * 16 + i];
        if (step !== null && (loud || part === 'break' || (part === 'verse' && bar > 1))) {
          const g = c.createGain(); env(g, t, 0.004, loud ? 0.11 : 0.12, loud ? six * 3 : six * 7);
          g.connect(music); g.connect(echo);
          const f = hz(note(s.root + 12, step));
          if (loud) { osc('sawtooth', f, t, six * 3.4, g, -8); osc('sawtooth', f, t, six * 3.4, g, 8); }
          else { osc('sine', f, t, six * 8, g); osc('sine', f * 3, t, six * 2, g, 4); }
        }
        // a quiet arpeggio that carries the opening
        if (part !== 'drop' && !last) {
          const g = c.createGain(); env(g, t, 0.003, 0.035, six * 1.4); g.connect(music); g.connect(echo);
          osc('triangle', hz(note(s.root + 24, ch + [0, 2, 4, 7][i % 4])), t, six * 1.6, g);
        }
      }
      if (last) hiss(b0, s.beat * 4, 'bandpass', 500, 0.16, music).frequency.exponentialRampToValueAtTime(7000, b0 + s.beat * 4);
      if (loud && bar === 0) hiss(b0, 1.5, 'highpass', 4600, 0.26);
    }
  }
  return c.startRendering();
};

export type Mark = {
  t: number;
  hand: 0 | 1; // 0 left, 1 right
  x: number; // column 0 to 3
  y: number; // row 0 to 2
  a: number | null; // the way to sweep, in radians; null is any way
  pair?: boolean;
};
export type Hazard = { t: number; x: number; y: number };
export type Sheet = { t: number; len: number; x: number };
export type Chart = { marks: Mark[]; knots: Hazard[]; sheets: Sheet[]; turn: number };

/** Lays the targets. Sweeps alternate down and up, whichever hand they are for, so one pointer can play it all. */
export const chart = (s: Song, diff: number, o: { mode: string; knots: boolean; sheets: boolean; title: string }): Chart => {
  const r = rng(`${o.title}${diff}${o.mode}`);
  const gap = [0.95, 0.66, 0.5, 0.37, 0.26][diff];
  const marks: Mark[] = [], knots: Hazard[] = [], sheets: Sheet[] = [];
  let prev = -9, down = true, run = 0, hand: 0 | 1 = 0, px = 1;
  const UP = Math.PI / 2;
  s.parts.forEach((part, p) => {
    for (let bar = 0; bar < 4; bar++) for (let i = 0; i < 16; i += diff === 4 ? 1 : 2) {
      if (part === 'intro' && bar === 0) continue;
      const t = ((p * 4 + bar) * 16 + i) * (s.beat / 4);
      if (t - prev < gap - 0.001) continue;
      const tune = s.lead[(bar % 2) * 16 + i] !== null ? 0.35 : 0;
      const want = (i % 4 === 0 ? 0.7 : i % 2 === 0 ? 0.15 : -0.25) + tune + { intro: -0.1, verse: 0.05, drop: 0.3, break: -0.15 }[part];
      if (want + r() * 0.35 < 0.72) {
        if (o.knots && diff > 0 && i % 4 === 2 && r() < 0.2 && t > 4) knots.push({ t, x: hand ? 0 : 3, y: Math.floor(r() * 3) });
        continue;
      }
      if (t - prev > 1.4) down = true;
      const both = o.mode !== 'One Saber' && i % 8 === 0 && diff > 0 && r() < (part === 'drop' ? 0.3 : 0.12);
      if (run-- <= 0) { hand = hand ? 0 : 1; run = r() < 0.7 ? 1 : 0; }
      if (o.mode === 'One Saber') hand = 1;
      const tilt = diff > 1 && r() < 0.42 ? (r() < 0.5 ? -1 : 1) * (Math.PI / 4) : 0;
      let a: number | null = (down ? -UP : UP) + (both ? 0 : tilt);
      if (diff > 1 && !both && part === 'drop' && r() < 0.14) a = down ? 0 : Math.PI;
      if (o.mode === 'No Arrows') a = null;
      const y = down ? (r() < 0.7 ? 0 : 1) : r() < 0.6 ? 2 : 1;
      const free = o.mode === 'One Saber' ? [0, 1, 2, 3] : hand ? [2, 3] : [0, 1];
      const near = free.filter((x) => Math.abs(x - px) < 3);
      const x = both ? 1 : near[Math.floor(r() * near.length)] ?? free[0];
      if (both) marks.push({ t, hand: 0, x: 1, y, a, pair: true }, { t, hand: 1, x: 2, y, a, pair: true });
      else marks.push({ t, hand, x, y, a });
      px = x; prev = t; down = !down;
    }
    if (o.sheets && diff > 0 && part !== 'intro') sheets.push({ t: (p * 4 + 1.5) * 4 * s.beat, len: s.beat * 3, x: r() < 0.5 ? -1.3 : 4.3 });
  });
  const end = s.bars * 4 * s.beat;
  const a = o.mode === 'No Arrows' ? null : -UP;
  if (o.mode !== 'One Saber') marks.push({ t: end, hand: 0, x: 1, y: 1, a, pair: true });
  marks.push({ t: end, hand: 1, x: 2, y: 1, a, pair: true });
  return { marks, knots: knots.filter((k) => !marks.some((m) => Math.abs(m.t - k.t) < 0.16)), sheets, turn: o.mode === '360°' ? 1.15 : o.mode === '90°' ? 0.5 : 0 };
};

export const multAt = (c: number) => (c < 2 ? 1 : c < 6 ? 2 : c < 14 ? 4 : 8);
/** The most n clean cuts can be worth: 115 each, times the multiplier as it climbs. */
export const most = (n: number) => { let v = 0; for (let i = 1; i <= n; i++) v += 115 * multAt(i); return v; };
export const rankOf = (q: number) => (q >= 0.9 ? 'SS' : q >= 0.8 ? 'S' : q >= 0.65 ? 'A' : q >= 0.5 ? 'B' : q >= 0.35 ? 'C' : q >= 0.2 ? 'D' : 'E');
