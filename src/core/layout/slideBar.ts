import type { Rect } from './rect';

/**
 * One button for one number (ft_1_20.AC33): the strip's button shows the value, the wheel over it steps it, and a press opens
 * a bar above it with a track to drag along, a minus and a plus. All in layout cells.
 */
export interface SlideRange {
  /** The ends of the track; a value past them (a tempo ramp's) stands at the end. */
  min: number;
  max: number;
  step: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

const PANEL = { w: 156, h: 40 } as const;
const PAD = 4;
/** The minus and the plus, at least the strip's 15 rows high, for a finger. */
const STEP = { w: 20, h: 19 } as const;
/** From a step button to the end of the track: half the knob and some air, so the two are not pressed for each other. */
const TRACK_CLEAR = 9;
/** Clear of the button the bar opens from. */
const RISE = 2;
/** How far beside the track a press still takes the knob. */
const REACH = 5;

export interface SlideBarLayout {
  panel: Rect;
  minus: Rect;
  plus: Rect;
  /** The track's line: from `x`, `w` long, at the height `y`. */
  track: { x: number; y: number; w: number };
  /** Where a press takes the knob. */
  hit: Rect;
  /** The middle and top of the line the value is written on. */
  value: { x: number; y: number };
}

/** The bar over the button `anchor`, or under it at the top of the screen, centred on it, whole on the screen. */
export function slideBarLayout(input: { anchor: Rect; screen: Rect }): SlideBarLayout {
  const { anchor, screen } = input;
  const x = clamp(Math.round(anchor.x + (anchor.w - PANEL.w) / 2), screen.x + 2, screen.x + screen.w - PANEL.w - 2);
  // no room over a button at the top of the screen: under it, so the button and its value stay seen
  const over = anchor.y - RISE - PANEL.h, y = over >= screen.y ? over : anchor.y + anchor.h + RISE;
  const row = y + PANEL.h - PAD - STEP.h;
  const minus = { x: x + PAD, y: row, ...STEP }, plus = { x: x + PANEL.w - PAD - STEP.w, y: row, ...STEP };
  const from = minus.x + minus.w + TRACK_CLEAR, w = plus.x - TRACK_CLEAR - from;
  return {
    panel: { x, y, ...PANEL }, minus, plus, track: { x: from, y: row + STEP.h / 2, w },
    hit: { x: from - REACH, y: row, w: w + 2 * REACH, h: STEP.h }, value: { x: x + PANEL.w / 2, y: y + PAD + 1 },
  };
}

/** How far along the track `value` stands, 0 to 1. */
export function slideFraction(value: number, range: Pick<SlideRange, 'min' | 'max'>): number {
  return range.max > range.min ? clamp((value - range.min) / (range.max - range.min), 0, 1) : 0;
}

/** The step of the range nearest to `x` on the track. */
export function slideValueAt(x: number, track: { x: number; w: number }, range: SlideRange): number {
  const raw = range.min + clamp((x - track.x) / track.w, 0, 1) * (range.max - range.min);
  return clamp(range.min + Math.round((raw - range.min) / range.step) * range.step, range.min, range.max);
}

/** The small deltas of a touchpad gathered towards the next step. */
export interface WheelSteps {
  sum: number;
  lastAt: number;
}

export const WHEEL_STEPS_IDLE: WheelSteps = { sum: 0, lastAt: Number.NEGATIVE_INFINITY };

/** One delta this large is a notch of a mouse wheel: a step of its own. */
const NOTCH = 50;
/** A touchpad's smaller deltas make a step each time this much has gone by. */
const SWIPE_STEP = 60;
/** A gap this long starts the gathering anew. */
const SWIPE_QUIET_MS = 200;

/** One wheel delta over the button (`dy` < 0 turned away from the person): the step it makes, up is more. */
export function wheelSteps(state: WheelSteps, dy: number, atMs: number): { state: WheelSteps; step: -1 | 0 | 1 } {
  if (dy === 0) return { state, step: 0 };
  const way = dy < 0 ? 1 : -1;
  if (Math.abs(dy) >= NOTCH) return { state: { sum: 0, lastAt: atMs }, step: way };
  const fresh = atMs - state.lastAt > SWIPE_QUIET_MS || Math.sign(dy) !== Math.sign(state.sum);
  const sum = (fresh ? 0 : state.sum) + dy;
  return Math.abs(sum) >= SWIPE_STEP ? { state: { sum: 0, lastAt: atMs }, step: way } : { state: { sum, lastAt: atMs }, step: 0 };
}
