import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';

/**
 * Stone drawn by hand, after the rocks of the 1991 game (mi2-bg-1-058, mi2-bg-0-018): big faces in a few flat tones, strokes
 * and ink. A scene says of each pixel how light its face is (`Mark`); nothing here falls off smoothly.
 */

/** What the draughtsman is told of a place on the stone: how light it is (0 to 1), which face it belongs to, how its strokes run, and the colours it is drawn in. */
export interface Mark { light: number; face: number; way: 'out' | 'along' | 'down'; run: readonly number[]; ink?: boolean }
/** The colours of the ink, how many tones the light is told in (each two places of a run), where strokes that go `out` fan out from, and how large the strokes are. */
interface Drawn { ink: readonly number[]; tones: number; from: { x: number; y: number }; size: number }

/** How the pencil runs at a pixel, from 0 to 1: fans out from the stalk on the underside, follows the beds of the walls, falls down the stalk. */
function stroke(way: Mark['way'], x: number, y: number, from: { x: number; y: number }): number {
  if (way === 'out') {
    const dx = x - from.x, dy = (y - from.y) * 1.5, turn = Math.atan2(dy, dx), far = Math.hypot(dx, dy);
    return 0.65 * noise2(turn * 26 + 90, far / 34, 260) + 0.35 * noise2(turn * 60 + 200, far / 17, 261);
  }
  const along = way === 'down' ? y : x + 0.3 * y, across = way === 'down' ? x + 0.1 * (x - from.x) * (y / 90) : y - 0.22 * x;
  return 0.65 * noise2(across / 3.4 + 90, along / 24, 262) + 0.35 * noise2(across / 1.7 + 90, along / 11, 263);
}
/**
 * Draws the stone by hand, as the 1991 game's rocks are: a few flat tones that tooth into each other along the strokes, never
 * a smooth fall of light; ink where two faces meet, thick and thin and now and then broken off, with a pale lip beside it.
 */
export function drawStone(marks: readonly (Mark | undefined)[], w: number, { ink: inks, tones, from, size }: Drawn, put: (i: number, colour: number) => void): void {
  const ink = (i: number): number => {
    const a = marks[i], x = i % w, y = Math.floor(i / w), press = noise2(x / (21 * size), y / (17 * size), 264);
    if (!a) return 0;
    const meets = (j: number): boolean => { const b = marks[j]; return !!b && b.face !== a.face && b.way === a.way; };
    return press > 0.44 && (meets(i + 1) || meets(i + w)) ? 1 : press > 0.58 && (meets(i - 1) || meets(i - w)) ? 1 : 0;
  };
  const lines = marks.map((_, i) => ink(i));
  marks.forEach((m, i) => {
    if (!m) return;
    if (m.ink || lines[i]) { put(i, inks[m.ink || m.light < 0.12 ? 0 : 1]!); return; }
    const lip = m.light > 0.1 && (lines[i - w] || lines[i - 1]) ? 1 : 0, dark = lines[i + w] || lines[i + 1] || lines[i + 2 * w] ? 1 : 0;
    const level = Math.floor(clamp01(m.light) * tones + 0.5 + (m.way === 'out' ? 2.3 : 1.7) * (stroke(m.way, (i % w) / size, Math.floor(i / w) / size, from) - 0.5) + lip - dark);
    // the brush's own roughness: single dabs a shade off the tone they lie in, thicker where the stroke runs dry
    const x = i % w, y = Math.floor(i / w), dry = level < 2 ? 0 : 0.5 * noise2(x / 9, y / 9, 266), dab = hash2(x, y, 267), rough = dab < dry * 0.5 ? -1 : dab > 1 - dry * 0.5 ? 1 : 0;
    put(i, m.run[Math.max(0, Math.min(m.run.length - 1, 2 * level + rough))]!);
  });
}
