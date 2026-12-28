import { noise2 } from '../paint/noise.ts';

/**
 * The lighthouse's turning beam on the map of Keri, drawn while the game runs, about 30 times a second, so it sweeps round
 * smoothly. Light only pales what lies under it: the beam is told as three levels, each a flat band with a ragged end, which
 * the game lays one over another half clear. Pure, and small, so the game can carry it without the map's painter.
 */
export interface MapBeam {
  /** The box it may light, in the map's fine pixels (inside the part of the map every screen shows). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The lamp, in the map's fine pixels. */
  lamp: { x: number; y: number };
  /** How much the map's slant squashes the beam up and down. */
  tilt: number;
  /** True from dusk to dawn: the beam turns; by day only a glint blinks on the lantern's glass. */
  lit: boolean;
}

/** How long the lamp takes to turn half round, in milliseconds: its two arms then lie where they started. */
export const BEAM_HALF_TURN_MS = 2080;
/** By day, how long the glint on the glass shows and how long it is gone. */
const GLINT_MS = 520;
/** The levels of light: 1 the whole beam, 3 only its bright root. */
export const BEAM_LEVELS = 3;
/** How far each level reaches (a share of the beam's length), and how much of the beam's width it fills. */
const REACH = [1, 0.66, 0.34] as const, FILL = [1, 0.72, 0.5] as const;
/** The lantern's dome, which hides the arm that points away: half its width and its height over the lamp. */
const DOME = { half: 10, high: 25 } as const;

/** The beam's angle at `t` milliseconds. */
const beamAngle = (t: number): number => 0.3 + (Math.PI * t) / BEAM_HALF_TURN_MS;

/** Draws the beam at `t` milliseconds into `out` (the box's `w` x `h`): how many levels of light lie on each pixel, 0 to `BEAM_LEVELS`; by day the glint alone. */
export function drawBeam(beam: MapBeam, t: number, out: Uint8Array): void {
  out.fill(0);
  const { w, h, lamp } = beam, lx = lamp.x - beam.x, ly = lamp.y - beam.y;
  if (!beam.lit) {
    if (Math.floor(t / GLINT_MS) % 2 === 1) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1]] as const) out[(ly + dy) * w + lx + dx] = BEAM_LEVELS;
    return;
  }
  const angle = beamAngle(t), ax = Math.cos(angle), ay = Math.sin(angle) * beam.tilt, len = Math.hypot(ax, ay);
  const long = 130 * (0.55 + 0.45 * Math.abs(Math.cos(angle)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - lx, dy = y - ly;
    if (Math.abs(dx) < DOME.half && dy < -3 && dy > -DOME.high) continue;
    const forth = (dx * ax + dy * ay) / len, along = Math.abs(forth), over = ((dx * ay - dy * ax) / len) * Math.sign(forth || 1), across = Math.abs(over) / (1 + along * 0.13);
    if (along > long || across > 1) continue;
    // the ends are torn into strands that run with the beam
    const torn = along + 26 * (noise2(over / 2.2, 5, 811) - 0.5);
    for (let k = 0; k < BEAM_LEVELS; k++) if (torn < long * REACH[k]! - 13 && across < FILL[k]!) out[y * w + x] = k + 1;
  }
}
