import { projectPoint, type RoomCamera } from '../../../../core/layout/room.ts';
import { beyondWindow, flightWay, rideWay, type FlightWay } from '../../../../core/room/kiurFlight.ts';
import { LEAP, songflightTop, wayTo, type KiurAct } from '../../../../core/room/kiurLife.ts';
import type { RoomPoint } from '../../../../core/room/kiurPerches.ts';
import motifsJson from '../../../../../content/world/kiur-motifs.json' with { type: 'json' };
import { parseMotifs } from '../../../../core/sound/kiurMotifs.ts';
import { kiurCall, kiurSong, singsAt, type BirdNote } from '../../../../core/sound/kiurSong.ts';
import { hash2 } from '../paint/noise.ts';
import type { KiurPose } from './kiurModel.ts';

/**
 * How Kiur looks at a moment of an act (`core/room/kiurLife.ts`; ft_1_66 rules 6 to 8): the point of the room under his feet and
 * his pose there. Each act starts and ends sitting still, looking ahead, so one runs into the next. Pure, as the model is.
 */
export interface KiurLook {
  readonly at: RoomPoint;
  readonly pose: KiurPose;
}

const TAU = Math.PI * 2;
const clamp = (v: number, low = 0, high = 1): number => Math.max(low, Math.min(high, v));
const smooth = (v: number): number => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, part: number): number => a + (b - a) * part;
/** From one way of facing to another, by the shorter way round. */
const turn = (from: number, to: number, part: number): number => from + ((((to - from) % 360) + 540) % 360 - 180) * part;
/** Up from 0 to 1 at an act's start, and down again at its end: `ms` for each. */
const held = (t: number, lasts: number, ms: number): number => smooth(t / ms) * smooth((lasts - t) / ms);

/** How long a hop to a new way of facing takes, in ms, and how high it goes, in metres. */
const HOP = { ms: 130, high: 0.05 } as const;
/** His wings' beats a second as he flies, about what a pipit's are, and the milliseconds he beats them and then shuts them, as small birds bound. */
const BEAT = { hz: 14, flap: 250, shut: 110 } as const;
/** He brakes over the last of a flight and turns to the way he will sit, in ms. */
const BRAKE = 190, SETTLE = 130;
/** How far over he leans in a turn at most, in degrees. */
const LEAN = 42;

/** Where his head is turned at `t` ms: quick looks here and there, each held still a while, one in three at the student. */
function gaze(act: KiurAct, t: number, lasts: number): number {
  let at = 250, before = 0, k = 0;
  while (at < t) {
    const roll = hash2(k, act.seed % 9973, 11);
    const last = at > lasts - 650;
    const to = last ? 0 : roll < 0.34 ? clamp(-act.toYaw, -95, 95) : (hash2(k, act.seed % 9973, 12) - 0.5) * 150;
    if (t < at + 90) return mix(before, to, smooth((t - at) / 90));
    before = to;
    at += 420 + 1100 * hash2(k, act.seed % 9973, 13);
    k++;
  }
  return before;
}

/** A blink now and then. */
function eyes(t: number, seed: number): 'open' | 'shut' {
  const slot = Math.floor(t / 2600);
  const at = 500 + 1700 * hash2(slot, seed % 9973, 21);
  const into = t - slot * 2600 - at;
  return into >= 0 && into < 110 ? 'shut' : 'open';
}

/** What he has heard and whistles (rule 9). */
const MOTIFS = parseMotifs(motifsJson);

/** The songs already worked out, by seed: his bill asks for the same one at every frame. */
let sung: { act: KiurAct; notes: BirdNote[] } | null = null;
function songOf(act: KiurAct): BirdNote[] {
  if (sung?.act.seed !== act.seed) sung = { act, notes: actSong(act) };
  return sung.notes;
}

/** When the song of a song flight begins: as he turns to come down. */
const TOP_PART = 0.27;

/** What he sings in an act, timed from the act's start (seconds); empty when it is not a singing one. */
export function actSong(act: KiurAct): BirdNote[] {
  const seconds = (act.until - act.from) / 1000;
  if (act.doing === 'sing') return kiurSong(act.seed, seconds - 0.3, MOTIFS);
  if (act.doing === 'land') return act.seed % 10 < 3 ? kiurCall(act.seed).map((note) => ({ ...note, at: note.at + 0.35 })) : [];
  // outside he sings now and then too, farther off
  if (act.doing === 'away') return seconds > 5 && act.seed % 10 < 6 ? kiurSong(act.seed, Math.min(5, seconds - 1.5), MOTIFS).map((note) => ({ ...note, at: note.at + 1, loud: note.loud * 0.3 })) : [];
  if (act.doing !== 'songflight') return [];
  const from = seconds * TOP_PART * 0.7;
  return kiurSong(act.seed, seconds - from - 0.3).map((note) => ({ ...note, at: note.at + from }));
}

/** The pose of an act spent on his feet. */
function perched(act: KiurAct, t: number): KiurLook {
  const lasts = act.until - act.from, { doing, seed } = act;
  const turning = act.yaw !== act.toYaw && doing !== 'walk' ? clamp(t / HOP.ms) : 1;
  const yaw = turn(act.yaw, act.toYaw, smooth(turning));
  const hop = turning < 1 ? Math.sin(Math.PI * turning) * HOP.high : 0;
  const at = { ...act.end, y: act.end.y + hop };
  const base: KiurPose = { yaw, eyes: eyes(t, seed) };
  const on = held(t, lasts, 260);
  // the wing on the viewer's side, so what he does with it is seen
  const side = Math.sin((act.toYaw * Math.PI) / 180) >= 0 ? -1 : 1;
  switch (doing) {
    case 'attend': return { at, pose: { ...base, headYaw: clamp(-yaw, -100, 100) * smooth(t / 120), headLift: 0.6 } };
    case 'look': return { at, pose: { ...base, headYaw: gaze(act, t, lasts) } };
    case 'wag': case 'land': {
      // the tail pumps down and up as he settles on his legs
      const wag = Math.sin((t / 1000) * TAU * 3.1);
      return { at, pose: { ...base, crouch: doing === 'land' ? 4 * (1 - smooth(t / 220)) : 0, bill: singsAt(songOf(act), t / 1000) ? 'sing' : 'shut', tail: 15 * wag * held(t, lasts, 160), headYaw: gaze(act, t, lasts) * 0.6 } };
    }
    case 'preen': {
      // the bill reaches the shoulder, then runs down the wing in quick nibbles, now and then a pause
      const reach = held(t, lasts, 380), nibble = Math.sin((t / 1000) * TAU * 5) * (Math.sin((t / 1000) * TAU * 0.45 + seed) > -0.6 ? 1 : 0);
      const down = 0.5 + 0.5 * Math.sin((t / 1000) * TAU * 0.35 + (seed % 7));
      return { at, pose: { ...base, headYaw: side * mix(0, 104 + 14 * down, reach), headPitch: reach * (30 + 9 * nibble + 10 * down), headDrop: [side * 3.4 * reach, -(3.6 + 2.6 * down + 0.8 * nibble) * reach, -3 * reach], fluff: 0.7 * reach, tail: -5 * reach, eyes: reach > 0.9 && down > 0.75 ? 'shut' : 'open' } };
    }
    case 'stretch': {
      // one wing and the tail, stretched back and down
      const open = held(t, lasts, 420);
      return { at, pose: { ...base, ...(open > 0.08 ? { flap: { angle: -34 * open, reach: 0.25 + 0.72 * open, back: 5 + 9 * open, hang: 0 }, openSide: side } : {}), fan: 1 + 1.2 * open, tail: -9 * open, headLift: open, headYaw: -side * 14 * open } };
    }
    case 'wake': {
      // up on his legs, then both wings raised high over his back, as a bird does that has slept
      const up = smooth(t / 700), open = t > 800 ? held(t - 800, lasts - 800, 400) : 0;
      return { at, pose: { ...base, ...(up < 0.98 ? settled(1 - up) : {}), ...(open > 0.08 ? { flap: { angle: 30 + 38 * open, reach: 0.3 + 0.6 * open } } : {}), fluff: 1.1 * (1 - up), fan: 1 + open, headLift: open, headYaw: clamp(-yaw, -70, 70) * (1 - up), eyes: up < 0.4 ? 'shut' : 'open' } };
    }
    case 'shake': return { at, pose: { ...base, yaw: yaw + 7 * on * Math.sin((t / 1000) * TAU * 11), fluff: 1.7 * on, headYaw: 9 * on * Math.sin((t / 1000) * TAU * 11 + 1.6), headLift: -on, eyes: on > 0.5 ? 'shut' : 'open' } };
    case 'peck': {
      const pecks = Math.max(2, Math.round(lasts / 520)), part = (t / lasts) * pecks, down = Math.max(0, Math.sin(Math.PI * (part % 1))) ** 0.7;
      const low = held(t, lasts, 200);
      return { at, pose: { ...base, pitch: 27 * low, headPitch: low * (18 + 36 * down), headDrop: [0, -low * (3 + 7.5 * down), low * 3], tail: 13 * low, crouch: 2 * low } };
    }
    case 'sing': return { at, pose: { ...base, ...singing(act, t, on), headYaw: clamp(-yaw * 0.35, -30, 30) * on } };
    case 'doze': {
      const sunk = held(t, lasts, 900), breath = Math.sin((t / 1000) * TAU * 0.3);
      return { at, pose: { ...base, ...settled(sunk), fluff: sunk * (1.2 + 0.25 * breath), headDrop: [0, -2.4 * sunk, -1.2 * sunk], eyes: sunk > 0.85 ? 'shut' : 'open' } };
    }
    default: return { at, pose: base };
  }
}

/** Down onto his feet as he settles: his legs fold until only the toes show. */
function settled(part: number): Partial<KiurPose> {
  return part > 0.98 ? { legs: 'sit', crouch: 0 } : { crouch: 4.8 * part };
}

function singing(act: KiurAct, t: number, on: number): Partial<KiurPose> {
  const open = singsAt(songOf(act), t / 1000);
  return { bill: open ? 'sing' : 'shut', headPitch: -20 * on, headLift: 1.6 * on, fluff: 0.6 * on, tail: -5 * on };
}

/** Walking: his feet pass each other, and his head holds back and then catches up, as a walking bird's does. */
function walking(act: KiurAct, t: number): KiurLook {
  const lasts = act.until - act.from, part = clamp(t / lasts), step = (t / 1000) * TAU * 2.6;
  const at = { x: mix(act.start.x, act.end.x, part), y: act.end.y, z: mix(act.start.z, act.end.z, part) };
  return { at, pose: { yaw: turn(act.yaw, act.toYaw, smooth(t / HOP.ms)), stride: Math.sin(step) * held(t, lasts, 120), headDrop: [0, 0, 1.5 * Math.sin(step * 2)], tail: 5 * Math.sin(step), pitch: 9, eyes: 'open' } };
}

/** Where his feet are at `t` ms of a flight, before the legs reach for the perch. */
function flightPath(act: KiurAct, t: number): RoomPoint {
  const lasts = act.until - act.from, { start, end } = act;
  const u = clamp((t - LEAP) / (lasts - LEAP));
  if (act.doing === 'songflight') {
    const top = songflightTop(start), up = clamp(u / TOP_PART), down = clamp((u - TOP_PART) / (1 - TOP_PART));
    const along = 0.18 * smooth(up) + 0.82 * down;
    const y = u < TOP_PART ? mix(start.y, top, Math.sin((up * Math.PI) / 2)) : mix(top, end.y, down + 0.06 * Math.sin(down * TAU * 2) * (1 - down));
    const sway = Math.sin(down * TAU * 1.5) * 0.16 * (1 - down);
    return { x: mix(start.x, end.x, along) + sway, y, z: mix(start.z, end.z, along) };
  }
  return wayOf(act).at(t - LEAP);
}

/** The way of the flight he is on: asked for several times at every frame, worked out once. */
let flown: { act: KiurAct; way: FlightWay } | null = null;
function wayOf(act: KiurAct): FlightWay {
  if (flown?.act.seed !== act.seed || flown.act.start !== act.start) flown = { act, way: act.doing === 'ride' ? rideWay(act.start) : flightWay(act.start, act.end, act.seed) };
  return flown.way;
}

/** How far over he leans as he turns: into the bend, the more the sharper it is. */
function leaning(act: KiurAct, t: number): number {
  const a = flightPath(act, t - 40), b = flightPath(act, t), c = flightPath(act, t + 40);
  const before = { x: b.x - a.x, z: b.z - a.z }, after = { x: c.x - b.x, z: c.z - b.z };
  if (Math.hypot(before.x, before.z) < 0.01 || Math.hypot(after.x, after.z) < 0.01) return 0;
  const bend = Math.atan2(before.z * after.x - before.x * after.z, before.x * after.x + before.z * after.z);
  return clamp(bend * -90, -LEAN, LEAN);
}

function flying(act: KiurAct, t: number): KiurLook {
  const lasts = act.until - act.from, songflight = act.doing === 'songflight';
  const at = flightPath(act, t);
  if (t < LEAP) return { at, pose: { yaw: act.yaw, crouch: 5.5 * smooth(t / LEAP), pitch: 20 * smooth(t / LEAP), tail: 8 } };
  const a = flightPath(act, t - 20), b = flightPath(act, t + 20), level = Math.hypot(b.x - a.x, b.z - a.z), rise = b.y - a.y;
  const left = lasts - t, off = smooth((t - LEAP) / 90), braking = 1 - smooth((left - 40) / (songflight ? 330 : BRAKE));
  const floats = songflight && t > LEAP + (lasts - LEAP) * TOP_PART * 0.92;
  const heading = level < 0.001 ? act.yaw : wayTo(at, { x: at.x + b.x - a.x, z: at.z + b.z - a.z });
  const beat = (t / 1000) * TAU * BEAT.hz;
  if (floats) {
    // down on stiff wings, the tail raised, his legs hanging, singing
    const spread = smooth((t - LEAP - (lasts - LEAP) * TOP_PART * 0.92) / 200);
    const show = 35 * (Math.sin(heading * (Math.PI / 180)) >= 0 ? 1 : -1);
    return { at, pose: { yaw: turn(heading, left < 300 ? act.toYaw : show, left < 300 ? 1 - left / 300 : spread), pitch: 20, slim: 0.45, legs: 'stand', flap: { angle: 30 + 4 * Math.sin(beat * 1.7) + 14 * braking * Math.sin(beat), reach: 1, back: 2, bank: 5 * Math.sin((t / 1000) * TAU * 0.5) }, fan: 1 + 1.7 * spread, tail: 32 * spread * (1 - braking * 0.6), bill: singsAt(songOf(act), t / 1000) ? 'sing' : 'shut', headPitch: -12, eyes: 'open' } };
  }
  const slim = off * (1 - 0.8 * braking);
  const into = (t - LEAP) % (BEAT.flap + BEAT.shut);
  const shut = !songflight && t > LEAP + BEAT.flap && left > BRAKE + 60 && into > BEAT.flap;
  // down whole, up half folded; wide and flat as he brakes
  const swing = Math.cos(beat), goingUp = Math.sin(beat) < 0;
  const flap = { angle: 10 + 54 * swing, reach: goingUp ? mix(0.66, 0.9, braking) : 1, back: mix(4, 1, braking), bank: leaning(act, t) * (1 - 0.7 * braking) };
  const climb = clamp((Math.atan2(rise, Math.max(level, 0.004)) * 180) / Math.PI, -40, 48) * slim + 34 * braking * smooth(left / 110);
  return {
    at: shut ? { ...at, y: at.y - 0.03 * Math.sin((Math.PI * (into - BEAT.flap)) / BEAT.shut) } : at,
    pose: {
      yaw: left < SETTLE ? turn(heading, act.toYaw, 1 - left / SETTLE) : turn(act.yaw, heading, off), pitch: 14 + 48 * slim, slim, climb,
      legs: slim > 0.62 ? 'tucked' : 'stand', headDrop: [0, slim, -slim], ...(shut ? {} : { flap }),
      fan: 1 + 1.9 * braking, tail: -18 * braking, bill: singsAt(songOf(act), t / 1000) ? 'sing' : 'shut', crouch: 4 * smooth((70 - left) / 70), eyes: 'open',
    },
  };
}

/** How he looks at `time` ms of the game's clock in the middle of `act`. */
export function kiurLook(act: KiurAct, time: number): KiurLook {
  const t = clamp(time - act.from, 0, act.until - act.from);
  if (act.doing === 'fly' || act.doing === 'songflight' || act.doing === 'ride') return flying(act, t);
  if (act.doing === 'away') return { at: act.end, pose: { yaw: act.toYaw } };
  return act.doing === 'walk' ? walking(act, t) : perched(act, t);
}

/** The scale of the picture where he sleeps on the bed (fine pixels a metre): there he is drawn at his own size. */
const OWN_SCALE = 104;

/**
 * How large he is drawn at `at`: smaller farther off, but by half as much as the room is, since he is a small bird the student
 * should always find and read. Outside the window he dwindles as he goes. AX-3 provisional.
 */
export function kiurZoom(camera: RoomCamera, at: RoomPoint): number {
  const inside = clamp(Math.sqrt(projectPoint(camera, at.x, at.y, at.z).scale / OWN_SCALE), 0.8, 1.16);
  return inside * clamp(1 - 0.24 * Math.max(0, beyondWindow(at) - 0.3), 0.5, 1);
}
