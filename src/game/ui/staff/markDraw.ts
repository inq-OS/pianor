import type Phaser from 'phaser';
import { accidentalKind } from '../../../core/layout/accidentals';
import type { ArticulationGlyph, HairpinGlyph } from '../../../core/layout/staffTypes';
import { ACCIDENTAL_STROKES } from './glyphs';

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
