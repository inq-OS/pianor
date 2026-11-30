import { hash2, noise2 } from './paint/noise';
import type { Air } from './windField';

/**
 * Small lights that drift over a painted place and glow (modern-looking sparks and fireflies
 * with 1990s pixel art): a fire's sparks, the fireflies over the grass at dusk, the spray off the
 * rocks in a gust. Each is a mote: a whole fine pixel at its heart and a soft glow round it that the game lays on with
 * light (`PixelScene.motes`). Their courses follow the place's wind (`windField.ts`) and the laws a student knows: sparks
 * rise and slow and bend downwind, spray flies up and falls back. Pure, from the time and the day's seed, so the same
 * moment always looks the same; no dice are rolled while the game runs. Places are fine pixels of the picture.
 */
export interface Mote {
  x: number;
  y: number;
  /** How bright it is, 0 (gone) to 1. */
  glow: number;
  /** Its colour, 0xRRGGBB. */
  colour: number;
  /** How wide its glow is, in fine pixels; 0 for a sharp dot with no glow. */
  size: number;
  /** Which spark of a stream it is, when a mote has a streak (`trail`) that belongs to it. */
  id?: number;
  /** A dot of a hot spark's short streak, behind the spark itself. */
  trail?: boolean;
}

/** A colour between `a` and `b` (0xRRGGBB) at `u`, 0 to 1. */
function mix(a: number, b: number, u: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 0xff) * (1 - u) + ((b >> shift) & 0xff) * u);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** A spark's colour as it cools: white-hot, then yellow, orange and a dull red. */
const SPARK = [0xfff6c8, 0xffc04a, 0xff7a1e, 0xb83214] as const;

/** Where slot `k` of a stream of motes is in its life at `t` ms: its cycle, its age and its life (ms), or null between lives. */
function slot(k: number, t: number, every: number, life: [number, number], seed: number, salt: number): { c: number; age: number; life: number; born: number } | null {
  const period = every * (0.8 + 0.4 * hash2(k, seed, salt));
  const u = t + hash2(k, seed, salt + 1) * period;
  const c = Math.floor(u / period);
  const age = u - c * period - hash2(k, c + seed, salt + 2) * Math.max(0, period - life[1]);
  const span = life[0] + (life[1] - life[0]) * hash2(k, c + seed, salt + 3);
  if (age < 0 || age > span) return null;
  return { c, age, life: span, born: t - age };
}

/** The bed of coals sparks leave: its half width and half depth in fine pixels round the fire's middle (0 for a torch). */
export interface Bed {
  rx: number;
  ry: number;
}

/** How often, on average, the coals are stirred and a crowd of sparks goes up at once, in ms. */
const STIR_MS = 26_000;

/**
 * The sparks over a fire at `t` ms: they leave the coals all over their bed (`bed`), more when the fire flares (`heat`,
 * 0 to 1, as `flicker.ts` gives it), and swirl and dance up as the clouds do, never straight up from one point: the hot
 * air over the fire turns in slow eddies that every spark at that height shares, so they wheel and sway together like a
 * plume, and each spark spins round its own small eddy that widens as it climbs. They slow as they rise, some carried on
 * up into the sky, lean gently downwind, and cool from white to red until they go out. Now and then the coals are
 * stirred, as by a stick, and a crowd of sparks bursts up at once from one place in the bed. Sharp dots with no glow;
 * a young spark draws a short, dimmer streak under it (d314). `n` at most at once, besides a stir's crowd.
 */
export function sparksAt(t: number, fire: { x: number; y: number }, air: Air, heat: (t: number) => number, seed = 0, n = 36, bed: Bed = { rx: 0, ry: 0 }): Mote[] {
  const out: Mote[] = [];
  const colourAt = (v: number) => {
    const cool = Math.min(1, v) * (SPARK.length - 1), low = Math.min(SPARK.length - 2, Math.floor(cool));
    return mix(SPARK[low]!, SPARK[low + 1]!, cool - low);
  };
  // the eddies of the hot air, shared by every spark: how far the plume is carried sideways at height `up` at time `now`
  const plume = (up: number, now: number) =>
    (2 + 0.28 * up) * (noise2(up / 34 - now / 2600, now / 7000, 940 + seed) - 0.5) * 2 + (1 + 0.12 * up) * (noise2(up / 13 - now / 1100, now / 3000, 941 + seed) - 0.5);
  /** One spark's flight: `k` its number (and `c` its cycle), born at `born` at (`x0`, `y0`), with a push up of `rise`. */
  const fly = (k: number, c: number, born: number, age: number, life: number, x0: number, y0: number, rise: number, climb: number, spin: number) => {
    const push = air.way * (1 + 1.5 * air.wind) * (0.3 + 0.7 * air.gust(born, fire.x));
    const at = (ageAt: number): { x: number; y: number } => {
      const a = Math.max(0, ageAt) / 1000;
      const up = (rise * (1 - Math.exp(-0.8 * a))) / 0.8 + climb * a;
      // its own small eddy, an ellipse seen edge on: it spins round it, faster when young, wider as it climbs
      const turn = hash2(k, c + seed, 962) * 6.283 + spin * (a + 0.6 * (1 - Math.exp(-a)));
      const r = (0.8 + 0.1 * up) * (0.6 + 0.8 * hash2(k, c + seed, 963));
      return { x: x0 + push * a + plume(up, born + ageAt) + r * Math.cos(turn), y: y0 - 3 - up + 0.45 * r * Math.sin(turn) };
    };
    const p = at(age), u = age / life;
    const flick = 0.75 + 0.25 * Math.sin(age / 37 + k * 2.1);
    const glow = (1 - u) ** 0.8 * flick;
    out.push({ x: p.x, y: p.y, glow, colour: colourAt(u), size: 0, id: k });
    // while young and quick, a spark draws a short streak under it as the eye keeps it, dimmer and cooler (d314)
    if (age < 700) {
      const tail = at(age - 55);
      if (Math.hypot(p.x - tail.x, p.y - tail.y) > 1) out.push({ x: tail.x, y: tail.y, glow: glow * 0.45 * (1 - age / 700), colour: colourAt(u + 0.35), size: 0, id: k, trail: true });
    }
  };
  // a place in the bed, from two dice: more of the sparks from its hot middle than from its rim
  const inBed = (d1: number, d2: number) => {
    const r = Math.sqrt(d1) * 0.85, th = d2 * 6.283;
    return { x: fire.x + bed.rx * r * Math.cos(th), y: fire.y + bed.ry * r * Math.sin(th) };
  };
  for (let k = 0; k < n; k++) {
    const s = slot(k, t, 7000, [3800, 5600], seed, 951);
    if (!s) continue;
    // a spark is born only as often as the fire is hot
    if (hash2(k, s.c + seed, 955) > 0.35 + 0.65 * heat(s.born)) continue;
    // most die after a couple of seconds; about one in three is carried on up into the sky
    const high = hash2(k, s.c + seed, 959) < 0.3;
    const life = high ? s.life : 1500 + 1500 * hash2(k, s.c + seed, 960);
    if (s.age > life) continue;
    const from = inBed(hash2(k, s.c + seed, 957), hash2(k, s.c + seed, 964));
    const spin = (hash2(k, s.c + seed, 965) < 0.5 ? -1 : 1) * (2.5 + 4 * hash2(k, s.c + seed, 966));
    fly(k, s.c, s.born, s.age, life, from.x, from.y, 20 + 18 * hash2(k, s.c + seed, 956), high ? 7 + 6 * hash2(k, s.c + seed, 961) : 0, spin);
  }
  // the coals stirred: once in a while (a seeded moment in each stretch of time) a crowd bursts up from one place
  if (bed.rx > 0) {
    const crowd = 22;
    for (const w of [Math.floor(t / STIR_MS), Math.floor(t / STIR_MS) - 1]) {
      if (hash2(w, seed, 970) < 0.3) continue;
      const at = w * STIR_MS + hash2(w, seed, 971) * (STIR_MS - 6000);
      const where = inBed(hash2(w, seed, 972), hash2(w, seed, 973));
      for (let j = 0; j < crowd; j++) {
        const born = at + 500 * hash2(j, w + seed, 974) ** 2, age = t - born;
        const high = hash2(j, w + seed, 975) < 0.35;
        const life = high ? 4000 + 2000 * hash2(j, w + seed, 976) : 1400 + 1600 * hash2(j, w + seed, 977);
        if (age < 0 || age > life) continue;
        const spin = (hash2(j, w + seed, 978) < 0.5 ? -1 : 1) * (3 + 5 * hash2(j, w + seed, 979));
        // a stirred spark is thrown up harder, and out a little from where the stick went in
        const x0 = where.x + (hash2(j, w + seed, 980) - 0.5) * 10;
        fly(n + j + crowd * (w & 1), w, born, age, life, x0, where.y, 30 + 24 * hash2(j, w + seed, 981), high ? 8 + 6 * hash2(j, w + seed, 982) : 0, spin);
      }
    }
  }
  return out;
}

/** A firefly's cold green-yellow light. */
const FIREFLY = 0xd6ff72;

/**
 * Fireflies over the grass at `t` ms, `n` of them in `box`: each wanders on its own slow path, lights up softly now and
 * then and goes dark again, and some of the time stays dark.
 */
export function firefliesAt(t: number, box: { x: number; y: number; w: number; h: number }, n: number, seed = 0): Mote[] {
  const out: Mote[] = [];
  const spread = (v: number) => Math.max(0, Math.min(1, (v - 0.2) / 0.6));
  for (let k = 0; k < n; k++) {
    const beat = 2600 + 2400 * hash2(k, seed, 961);
    const u = t / beat + hash2(k, seed, 962);
    const c = Math.floor(u), f = u - c;
    // dark some beats; when lit, a soft swell and fade in the first part of the beat
    if (hash2(k, c + seed, 963) < 0.3 || f > 0.55) continue;
    const glow = Math.sin((Math.PI * f) / 0.55) ** 2;
    const x = box.x + box.w * spread(noise2(t / 7000 + k * 7.3, k, 964 + seed));
    const y = box.y + box.h * spread(noise2(t / 9000 + k * 3.1, k + 50, 965 + seed));
    out.push({ x, y, glow, colour: FIREFLY, size: 10 });
  }
  return out;
}

/** Spray's pale colour, a touch of the sea in it. */
const SPRAY = 0xe8f6ff;

/**
 * Spray off the rocks at `t` ms (`points`: where the surf breaks, fine pixels): in a gust strong enough, drops fly up off
 * a rock, downwind, and fall back as a thrown stone does. None in a calm; more and higher the harder it blows.
 */
export function sprayAt(t: number, points: readonly { x: number; y: number }[], air: Air, seed = 0, n = 16): Mote[] {
  const out: Mote[] = [];
  if (points.length === 0 || air.wind === 0) return out;
  for (let k = 0; k < n; k++) {
    const s = slot(k, t, 900, [450, 800], seed, 971);
    if (!s) continue;
    const from = points[Math.floor(hash2(k, s.c + seed, 975) * points.length)]!;
    const gust = air.gust(s.born, from.x);
    // only a gust throws spray, and a harder wind more often
    if (gust < 0.75 - 0.12 * air.wind || hash2(k, s.c + seed, 976) > air.wind / 3) continue;
    const a = s.age / 1000;
    const up = 18 + 14 * hash2(k, s.c + seed, 977) + 6 * air.wind;
    const x = from.x + air.way * (6 + 14 * gust) * a + (hash2(k, s.c + seed, 978) - 0.5) * 6 * a;
    const y = from.y - up * a + 0.5 * 70 * a * a;
    if (y > from.y + 1) continue;
    out.push({ x, y, glow: 0.9 * (1 - s.age / s.life), colour: SPRAY, size: 3 });
  }
  return out;
}

/** A moth's wings in a lamp's light: warm as the lamp, so it is not taken for one of the stars beside it (art review 2). */
const MOTH = 0xffc060;

/**
 * Moths round a lit lamp at `t` ms, `n` of them: each circles it on a path that never settles, now close, now wide,
 * now over it, now under, darting, its wings beating so it shows and hides; and some of the time it is off in the
 * dark. Sharp pale dots, as a fire's sparks are.
 */
export function mothsAt(t: number, lamp: { x: number; y: number }, n: number, seed = 0): Mote[] {
  const out: Mote[] = [];
  for (let k = 0; k < n; k++) {
    // away some stretches of the night
    if (hash2(k, Math.floor(t / 7000 + hash2(k, seed, 981)) + seed, 982) < 0.25) continue;
    // its wings: seen two beats in three
    if (Math.sin(t / 55 + k * 1.9) < -0.5) continue;
    const way = hash2(k, seed, 983) < 0.5 ? 1 : -1;
    const turn = way * (t / (1300 + 900 * hash2(k, seed, 984))) * Math.PI * 2 + 5 * Math.PI * (noise2(t / 2300 + k * 3.3, k, 985 + seed) - 0.5);
    const far = 3 + 12 * noise2(t / 1500 + k * 5.1, k + 20, 986 + seed);
    const x = lamp.x + Math.cos(turn) * far * 1.25;
    const y = lamp.y + Math.sin(turn) * far * 0.6 + 7 * (noise2(t / 1900 + k * 2.7, k + 40, 987 + seed) - 0.5);
    out.push({ x, y, glow: 1, colour: MOTH, size: 0 });
  }
  return out;
}

/** Dust in a shaft of daylight: warm and pale; the near specks, out of focus, a touch warmer. */
const DUST = 0xfff2d2;
const DUST_NEAR = 0xffe2b0;

/** A soft step from 0 at `a` to 1 at `b`. */
function smooth(a: number, b: number, v: number): number {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/**
 * Dust in a room's window light at `t` ms, `n` specks in `box` (the shaft of light, square to the screen): `dustIn` over a
 * box.
 */
export function dustAt(t: number, box: { x: number; y: number; w: number; h: number }, n: number, seed = 0): Mote[] {
  return dustIn(t, (u, _v, w) => ({ x: box.x + box.w * u, y: box.y + box.h * w }), n, seed);
}

/**
 * Dust in a beam of light at `t` ms, the beam given as `at(u, v, w)`: the point `u` across the light's opening, `v` up it
 * and `w` along the beam, each 0 to 1 (`sunBeam`). Each speck keeps its own height in the opening, floats on slow eddies
 * of its own and sinks a little down the beam, and lights only inside it, brightest in its heart and fading over its
 * soft sides, so a speck kindles as it drifts in and goes out as it drifts away. Specks lie at depths: a near one is
 * bigger, softer and quicker across the eye, a far one a small bright point. A flat flake catches the sun as it turns,
 * and flashes now and then (d314). `every` keeps a place for each speck, lit or not, in its own order (for tests that
 * follow one speck).
 */
export function dustIn(t: number, at: (u: number, v: number, w: number) => { x: number; y: number }, n: number, seed = 0, every = false): Mote[] {
  const out: Mote[] = [];
  for (let k = 0; k < n; k++) {
    const depth = hash2(k, seed, 1066);
    // a near speck moves more across the eye in the same air
    const pace = 0.55 + 0.9 * depth;
    // across the beam: a slow wander that also carries it out over the sides now and then
    const across = -0.2 + 1.4 * noise2((t * pace) / 14_000 + k * 6.1, k, 1064 + seed);
    // along it, from the window down to the floor: a slow sink, with an eddy that lifts it again
    const sink = (t * pace) / 160_000 + hash2(k, seed, 1062);
    const along = (sink + 0.35 * (noise2((t * pace) / 11_000 + k * 2.3, k + 60, 1065 + seed) - 0.5) + 2) % 1;
    const p = at(Math.max(0, Math.min(1, across)), hash2(k, seed, 1072), along);
    // a tiny tremble of its own, as dust is never still
    const x = p.x + 0.8 * (noise2(t / 1700 + k, k + 90, 1067 + seed) - 0.5);
    const y = p.y + 0.8 * (noise2(t / 1900 + k, k + 120, 1068 + seed) - 0.5);
    // lit only inside the beam: soft at its sides, at the window and on the floor, a little brighter near the window
    const lit = smooth(0, 0.22, across) * smooth(1, 0.78, across) * smooth(0, 0.08, along) * smooth(1, 0.9, along) * (1 - 0.35 * along);
    // a flat flake turning: mostly a steady small light, a short flash when it faces the sun
    const turn = Math.sin(t / (900 + 1400 * hash2(k, seed, 1069)) + 6.3 * hash2(k, seed, 1070));
    const flash = hash2(k, seed, 1071) < 0.4 ? Math.max(0, turn) ** 12 : 0;
    const glow = Math.min(0.8, (0.45 + 0.25 * (1 - depth) + 0.35 * flash) * lit);
    if (!every && glow < 0.03) continue;
    out.push({ x, y, glow, colour: depth > 0.7 ? DUST_NEAR : DUST, size: 1.5 + 4 * depth });
  }
  return out;
}
