import type Phaser from 'phaser';
import type { Clef } from '../../../core/chart/pitch';
import { accidentalKind } from '../../../core/layout/accidentals';
import type { ArticulationGlyph, HairpinGlyph } from '../../../core/layout/staffTypes';
import { ACCIDENTAL_STROKES, BASS_CLEF_BALL, BASS_CLEF_DOTS, BASS_CLEF_STROKE, CODA_CROSS, CODA_OVAL, SEGNO_DOTS, SEGNO_SLASH, SEGNO_STROKE, TREBLE_CLEF_STROKE, type Pt } from './glyphs';

/**
 * An articulation mark at its place, `S` pixels to a staff space: a staccato dot, a staccatissimo wedge pointing at its head,
 * a tenuto line, an accent (opening to the left), a marcato hat or a fermata, an arc over a dot (core_09.AC79, AC84). The
 * staff and the piece maker's faint preview draw the same shape.
 */
export function drawArticulation(g: Phaser.GameObjects.Graphics, mark: ArticulationGlyph, S: number, color: number, alpha = 1): void {
  const { x, y, width: w, height: h } = mark;
  if (mark.kind === 'staccato') g.fillStyle(color, alpha).fillCircle(x, y, S * 0.17);
  else if (mark.kind === 'staccatissimo') {
    const tip = mark.below ? y - h / 2 : y + h / 2, wide = mark.below ? y + h / 2 : y - h / 2;
    g.fillStyle(color, alpha).fillTriangle(x - w / 2, wide, x + w / 2, wide, x, tip);
  } else if (mark.kind === 'tenuto') g.lineStyle(Math.max(2, S * 0.16), color, alpha).lineBetween(x - w / 2, y, x + w / 2, y);
  else if (mark.kind === 'marcato') {
    g.lineStyle(Math.max(1.5, S * 0.16), color, alpha).beginPath();
    g.moveTo(x - w / 2, y + h / 2).lineTo(x, y - h / 2).lineTo(x + w / 2, y + h / 2);
    g.strokePath();
  } else if (mark.kind === 'accent') {
    g.lineStyle(Math.max(1.5, S * 0.12), color, alpha).beginPath();
    g.moveTo(x - w / 2, y - h / 2).lineTo(x + w / 2, y).lineTo(x - w / 2, y + h / 2);
    g.strokePath();
  } else {
    g.lineStyle(Math.max(1.5, S * 0.14), color, alpha).beginPath();
    g.arc(x, y + h / 2, w / 2, Math.PI, 2 * Math.PI, false);
    g.strokePath();
    g.fillStyle(color, alpha).fillCircle(x, y + h / 2 - S * 0.12, S * 0.15);
  }
}

/** A sharp, flat or natural centred on (cx, cy), drawn from its strokes (`ACCIDENTAL_STROKES`), at `scale` of its size (a grace's is smaller). */
export function drawAccidental(g: Phaser.GameObjects.Graphics, alter: number, cx: number, cy: number, staffSpace: number, color: number, scale = 1, alpha = 1): void {
  const S = staffSpace * scale;
  for (const stroke of ACCIDENTAL_STROKES[accidentalKind(alter)]) {
    g.lineStyle(Math.max(scale < 1 ? 1.5 : 2, stroke.width * S), color, alpha).beginPath();
    stroke.points.forEach((p, i) => (i === 0 ? g.moveTo(cx + p.x * S, cy + p.y * S) : g.lineTo(cx + p.x * S, cy + p.y * S)));
    g.strokePath();
  }
}

/** A hairpin's two lines (core_09.AC86), `S` pixels to a staff space. */
export function drawHairpin(g: Phaser.GameObjects.Graphics, pin: HairpinGlyph, S: number, color: number, alpha = 1): void {
  g.lineStyle(Math.max(1.5, S * 0.12), color, alpha);
  for (const side of [-0.5, 0.5]) g.lineBetween(pin.x1, pin.y + side * pin.open1, pin.x2, pin.y + side * pin.open2);
}

/** A clef from its top left corner, `space` pixels to a staff space; one inside the music is smaller by its `scale` (core_09.AC90). */
export function drawClef(g: Phaser.GameObjects.Graphics, clef: { clef: Clef; x: number; y: number; scale?: number }, space: number, color: number, alpha = 1): void {
  const S = space * (clef.scale ?? 1), treble = clef.clef === 'treble';
  g.lineStyle(S * (treble ? 0.3 : 0.32), color, alpha).beginPath();
  (treble ? TREBLE_CLEF_STROKE : BASS_CLEF_STROKE).forEach((p, i) => (i === 0 ? g.moveTo(clef.x + p.x * S, clef.y + p.y * S) : g.lineTo(clef.x + p.x * S, clef.y + p.y * S)));
  g.strokePath();
  if (treble) return;
  g.fillStyle(color, alpha).fillCircle(clef.x + BASS_CLEF_BALL.x * S, clef.y + BASS_CLEF_BALL.y * S, BASS_CLEF_BALL.r * S);
  for (const dot of BASS_CLEF_DOTS) g.fillCircle(clef.x + dot.x * S, clef.y + dot.y * S, S * 0.2);
}

/** The segno or the coda round its middle (core_09.AC91), `S` pixels to a staff space. */
export function drawRoadSign(g: Phaser.GameObjects.Graphics, sign: 'segno' | 'coda', x: number, y: number, S: number, color: number, alpha = 1): void {
  const stroke = (path: readonly Pt[], width: number): void => {
    g.lineStyle(width, color, alpha).beginPath();
    path.forEach((p, i) => (i === 0 ? g.moveTo(x + p.x * S, y + p.y * S) : g.lineTo(x + p.x * S, y + p.y * S)));
    g.strokePath();
  };
  if (sign === 'segno') {
    stroke(SEGNO_STROKE, S * 0.2);
    stroke(SEGNO_SLASH, S * 0.13);
    g.fillStyle(color, alpha);
    for (const dot of SEGNO_DOTS) g.fillCircle(x + dot.x * S, y + dot.y * S, S * 0.13);
    return;
  }
  g.lineStyle(S * 0.2, color, alpha).strokeEllipse(x, y, CODA_OVAL.width * S, CODA_OVAL.height * S);
  for (const line of CODA_CROSS) stroke(line, S * 0.13);
}
