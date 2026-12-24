import type Phaser from 'phaser';
import { laneArrow } from '../../../core/layout/beatLane';
import { shapePoints, type Point } from '../../../core/layout/colourRow';
import type { TintBand } from '../../../core/layout/colourStaff';
import { noteColour, type ColourSet, type Letter } from '../../../core/young/colours';
import { FADE_STEPS, type FadeStep } from '../../../core/young/fading';
import type { Bead } from '../../../core/young/songRun';
import { STAFF_FONT } from '../staff/staffFont';

/**
 * The drawing the young player's colour row and colour staff share (ft_1_61): shapes traced from points, the marks under a
 * played note (d312: a tick, a ring, a cross, the awaited arrow) and a colour laid over the ground. Of the application
 * layer (d338): plain shapes.
 */
export const YOUNG_INK = { ink: 0x1e1b2e, await: 0x2f6fde } as const;

/** A closed outline traced on `g`, to fill or stroke. */
function trace(g: Phaser.GameObjects.Graphics, points: readonly Point[]): Phaser.GameObjects.Graphics {
  g.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  return g.closePath();
}
export const fillShape = (g: Phaser.GameObjects.Graphics, points: readonly Point[], colour: number, alpha = 1) => trace(g.fillStyle(colour, alpha), points).fillPath();
export const strokeShape = (g: Phaser.GameObjects.Graphics, points: readonly Point[], width: number, colour: number, alpha = 1) => trace(g.lineStyle(width, colour, alpha), points).strokePath();

/** `colour` laid `share` thick over `ground`, as one opaque colour (a line under it does not show through). */
export function overGround(colour: number, share: number, ground: number): number {
  const mix = (shift: number) => Math.round(((ground >> shift) & 255) * (1 - share) + ((colour >> shift) & 255) * share);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** What a note shows under it: a tick (right at first try), a ring (right after a wrong key), a cross (a wrong key), the awaited arrow; off the beat, the beat's dot with an arrow back or on. */
export type ColourMark = 'tick' | 'ring' | 'cross' | 'await' | 'early' | 'late' | null;

/** One mark centred at (`x`, `y`), `s` its half width. */
export function drawColourMark(g: Phaser.GameObjects.Graphics, mark: ColourMark, x: number, y: number, s: number): void {
  if (mark === 'tick') g.lineStyle(Math.max(2, s * 0.29), YOUNG_INK.ink, 1).beginPath().moveTo(x - s, y).lineTo(x - s * 0.3, y + s * 0.7).lineTo(x + s, y - s * 0.8).strokePath();
  if (mark === 'ring') g.lineStyle(Math.max(2.5, s * 0.3), YOUNG_INK.ink, 1).strokeCircle(x, y, s * 0.72);
  if (mark === 'cross') crossOut(g, x, y, s * 0.8, Math.max(2, s * 0.29));
  if (mark === 'early' || mark === 'late') {
    // the sign of the beat lane's own dots, in ink: a colour would name a note
    const r = s * 0.55;
    const [a, tip, b] = laneArrow({ side: mark, far: false, arrow: true }, x, y, r)!;
    g.fillStyle(YOUNG_INK.ink, 1).fillCircle(x, y, r).fillTriangle(a!.x, a!.y, tip!.x, tip!.y, b!.x, b!.y);
  }
  if (mark === 'await') g.fillStyle(YOUNG_INK.await, 1).fillTriangle(x, y - s * 0.7, x - s * 0.8, y + s * 0.6, x + s * 0.8, y + s * 0.6);
}

/** Two strokes across (`x`, `y`), `half` from the centre each way: what is crossed out. */
export function crossOut(g: Phaser.GameObjects.Graphics, x: number, y: number, half: number, width: number): void {
  g.lineStyle(width, YOUNG_INK.ink, 1).lineBetween(x - half, y - half, x + half, y + half).lineBetween(x - half, y + half, x + half, y - half);
}

/** `AX-3 provisional:` a tint is its colour this strong over the sheet, so the lines and notes still read. TODO(R2) in ft_1_61. */
export const TINT_ALPHA = 0.32;

/** The tinted lines and spaces of the staff shown (ft_1_61 rule 10). */
export function drawTints(g: Phaser.GameObjects.Graphics, bands: readonly TintBand[], set: ColourSet, shown: (system: number) => boolean): void {
  for (const band of bands) {
    if (!shown(band.system)) continue;
    g.fillStyle(noteColour(band.letter, set).fill, TINT_ALPHA).fillRect(band.x1, band.top, band.x2 - band.x1, band.height);
  }
}

/**
 * A note as a full bubble of its letter's colour (its shape in the colour-blind set), outlined in ink, thicker while awaited;
 * `alpha` below 1 for a key played wrong, drawn faint before it is crossed out.
 */
export function drawBubble(g: Phaser.GameObjects.Graphics, letter: Letter, set: ColourSet, x: number, y: number, r: number, awaited: boolean, alpha = 1): void {
  const colour = noteColour(letter, set);
  const outline = shapePoints(colour.shape, x, y, r);
  fillShape(g, outline, colour.fill, alpha);
  strokeShape(g, outline, awaited ? Math.max(3, r * 0.16) : Math.max(1.5, r * 0.08), YOUNG_INK.ink, alpha);
}

/** A letter's text in its bubble: the ink of its colour, a light one outlined dark so it reads on any ground. */
export function letterStyle(letter: Letter, set: ColourSet, r: number): Phaser.Types.GameObjects.Text.TextStyle {
  const { ink } = noteColour(letter, set);
  const light = ink === 0xffffff;
  return { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(r * 1.1)}px`, color: hex(ink), ...(light ? { stroke: hex(YOUNG_INK.ink), strokeThickness: Math.max(2, r * 0.14) } : {}) };
}

/**
 * A note as far as its colours have faded (rule 17), for a small picture of it: its bubble over its tint, the bubble, the
 * bubble alone, a real head in its colour, the head as printed. Its letter, where it still has one, is the caller's text.
 */
export function drawFadedNote(g: Phaser.GameObjects.Graphics, letter: Letter, set: ColourSet, step: FadeStep, x: number, y: number, r: number): void {
  if (step === FADE_STEPS.full) g.fillStyle(noteColour(letter, set).fill, TINT_ALPHA).fillRect(x - r * 1.5, y - r * 0.6, r * 3, r * 1.2);
  if (step < FADE_STEPS.head) return drawBubble(g, letter, set, x, y, r, false);
  const [rx, ry] = [r * 0.72, r * 0.52];
  g.fillStyle(YOUNG_INK.ink, 1).fillEllipse(x, y + r * 0.5, rx * 2, ry * 2);
  if (step === FADE_STEPS.head) g.fillStyle(noteColour(letter, set).fill, 1).fillEllipse(x, y + r * 0.5, rx * 2 - r * 0.24, ry * 2 - r * 0.24);
  g.lineStyle(r * 0.18, YOUNG_INK.ink, 1).lineBetween(x + rx - r * 0.09, y + r * 0.5, x + rx - r * 0.09, y - r * 1.1);
}

/** The light of a shine (ft_1_61 rule 11): a warm white burst and a gold halo, plain shapes of the application layer. */
export const SHINE_INK = { burst: 0xfff4c2, halo: 0xffcf40, glint: 0xffffff } as const;

/**
 * A note's shine around its bubble at (`x`, `y`), radius `r`: while `phase` is under 1 a ring of light and rays grow out and
 * fade; then (and from the start) a gold halo and a small glint stay, the colour language's tick. Null draws nothing.
 */
export function drawShine(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, phase: number | null): void {
  if (phase === null) return;
  if (phase < 1) {
    const fade = 1 - phase;
    g.lineStyle(Math.max(2, r * 0.22 * fade), SHINE_INK.burst, 0.9 * fade).strokeCircle(x, y, r * (1.15 + 0.7 * phase));
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const from = r * (1.3 + 0.5 * phase);
      const to = from + r * 0.45 * fade;
      g.lineStyle(Math.max(1.5, r * 0.12), SHINE_INK.halo, fade).lineBetween(x + Math.cos(a) * from, y + Math.sin(a) * from, x + Math.cos(a) * to, y + Math.sin(a) * to);
    }
  }
  g.lineStyle(Math.max(2, r * 0.14), SHINE_INK.halo, 0.85).strokeCircle(x, y, r * 1.12);
  drawGlint(g, x + r * 0.55, y - r * 0.55, r * 0.34);
}

/** A small four-pointed star of light at (`x`, `y`), `s` from its centre to a point. */
export function drawGlint(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const w = s * 0.28;
  const points: Point[] = [[x, y - s], [x + w, y - w], [x + s, y], [x + w, y + w], [x, y + s], [x - w, y + w], [x - s, y], [x - w, y - w]];
  fillShape(g, points, SHINE_INK.glint);
  strokeShape(g, points, Math.max(1, s * 0.12), SHINE_INK.halo);
}

/** A bead's inks: plain once played, gold once right at every first try. */
export const BEAD_INK = { gold: 0xffc83d, played: 0xd9d9e6 } as const;

/** A phrase's or a song's bead (ft_1_61 rules 12 and 16): a ring while it waits, plain once played, gold with a glint once clean, a gold star once in time too. */
export function drawBead(g: Phaser.GameObjects.Graphics, bead: Bead, x: number, y: number, r: number): void {
  const line = Math.max(2, r * 0.18);
  if (bead === 'steady') {
    const star = shapePoints('star', x, y, r * 1.3);
    fillShape(g, star, BEAD_INK.gold);
    strokeShape(g, star, line, YOUNG_INK.ink);
    return;
  }
  if (bead !== 'todo') g.fillStyle(BEAD_INK[bead === 'clean' ? 'gold' : 'played'], 1).fillCircle(x, y, r);
  g.lineStyle(line, YOUNG_INK.ink, 1).strokeCircle(x, y, r);
  if (bead === 'clean') drawGlint(g, x + r * 0.45, y - r * 0.45, r * 0.6);
}

/** A note's stripe (rule 16) from its bubble's middle to `end`: pale, and painted over its share `filled`, outlined in ink, with a line where the paint ends; nothing where the bubble hides it. */
export function drawStripe(g: Phaser.GameObjects.Graphics, x: number, end: number, y: number, r: number, colour: number, pale: number, filled: number): void {
  if (end <= x + r) return;
  const h = r * STRIPE_SHARE;
  g.fillStyle(pale, 1).fillRect(x, y - h / 2, end - x, h);
  if (filled > 0) g.fillStyle(colour, 1).fillRect(x, y - h / 2, (end - x) * Math.min(1, filled), h);
  g.lineStyle(Math.max(1.5, r * 0.07), YOUNG_INK.ink, 1).strokeRect(x, y - h / 2, end - x, h);
  // where the paint ends, for a colour near its pale one (yellow)
  const edge = x + (end - x) * filled;
  if (filled < 1 && edge > x + r) g.lineBetween(edge, y - h / 2, edge, y + h / 2);
}
/** `AX-3 provisional:` a stripe's height over its bubble's radius. */
const STRIPE_SHARE = 0.8;

/** The key light's gold, and the pale track it fills. */
const WAIT_RING = { fill: 0xe0a800, track: 0xd8cfb8, edge: 0x5a4630 } as const;

/** The ring that fills while the key light waits (ft_1_61 rule 6): `share` of it, 0 to 1, clockwise from the top. */
export function drawWaitRing(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, share: number): void {
  // a thin dark edge on both sides, as the pale track is faint on parchment from the piano
  g.lineStyle(r * 0.48, WAIT_RING.edge, 1).strokeCircle(x, y, r);
  g.lineStyle(r * 0.41, WAIT_RING.track, 1).strokeCircle(x, y, r);
  if (share <= 0) return;
  const start = -Math.PI / 2;
  g.lineStyle(r * 0.41, WAIT_RING.fill, 1).beginPath().arc(x, y, r, start, start + share * Math.PI * 2, false).strokePath();
}
