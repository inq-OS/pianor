import { isBlackKey } from '../../src/core/chart/pitch.ts';
import { rgbPng } from './png.ts';
import { keyboardLayout } from '../../src/io/mock/keyboardLayout.ts';
import { fingerView, keyboardRangeFor, type FingerPlacement, type FingerMark, type KeyboardRange, marksOffKeyboard, handSpan } from '../../src/core/layout/fingerMarks.ts';

/**
 * A preview picture of finger marks (ft_1_44 slice 0): for each chord of a progression, a staff with the chords so far and
 * the on-screen keyboard with the finger marks on it, older chords fading and tie lines between a finger's positions.
 * Symbols only: finger numbers in the dots, the chord's place as a small number by the dot. Preview, not the game's own drawing.
 */

/** C major, then F over C, then G over D (the teacher's three chords), then A major to show a black key; right hand. */
export const EXAMPLE: FingerPlacement[][] = [
  [{ midi: 60, finger: 1 }, { midi: 64, finger: 3 }, { midi: 67, finger: 5 }],
  [{ midi: 60, finger: 1, slot: 3 }, { midi: 65, finger: 2 }, { midi: 69, finger: 5, slot: 2 }],
  [{ midi: 62, finger: 1, slot: 4 }, { midi: 67, finger: 2 }, { midi: 71, finger: 5 }],
  [{ midi: 69, finger: 1 }, { midi: 73, finger: 3 }, { midi: 76, finger: 5 }],
];

const FINGER_COLOUR = [0, 0xd55e00, 0xf0e442, 0x009e73, 0x0072b2, 0xcc79a7];
const GLYPHS: Record<string, string> = {
  '1': '010,110,010,010,111', '2': '110,001,010,100,111', '3': '110,001,010,001,110',
  '4': '101,101,111,001,001', '5': '111,100,110,001,110',
};

type Rgb = [number, number, number];
const rgb = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

class Canvas {
  readonly data: Uint8Array;
  constructor(readonly w: number, readonly h: number, bg: number) {
    this.data = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) this.data.set(rgb(bg), i * 3);
  }
  px(x: number, y: number, colour: number, a = 1): void {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const c = rgb(colour);
    for (let k = 0; k < 3; k++) this.data[(y * this.w + x) * 3 + k] = Math.round(this.data[(y * this.w + x) * 3 + k]! * (1 - a) + c[k]! * a);
  }
  rect(x: number, y: number, w: number, h: number, colour: number, a = 1): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, colour, a);
  }
  disc(cx: number, cy: number, r: number, colour: number, a = 1): void {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) this.px(cx + i, cy + j, colour, a);
  }
  ring(cx: number, cy: number, r: number, colour: number, a = 1): void {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = i * i + j * j; if (d <= r * r && d > (r - 2) * (r - 2)) this.px(cx + i, cy + j, colour, a); }
  }
  line(x0: number, y0: number, x1: number, y1: number, colour: number, a = 1, thick = 2): void {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let s = 0; s <= n; s++) this.rect(x0 + ((x1 - x0) * s) / n - thick / 2, y0 + ((y1 - y0) * s) / n - thick / 2, thick, thick, colour, a);
  }
  digit(ch: string, x: number, y: number, scale: number, colour: number, a = 1): void {
    GLYPHS[ch]!.split(',').forEach((row, j) => [...row].forEach((bit, i) => { if (bit === '1') this.rect(x + i * scale, y + j * scale, scale, scale, colour, a); }));
  }
}

const WHITE = 0xf4efe0, BLACK = 0x22222c, EDGE = 0x6a6258, PAPER = 0xe9dcb8, INK = 0x2a2420;

function markPosition(mark: FingerMark, geometry: ReturnType<typeof keyboardLayout>, left: number, keyW: number, top: number, whiteH: number, blackH: number): { x: number; y: number } {
  const key = geometry.keys.find((k) => k.midi === mark.midi)!;
  // a slot is a place along the key: 0 at the front edge, the last deep between the black keys
  const x = left + (key.x + key.width / 2) * keyW;
  const front = (key.black ? top + blackH : top + whiteH) - 30, back = top + 28;
  const y = front + ((back - front) * mark.slot) / (mark.slotCount - 1);
  return { x, y };
}

/** The staff step of a natural note: 0 is the bottom line E4 of the treble staff, each step a line or space up. */
function stepOf(midi: number): number {
  const names = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
  return (Math.floor(midi / 12) - 1) * 7 + names[midi % 12]! - (4 * 7 + 2);
}

/** One panel: the staff of the chords so far (the focus one boxed) above the keyboard with its marks. */
function panel(c: Canvas, y0: number, chords: FingerPlacement[][], focus: number, range: KeyboardRange, hand: boolean): void {
  const view = fingerView(chords, focus);
  // staff
  const staffX = 40, gap = 20, staffW = 1200, bottom = y0 + 190;
  for (let l = 0; l < 5; l++) c.rect(staffX, bottom - l * gap, staffW, 2, INK);
  chords.slice(0, focus).forEach((chord, idx) => {
    const x = staffX + 120 + idx * 260;
    const opacity = idx + 1 === focus ? 1 : idx + 2 === focus ? 0.7 : idx + 3 === focus ? 0.5 : 0.35;
    if (idx + 1 === focus) c.rect(x - 50, bottom - 4 * gap - 60, 100, 4 * gap + 120, 0x8fb4e8, 0.3);
    for (const p of chord) {
      const step = stepOf(p.midi);
      const cy = bottom - (step * gap) / 2;
      if (step <= -2) for (let l = -2; l >= step; l -= 2) c.rect(x - 18, bottom - (l * gap) / 2, 36, 2, INK, opacity);
      c.disc(x, cy, 13, FINGER_COLOUR[p.finger]!, opacity);
      c.ring(x, cy, 13, INK, opacity);
      c.digit(String(p.finger), x + 20, cy - 10, 4, INK, 1);
      if (isBlackKey(p.midi)) { c.rect(x - 26, cy - 6, 2, 12, INK, opacity); c.rect(x - 21, cy - 6, 2, 12, INK, opacity); c.rect(x - 29, cy - 2, 12, 2, INK, opacity); c.rect(x - 29, cy + 3, 12, 2, INK, opacity); }
    }
  });
  // keyboard
  const { low, high } = keyboardRangeFor(chords, range);
  const geometry = keyboardLayout(low, high);
  const off = marksOffKeyboard(view.marks, { low, high });
  const onKeys = (m: FingerMark): boolean => m.midi >= low && m.midi <= high;
  const keyW = Math.min(150, Math.floor(1200 / geometry.whiteCount)), left = 40, top = y0 + 250, whiteH = 150, blackH = 92;
  for (const k of geometry.keys.filter((k) => !k.black)) {
    c.rect(left + k.x * keyW, top, keyW, whiteH, WHITE);
    c.rect(left + k.x * keyW, top, 2, whiteH, EDGE);
  }
  c.rect(left, top + whiteH - 2, geometry.whiteCount * keyW, 2, EDGE);
  for (const k of geometry.keys.filter((k) => k.black)) c.rect(left + k.x * keyW, top, k.width * keyW, blackH, BLACK);
  // the hand's grey shadow over the keys the newest chord covers (toggle), under the marks
  const span = hand ? handSpan(view) : null;
  if (span) {
    const lo = geometry.keys.find((k) => k.midi === span.low)!, hi = geometry.keys.find((k) => k.midi === span.high)!;
    const x0 = left + (lo.x - 0.3) * keyW, x1 = left + (hi.x + hi.width + 0.3) * keyW;
    c.rect(x0, top + 12, x1 - x0, whiteH - 12, 0x3a3a46, 0.28);
  }
  // ties first, then marks over them
  for (const t of view.ties.filter((t) => onKeys(t.from) && onKeys(t.to))) {
    const a = markPosition(t.from, geometry, left, keyW, top, whiteH, blackH);
    const b = markPosition(t.to, geometry, left, keyW, top, whiteH, blackH);
    c.line(a.x, a.y, b.x, b.y, FINGER_COLOUR[t.finger]!, t.opacity * 0.85, 4);
  }
  const dot = Math.max(16, Math.min(30, Math.round(keyW * 0.26)));
  for (const m of view.marks.filter(onKeys).sort((p, q) => p.chord - q.chord)) {
    const p = markPosition(m, geometry, left, keyW, top, whiteH, blackH);
    c.disc(p.x, p.y, dot, FINGER_COLOUR[m.finger]!, m.opacity);
    c.ring(p.x, p.y, dot, INK, m.opacity);
    if (view.rings.includes(m)) c.ring(p.x, p.y, dot + 6, INK, m.opacity); // a finger that stays on its key
    c.digit(String(m.finger), p.x - 6, p.y - 10, 4, m.finger === 2 ? INK : 0xffffff, 1);
    c.rect(p.x + 12, p.y + 4, 16, 20, 0xffffff, 0.9 * m.opacity); c.digit(String(m.chord), p.x + 14, p.y + 7, 3, INK, 1);
  }
  // marks off the keyboard: a black arrow at that edge, a small dot with the finger number for each finger
  for (const [side, marks] of [['below', off.below], ['above', off.above]] as const) {
    if (marks.length === 0) continue;
    const dir = side === 'above' ? 1 : -1;
    const edge = side === 'above' ? left + geometry.whiteCount * keyW : left;
    const y = top + whiteH - 36;
    for (let i = 0; i < 26; i++) { const half = Math.round((26 - i) * 0.7); c.rect(dir > 0 ? edge - 32 + i : edge + 32 - i - 1, y - half, 1, 2 * half + 1, INK); }
    [...new Set(marks.map((m) => m.finger))].forEach((finger, n) => {
      const cx = edge - dir * 22, cy = y - 40 - n * 38;
      c.disc(cx, cy, 16, FINGER_COLOUR[finger]!);
      c.ring(cx, cy, 16, INK);
      c.digit(String(finger), cx - 4, cy - 7, 3, finger === 2 ? INK : 0xffffff, 1);
    });
  }
}

/** The preview picture (RGB PNG bytes): one panel for each chord in focus, 1 to `chords.length`. */
export function fingerMarksSheet(chords: FingerPlacement[][] = EXAMPLE, range: KeyboardRange = 'default', hand = false): Uint8Array {
  const panelH = 430;
  const c = new Canvas(1280, panelH * chords.length + 20, PAPER);
  chords.forEach((_, i) => panel(c, 10 + i * panelH, chords, i + 1, range, hand));
  return rgbPng(c.w, c.h, (() => {
    const raw = new Uint8Array(c.h * (1 + c.w * 3));
    for (let y = 0; y < c.h; y++) raw.set(c.data.subarray(y * c.w * 3, (y + 1) * c.w * 3), y * (1 + c.w * 3) + 1);
    return raw;
  })());
}
