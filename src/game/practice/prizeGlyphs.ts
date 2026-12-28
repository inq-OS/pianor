import type Phaser from 'phaser';
import type { PlayTick, PrizeColumn, PrizeGlyph } from '../../core/layout/learnPrizes';
import { PRIZE } from '../../core/layout/learnPrizes';
import { noteColours } from '../../core/layout/noteColours';
import { STAFF_INK } from '../../core/layout/scoreColour';
import type { Medal } from '../../core/learn/progress';
import { C, PALETTE } from '../ui/pixel/palette';
import { DIGITS, QUARTER_REST_STROKE, TREBLE_CLEF_STROKE, type Pt } from '../ui/staff/glyphs';
import { METER_BALL, METER_CUT, METER_HOLE, meterOutline, meterShine, meterSign } from '../../core/layout/meterSign';
import { PULSE_PRIZE, type PulsePrizeGlyph } from '../../core/layout/pulsePrizes';
import { BARLINE_PRIZE, performancePrizeColumn, type BarlineGlyph, type PerformancePrizeColumn } from '../../core/layout/performancePrizes';
import { TEMPO_PRIZE, tempoPrizeColumn, type TempoMarkGlyph, type TempoPrizeColumn } from '../../core/layout/tempoPrizes';

/**
 * Draws the prizes of learning a piece on the staff (ft_1_32.AC19, d287) from `prizeColumn`: notes and a clef at the staff's
 * resolution. An earned one is solid in its medal, a dark rim round it and a shine on it, so gold, silver and bronze read
 * apart from the bench; one still to earn is only a faint outline, empty inside; the one the run is for has a soft box
 * behind it.
 */

/** A medal's fill, its rim and the shine on it. */
const MEDAL_INK: Record<Medal, { fill: number; edge: number; shine: number }> = {
  gold: { fill: PALETTE[C.gold]!, edge: PALETTE[C.goldDark]!, shine: PALETTE[C.goldLight]! },
  silver: { fill: PALETTE[C.silver]!, edge: PALETTE[C.silverDark]!, shine: PALETTE[C.white]! },
  bronze: { fill: PALETTE[C.orangeDark]!, edge: PALETTE[C.brownDark]!, shine: PALETTE[C.orange]! },
};
/** The gems of the time signature's sign: the strong beats red, the others white, so they read on gold, silver and bronze. */
const GEM = { strong: 0xd6283f, weak: 0xfff8e6, shine: 0xffffff } as const;
/** A placeholder's outline, and a lit one's (the prize the run is for). */
const PLACEHOLDER_ALPHA = 0.3;
const LIT_ALPHA = 0.55;
/** The soft box behind the lit prize: the staff cursor's box colour. */
const LIT_FILL = 0xeceff1;
/** The staff's parchment, as near as one colour gives it: what a faint clef is mixed onto. */
const PARCHMENT = 0xf1dead;

/** `ink` laid over `under` at `alpha`, as one solid colour. */
function mixed(ink: number, under: number, alpha: number): number {
  const channel = (shift: number) => Math.round(((ink >> shift) & 255) * alpha + ((under >> shift) & 255) * (1 - alpha));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/** The plays of a whole piece as circles (`playTicks`): a tick on green for one done, the next one on the lit box, the later ones faint. */
export function drawPlayTicks(scene: Phaser.Scene, ticks: readonly PlayTick[], origin: { x: number; y: number }, staffSpace: number): Phaser.GameObjects.Graphics {
  const S = staffSpace, g = scene.add.graphics().setPosition(origin.x, origin.y);
  for (const { x, y, r, state } of ticks) {
    if (state === 'done') {
      g.fillStyle(noteColours().right, 1).fillCircle(x, y, r);
      g.lineStyle(S * 0.24, 0xffffff, 1).beginPath().moveTo(x - r * 0.48, y + r * 0.02).lineTo(x - r * 0.12, y + r * 0.4).lineTo(x + r * 0.52, y - r * 0.38).strokePath();
      continue;
    }
    if (state === 'tomorrow') {
      // a night comes first: a crescent moon on the dark
      g.fillStyle(0x4a4a55, 1).fillCircle(x, y, r).fillStyle(PALETTE[C.goldLight]!, 1).fillCircle(x - r * 0.08, y, r * 0.72).fillStyle(0x4a4a55, 1).fillCircle(x + r * 0.3, y - r * 0.18, r * 0.6);
      continue;
    }
    if (state === 'next') g.fillStyle(LIT_FILL, 1).fillCircle(x, y, r * 1.12);
    g.lineStyle(S * (state === 'next' ? 0.2 : 0.12), STAFF_INK, state === 'next' ? 1 : PLACEHOLDER_ALPHA).strokeCircle(x, y, r - S * 0.06);
  }
  return g;
}

export function drawPrizes(scene: Phaser.Scene, column: PrizeColumn, origin: { x: number; y: number }, staffSpace: number, options: { withoutClef?: boolean } = {}): Phaser.GameObjects.Graphics {
  const S = staffSpace;
  const { glyphs, stem } = column;
  const g = scene.add.graphics().setPosition(origin.x, origin.y);
  // a lifted prize takes its lit box with it, as on every stage's column: drawn over the grown prize, the box would hide it
  for (const p of glyphs) {
    if (p.lit && !(options.withoutClef && p.kind === 'clef')) g.fillStyle(LIT_FILL, 1).fillRoundedRect(p.box.x, p.box.y, p.box.w, p.box.h, S * 0.4);
  }
  for (const p of glyphs) {
    const ink = p.medal ? MEDAL_INK[p.medal] : null;
    const alpha = p.lit ? LIT_ALPHA : PLACEHOLDER_ALPHA;
    if (p.kind === 'clef') {
      // lifted off the column while it grows on its way to the book (ft_1_32.AC22)
      if (!options.withoutClef) clef(g, p, S, ink, mixed(STAFF_INK, p.lit ? LIT_FILL : PARCHMENT, alpha));
      continue;
    }
    const whole = p.kind === 'whole';
    const rx = S * (whole ? PRIZE.wholeRx : PRIZE.quarterRx);
    const ry = S * PRIZE.headRy;
    const hollow = p.kind !== 'quarter';
    if (!ink) {
      // still to earn: an outline only, empty inside (a hollow note's own hole stays as its outline shows it)
      g.lineStyle(S * 0.12, STAFF_INK, alpha).strokeEllipse(p.x, p.y, rx * 2 - S * 0.12, ry * 2 - S * 0.12);
    } else if (hollow) {
      // a ring of the medal between a dark rim inside and out
      const w = rx * 2 - S * 0.45, h = ry * 2 - S * 0.4;
      g.lineStyle(S * 0.45, ink.edge, 1).strokeEllipse(p.x, p.y, w, h);
      g.lineStyle(S * 0.25, ink.fill, 1).strokeEllipse(p.x, p.y, w, h);
      g.fillStyle(ink.shine, 1).fillEllipse(p.x - rx * 0.45, p.y - ry * 0.62, S * 0.32, S * 0.18);
    } else {
      g.fillStyle(ink.fill, 1).fillEllipse(p.x, p.y, rx * 2, ry * 2);
      g.lineStyle(S * 0.16, ink.edge, 1).strokeEllipse(p.x, p.y, rx * 2, ry * 2);
      g.fillStyle(ink.shine, 1).fillEllipse(p.x - rx * 0.35, p.y - ry * 0.35, rx * 0.6, ry * 0.45);
    }
    const line = ink?.edge ?? STAFF_INK;
    const lineAlpha = ink ? 1 : alpha;
    // the quarters share one stem (below); a half note of a short chunk has its own
    if (p.kind === 'half' || p.kind === 'dotted-half') g.lineStyle(S * 0.16, line, lineAlpha).lineBetween(p.x + rx - S * 0.08, p.y, p.x + rx - S * 0.08, p.y - 3.2 * S);
    if (p.kind === 'dotted-half') g.fillStyle(line, lineAlpha).fillCircle(p.x + rx + S * 0.45, p.y - S * 0.1, S * 0.18);
  }
  if (stem) g.lineStyle(S * 0.16, STAFF_INK, stem.earned ? 1 : PLACEHOLDER_ALPHA).lineBetween(stem.x, stem.y1, stem.x, stem.y2);
  return g;
}

/**
 * A clef in `medal` (a faint placeholder with none) drawn about its centre at `centre`, for a staff of `staffSpace`, so it
 * can grow or move there: the learned piece's clef on its way to the book (ft_1_32.AC22). `outline`: the placeholder's
 * colour, on a page where the faint one is lost.
 */
export function drawMedalClef(scene: Phaser.Scene, medal: Medal | null, centre: { x: number; y: number }, staffSpace: number, outline = mixed(STAFF_INK, PARCHMENT, PLACEHOLDER_ALPHA)): Phaser.GameObjects.Graphics {
  const S = staffSpace;
  const g = scene.add.graphics().setPosition(centre.x, centre.y);
  const w = PRIZE.clefBox.w * PRIZE.clefScale * S;
  const h = PRIZE.clefBox.h * PRIZE.clefScale * S;
  clef(g, { x: -w / 2, y: -h / 2 }, S, medal ? MEDAL_INK[medal] : null, outline);
  return g;
}

/** The staff space a clef of `drawMedalClef` takes to be `height` tall. */
export function clefSpaceFor(height: number): number {
  return height / (PRIZE.clefBox.h * PRIZE.clefScale);
}

/**
 * The treble clef at `PRIZE.clefScale`: earned, its rim, its medal along the middle of the stroke and a shine; else a thin
 * line in `faint`, one solid colour, since a see-through path darkens where its segments overlap and shows as beads.
 */
function clef(g: Phaser.GameObjects.Graphics, p: Pick<PrizeGlyph, 'x' | 'y'>, S: number, ink: (typeof MEDAL_INK)[Medal] | null, faint: number): void {
  const k = S * PRIZE.clefScale;
  const path = (width: number, colour: number, a: number, points = TREBLE_CLEF_STROKE) => {
    g.lineStyle(width, colour, a).beginPath();
    points.forEach((pt, i) => (i === 0 ? g.moveTo(p.x + pt.x * k, p.y + pt.y * k) : g.lineTo(p.x + pt.x * k, p.y + pt.y * k)));
    g.strokePath();
  };
  if (!ink) {
    path(S * 0.14, faint, 1);
    return;
  }
  path(S * 0.5, ink.edge, 1);
  path(S * 0.26, ink.fill, 1);
  // the shine along the clef's first stretch, its top curl
  path(S * 0.1, ink.shine, 1, TREBLE_CLEF_STROKE.slice(0, Math.ceil(TREBLE_CLEF_STROKE.length / 4)));
}

/**
 * Draws Pulse's prizes (ft_1_64 rule 9) from `pulsePrizeColumn` as Notes' are drawn: an earned one in its medal with a dark
 * rim, one still to earn a faint outline, the ones the run is for on a soft box. `withoutSignature`: the time signature has
 * lifted off the column on its way to the book.
 */
export function drawPulsePrizes(scene: Phaser.Scene, glyphs: readonly PulsePrizeGlyph[], origin: { x: number; y: number }, staffSpace: number, options: { withoutSignature?: boolean } = {}): Phaser.GameObjects.Graphics {
  const S = staffSpace;
  const g = scene.add.graphics().setPosition(origin.x, origin.y);
  for (const p of glyphs) if (p.lit && !(options.withoutSignature && p.kind === 'signature')) g.fillStyle(LIT_FILL, 1).fillRoundedRect(p.box.x, p.box.y, p.box.w, p.box.h, S * 0.4);
  for (const p of glyphs) {
    if (p.kind === 'signature' && options.withoutSignature) continue;
    const ink = p.medal ? MEDAL_INK[p.medal] : null;
    const faint = mixed(STAFF_INK, p.lit ? LIT_FILL : PARCHMENT, p.lit ? LIT_ALPHA : PLACEHOLDER_ALPHA);
    if (p.kind === 'signature') signature(g, p.num ?? 4, p.den ?? 4, p.x, p.y, S, ink, faint);
    else if (p.kind === 'barRest') quarterRest(g, p.x, p.y, S, 1, ink, faint);
    else chunkRest(g, p.kind, p.x, p.y, S, ink, faint);
  }
  return g;
}

/** The sign of a time signature (`meterSign`) in `medal` (a faint placeholder with none) drawn about its centre, for the column and its flight to the book. */
export function drawMedalSignature(scene: Phaser.Scene, num: number, den: number, medal: Medal | null, centre: { x: number; y: number }, staffSpace: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(centre.x, centre.y);
  signature(g, num, den, 0, 0, staffSpace, medal ? MEDAL_INK[medal] : null, mixed(STAFF_INK, PARCHMENT, PLACEHOLDER_ALPHA));
  return g;
}

/** A layer's sign in the staff's ink about its centre (ft_1_64 rule 17): Notes' clef, or with `meter` Pulse's time signature. */
export function drawLayerSign(scene: Phaser.Scene, meter: { num: number; den: number } | null, centre: { x: number; y: number }, staffSpace: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(centre.x, centre.y);
  if (meter) signature(g, meter.num, meter.den, 0, 0, staffSpace, null, STAFF_INK);
  else clef(g, { x: (-PRIZE.clefBox.w * PRIZE.clefScale * staffSpace) / 2, y: (-PRIZE.clefBox.h * PRIZE.clefScale * staffSpace) / 2 }, staffSpace, null, STAFF_INK);
  return g;
}

/** The staff space a time signature of `drawMedalSignature` takes to fill a box `height` tall (its column box, padding in). */
export function signatureSpaceFor(height: number): number {
  return height / (PULSE_PRIZE.meter + 0.8);
}

type Ink = (typeof MEDAL_INK)[Medal] | null;

/** The time signature's sign (`meterSign`) about (cx, cy): earned, its body in the medal on a dark rim, a gem for each beat; else its thin faint outlines. */
function signature(g: Phaser.GameObjects.Graphics, num: number, den: number, cx: number, cy: number, S: number, ink: Ink, faint: number): void {
  const sign = meterSign(num, den);
  const R = (PULSE_PRIZE.meter * S) / 2;
  const rim = 0.07;
  const points = (outline: readonly Pt[]) => outline.map((p) => ({ x: cx + p.x * R, y: cy + p.y * R })) as Phaser.Math.Vector2[];
  const ball = sign.shape === 'half';
  const cut = (wider: number) => g.fillRect(cx - (METER_CUT.w + wider) * R, cy - (METER_CUT.h + wider) * R, 2 * (METER_CUT.w + wider) * R, 2 * (METER_CUT.h + wider) * R);
  if (!ink) {
    g.fillStyle(faint, 1);
    // the outline as the body less a slightly smaller one would need a hole: a line round it, one solid colour
    g.lineStyle(Math.max(1, 0.1 * S), faint, 1);
    if (ball) for (const outline of meterOutline(sign.shape)) g.strokePoints(points(outline), true);
    else {
      g.strokeCircle(cx, cy, R);
      g.strokeEllipse(cx, cy, 2 * METER_HOLE.rx * R, 2 * METER_HOLE.ry * R);
    }
    if (ball) g.fillCircle(cx + METER_BALL.x * R, cy + METER_BALL.y * R, METER_BALL.r * R);
    if (sign.cut) cut(0);
    for (const gem of sign.gems) g.fillCircle(cx + gem.x * R, cy + gem.y * R, gem.r * 0.7 * R);
    return;
  }
  const body = (grow: number) => {
    for (const outline of meterOutline(sign.shape, grow)) g.fillPoints(points(outline), true);
    if (ball) g.fillCircle(cx + METER_BALL.x * R, cy + METER_BALL.y * R, (METER_BALL.r + grow) * R);
    if (sign.cut) cut(grow);
  };
  g.fillStyle(ink.edge, 1);
  body(rim);
  g.fillStyle(ink.fill, 1);
  body(0);
  g.fillStyle(ink.shine, 1).fillPoints(points(meterShine()), true);
  for (const gem of sign.gems) {
    const x = cx + gem.x * R, y = cy + gem.y * R;
    g.fillStyle(ink.edge, 1).fillCircle(x, y, (gem.r + 0.045) * R);
    g.fillStyle(gem.strong ? GEM.strong : GEM.weak, 1).fillCircle(x, y, gem.r * R);
    g.fillStyle(GEM.shine, 1).fillCircle(x - gem.r * 0.3 * R, y - gem.r * 0.35 * R, gem.r * 0.28 * R);
  }
}

function digits(g: Phaser.GameObjects.Graphics, value: number, cx: number, cy: number, height: number, ink: Ink, faint: number): void {
  const text = String(value);
  const cell = height / 5;
  const total = text.length * 3 * cell + (text.length - 1) * cell;
  const cells: { x: number; y: number }[] = [];
  [...text].forEach((ch, d) => {
    const left = cx - total / 2 + d * 4 * cell;
    (DIGITS[ch] ?? []).forEach((row, r) => [...row].forEach((bit, c) => {
      if (bit === '#') cells.push({ x: left + c * cell, y: cy - height / 2 + r * cell });
    }));
  });
  if (!ink) {
    // still to win: the digits in the faint ink of things to earn
    g.fillStyle(faint, 1);
    for (const c of cells) g.fillRect(c.x, c.y, cell + 0.5, cell + 0.5);
    return;
  }
  const rim = cell * 0.22;
  g.fillStyle(ink.edge, 1);
  for (const c of cells) g.fillRect(c.x - rim, c.y - rim, cell + 2 * rim, cell + 2 * rim);
  g.fillStyle(ink.fill, 1);
  for (const c of cells) g.fillRect(c.x, c.y, cell + 0.5, cell + 0.5);
  // the shine on the top row's first cell of each digit
  g.fillStyle(ink.shine, 1);
  for (const c of cells.filter((c) => c.y <= cy - height / 2 + 0.01)) g.fillRect(c.x + cell * 0.2, c.y + cell * 0.2, cell * 0.35, cell * 0.3);
}

/** A quarter rest (the staff's zig-zag) `scale` high about (cx, cy). */
function quarterRest(g: Phaser.GameObjects.Graphics, cx: number, cy: number, S: number, scale: number, ink: Ink, faint: number): void {
  const k = S * scale;
  const x0 = cx - (PULSE_PRIZE.restW / 2) * k;
  const y0 = cy - (PULSE_PRIZE.restH / 2) * k;
  const path = (width: number, colour: number, points: readonly Pt[] = QUARTER_REST_STROKE) => {
    g.lineStyle(width, colour, 1).beginPath();
    points.forEach((pt, i) => (i === 0 ? g.moveTo(x0 + pt.x * k, y0 + pt.y * k) : g.lineTo(x0 + pt.x * k, y0 + pt.y * k)));
    g.strokePath();
  };
  if (!ink) {
    path(k * 0.12, faint);
    return;
  }
  path(k * 0.5, ink.edge);
  path(k * 0.28, ink.fill);
  path(k * 0.1, ink.shine, QUARTER_REST_STROKE.slice(0, Math.ceil(QUARTER_REST_STROKE.length / 4)));
}

/** A chunk's rest about (cx, cy): a whole rest hangs under its short line, a half rest sits on it, a dotted half has its dot. */
function chunkRest(g: Phaser.GameObjects.Graphics, kind: PulsePrizeGlyph['kind'], cx: number, cy: number, S: number, ink: Ink, faint: number): void {
  if (kind === 'quarter') {
    quarterRest(g, cx, cy, S, 0.45, ink, faint);
    return;
  }
  const w = 1.3 * S, h = 0.55 * S;
  const lineY = cy - (kind === 'whole' ? h / 2 : -h / 2);
  const block = { x: cx - w / 2, y: kind === 'whole' ? lineY : lineY - h, w, h };
  const line = ink?.edge ?? faint;
  g.lineStyle(Math.max(1, 0.12 * S), line, 1).lineBetween(cx - w / 2 - 0.35 * S, lineY, cx + w / 2 + 0.35 * S, lineY);
  if (!ink) g.lineStyle(Math.max(1, 0.12 * S), faint, 1).strokeRect(block.x, block.y, block.w, block.h);
  else {
    g.fillStyle(ink.edge, 1).fillRect(block.x - 0.12 * S, block.y - 0.12 * S, block.w + 0.24 * S, block.h + 0.24 * S);
    g.fillStyle(ink.fill, 1).fillRect(block.x, block.y, block.w, block.h);
    g.fillStyle(ink.shine, 1).fillRect(block.x + 0.15 * S, block.y + 0.1 * S, 0.4 * S, 0.15 * S);
  }
  if (kind === 'dotted-half') g.fillStyle(line, 1).fillCircle(cx + w / 2 + 0.45 * S, block.y + h / 2, 0.18 * S);
}

/** An earned mark with no medal (a target below bronze, ft_1_35): the staff's own ink, solid. */
const PLAIN_INK = { fill: STAFF_INK, edge: STAFF_INK, shine: STAFF_INK } as const;

/**
 * Draws the Tempo layer's prizes (ft_1_35 rule 13) from `tempoPrizeColumn` as Notes' and Pulse's are drawn: the metronome mark
 * in its medal once won (a faint outline of the target's mark before), each bar's tick filled up to the share of the target it
 * holds in that share's medal (the staff's ink below bronze), only its faint outline while it holds nothing; the prizes the run
 * is for on a soft box. `withoutMark`: the mark has lifted off the column on its way to the book.
 */
export function drawTempoPrizes(scene: Phaser.Scene, column: TempoPrizeColumn, origin: { x: number; y: number }, staffSpace: number, options: { withoutMark?: boolean } = {}): Phaser.GameObjects.Graphics {
  const S = staffSpace;
  const g = scene.add.graphics().setPosition(origin.x, origin.y);
  // a lifted mark takes its lit box with it: drawn again over the lifted mark, the box would hide it
  const lit = [...(options.withoutMark ? [] : [column.mark]), ...column.ticks].filter((p) => p.lit);
  for (const p of lit) g.fillStyle(LIT_FILL, 1).fillRoundedRect(p.box.x, p.box.y, p.box.w, p.box.h, S * 0.4);
  if (!options.withoutMark) metronome(g, column.mark, 0, 0, S, markInk(column.mark), mixed(STAFF_INK, column.mark.lit ? LIT_FILL : PARCHMENT, column.mark.lit ? LIT_ALPHA : PLACEHOLDER_ALPHA));
  for (const t of column.ticks) {
    const faint = mixed(STAFF_INK, t.lit ? LIT_FILL : PARCHMENT, t.lit ? LIT_ALPHA : PLACEHOLDER_ALPHA);
    const left = t.x - t.w / 2, top = t.y - t.h / 2;
    if (t.share <= 0) {
      g.lineStyle(Math.max(1, 0.1 * S), faint, 1).strokeRect(left, top, t.w, t.h);
      continue;
    }
    const ink = t.medal ? MEDAL_INK[t.medal] : null;
    // the outline of the whole tick, then its fill from the foot up to the share it holds
    g.lineStyle(Math.max(1, 0.1 * S), ink?.edge ?? faint, 1).strokeRect(left, top, t.w, t.h);
    const h = t.h * t.share;
    g.fillStyle(ink?.fill ?? mixed(STAFF_INK, PARCHMENT, 0.75), 1).fillRect(left, top + t.h - h, t.w, h);
    if (ink) g.fillStyle(ink.shine, 1).fillRect(left + t.w * 0.2, top + t.h - h + 0.12 * S, t.w * 0.25, Math.min(h * 0.4, 0.5 * S));
  }
  return g;
}

/** The metronome mark in its medal (a faint placeholder before it is won), drawn about its centre, for its flight to the book. */
export function drawMedalMark(scene: Phaser.Scene, bpm: number, medal: Medal | null, won: boolean, centre: { x: number; y: number }, staffSpace: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(centre.x, centre.y);
  const mark = tempoPrizeColumn(staffSpace, 0, { mark: { bpm, medal, won }, bars: [] }, { mark: false, bars: [] }).mark;
  metronome(g, mark, -(mark.box.x + mark.box.w / 2), -(mark.box.y + mark.box.h / 2), staffSpace, markInk(mark), mixed(STAFF_INK, PARCHMENT, PLACEHOLDER_ALPHA));
  return g;
}

/** The staff space a metronome mark of `drawMedalMark` takes to fill a box `height` tall (its column box, padding in). */
export function markSpaceFor(height: number): number {
  return height / (TEMPO_PRIZE.stem + TEMPO_PRIZE.headRy + 2 * TEMPO_PRIZE.pad);
}

function markInk(mark: TempoMarkGlyph): Ink {
  return mark.medal ? MEDAL_INK[mark.medal] : mark.won ? PLAIN_INK : null;
}

/** The mark ♩ = N shifted by (dx, dy): the quarter's head and stem, the equals sign, the number in the staff's pixel digits. */
function metronome(g: Phaser.GameObjects.Graphics, m: TempoMarkGlyph, dx: number, dy: number, S: number, ink: Ink, faint: number): void {
  const { note, equals, digits: d } = m;
  const x = note.x + dx, y = note.y + dy;
  const stemX = x + note.rx - S * 0.08;
  if (!ink) {
    // a quarter's head is filled even as a placeholder: an empty head would read as a half note
    g.fillStyle(faint, 1).fillEllipse(x, y, note.rx * 2, note.ry * 2);
    g.lineStyle(S * 0.12, faint, 1).lineBetween(stemX, y, stemX, note.stemTop + dy);
  } else {
    g.lineStyle(S * 0.3, ink.edge, 1).lineBetween(stemX, y, stemX, note.stemTop + dy);
    g.lineStyle(S * 0.12, ink.fill, 1).lineBetween(stemX, y - S * 0.1, stemX, note.stemTop + dy + S * 0.1);
    g.fillStyle(ink.fill, 1).fillEllipse(x, y, note.rx * 2, note.ry * 2);
    g.lineStyle(S * 0.14, ink.edge, 1).strokeEllipse(x, y, note.rx * 2, note.ry * 2);
    g.fillStyle(ink.shine, 1).fillEllipse(x - note.rx * 0.35, y - note.ry * 0.35, note.rx * 0.6, note.ry * 0.45);
  }
  // the equals sign: two short bars about the number's middle
  const bar = d.height * 0.16, apart = d.height * 0.22;
  for (const by of [d.y + dy - apart, d.y + dy + apart]) {
    if (ink) g.fillStyle(ink.edge, 1).fillRect(equals.x + dx - bar * 0.3, by - bar * 0.8, equals.w + bar * 0.6, bar * 1.6);
    g.fillStyle(ink?.fill ?? faint, 1).fillRect(equals.x + dx, by - bar / 2, equals.w, bar);
  }
  const text = String(m.bpm);
  const cell = d.height / 5;
  digits(g, m.bpm, d.x + dx + ((text.length * 4 - 1) * cell) / 2, d.y + dy, d.height, ink, faint);
}

/**
 * Draws Performance's prize (ft_1_67 rule 8) from `performancePrizeColumn` as the other stages' prizes are drawn: the piece's
 * final double barline in the stage's medal once won, a faint outline of it before; on a soft box while the run is for it.
 * `withoutBarline`: the barline has lifted off the column on its way to the book.
 */
export function drawPerformancePrizes(scene: Phaser.Scene, column: PerformancePrizeColumn, origin: { x: number; y: number }, staffSpace: number, options: { withoutBarline?: boolean } = {}): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(origin.x, origin.y);
  const b = column.barline;
  // once the barline has lifted off, its box goes with it: an empty lit box would read as a prize still standing there
  if (options.withoutBarline) return g;
  if (b.lit) g.fillStyle(LIT_FILL, 1).fillRoundedRect(b.box.x, b.box.y, b.box.w, b.box.h, staffSpace * 0.4);
  barline(g, b, 0, 0, staffSpace, b.medal ? MEDAL_INK[b.medal] : null, mixed(STAFF_INK, b.lit ? LIT_FILL : PARCHMENT, b.lit ? LIT_ALPHA : PLACEHOLDER_ALPHA));
  return g;
}

/** The final double barline in its medal (a faint placeholder before it is won), drawn about its centre, for its flight to the book. */
export function drawMedalBarline(scene: Phaser.Scene, medal: Medal | null, centre: { x: number; y: number }, staffSpace: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(centre.x, centre.y);
  const b = performancePrizeColumn(staffSpace, 0, { barline: { medal } }, { barline: false }).barline;
  barline(g, b, -(b.box.x + b.box.w / 2), -(b.box.y + b.box.h / 2), staffSpace, medal ? MEDAL_INK[medal] : null, mixed(STAFF_INK, PARCHMENT, PLACEHOLDER_ALPHA));
  return g;
}

/** The staff space a barline of `drawMedalBarline` takes to fill a box `height` tall (its column box, padding in). */
export function barlineSpaceFor(height: number): number {
  return height / (BARLINE_PRIZE.height + 2 * BARLINE_PRIZE.pad);
}

/** The two lines shifted by (dx, dy): each filled in the medal with its dark edge round it, or the faint ink before. */
function barline(g: Phaser.GameObjects.Graphics, b: BarlineGlyph, dx: number, dy: number, S: number, ink: Ink, faint: number): void {
  const h = b.bottom - b.top;
  for (const line of [b.thin, b.thick]) {
    const x = line.x + dx, y = b.top + dy;
    if (!ink) {
      g.lineStyle(Math.max(1, 0.1 * S), faint, 1).strokeRect(x, y, line.w, h);
      continue;
    }
    const edge = Math.max(1, 0.12 * S);
    g.fillStyle(ink.edge, 1).fillRect(x - edge, y - edge, line.w + 2 * edge, h + 2 * edge);
    g.fillStyle(ink.fill, 1).fillRect(x, y, line.w, h);
    if (line.w >= 0.5 * S) g.fillStyle(ink.shine, 1).fillRect(x + line.w * 0.2, y + 0.3 * S, line.w * 0.25, h * 0.4);
  }
}

/** The light behind a won prize in the middle of the sheet, and the awaited note's blue, for the sign that a key goes on. */
const HALO = 0xfdf4d6;
const GO_ON_BLUE = 0x2b6cff;

/** A soft light about `box`'s centre, bright under the prize and gone a little past it, so the prize reads over the notes. */
export function drawPrizeHalo(scene: Phaser.Scene, box: { x: number; y: number; w: number; h: number }): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(box.x + box.w / 2, box.y + box.h / 2);
  const rings = 40;
  const reach = box.h * 0.16;
  for (let i = 0; i < rings; i++) {
    const out = reach * (1 - (2 * i) / rings);
    g.fillStyle(HALO, 0.07).fillEllipse(0, 0, box.w * 1.12 + 2 * out, box.h * 1.1 + 2 * out, 64);
  }
  return g;
}

/** The sign that a piano key goes on: three white keys with their two black ones, `height` tall about `centre`; `arrow` apart, so it can move. */
export function drawGoOnKeys(scene: Phaser.Scene, centre: { x: number; y: number }, height: number): { keys: Phaser.GameObjects.Graphics; arrow: Phaser.GameObjects.Graphics } {
  const keyH = height * 0.6, keyW = keyH * 0.42, top = height / 2 - keyH;
  const line = Math.max(1, height * 0.035);
  const keys = scene.add.graphics().setPosition(centre.x, centre.y);
  // on a card of the light's paper, so the notes behind never run into the keys
  keys.fillStyle(HALO, 0.92).fillRoundedRect(-2.4 * keyW, -height * 0.62, 4.8 * keyW, height * 1.24, height * 0.14);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1.5) * keyW;
    keys.fillStyle(0xffffff, 1).fillRect(x, top, keyW, keyH);
    keys.lineStyle(line, STAFF_INK, 1).strokeRect(x, top, keyW, keyH);
  }
  for (const x of [-0.5, 0.5]) keys.fillStyle(STAFF_INK, 1).fillRect((x - 0.3) * keyW, top, keyW * 0.6, keyH * 0.58);
  const a = height * 0.2;
  const arrow = scene.add.graphics().setPosition(centre.x, centre.y);
  arrow.fillStyle(GO_ON_BLUE, 1).fillTriangle(-a, -height / 2, a, -height / 2, 0, -height / 2 + a * 1.3);
  return { keys, arrow };
}
