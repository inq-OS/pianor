/**
 * The three answers of a pick (core_17 rule 11) side by side at the foot of a lesson's picture, under its staff and its keys;
 * notes and keys stand higher than words, and take the room of a staff that is not there. Pure; layout cells.
 */
import { lessonChart } from '../lessons/chart';
import type { AskedKeys, PickKind } from '../lessons/source';
import { answerNames } from '../studio/ownAnswer';
import type { Rect } from './rect';
import type { StaffLayout, StaffLayoutOptions } from './staff';
import { layoutOnOnePage, type StaffAsked } from './staffSettings';

const CARDS = { side: 8, gap: 6, foot: 3, widest: 110, words: 40, notes: 62, alone: 84 } as const;

/** The cards on a picture `width` wide and `rows` high; `beside`, the step shows a staff or keys of its own over them. */
export function pickCards(width: number, rows: number, of: PickKind, beside: boolean): Rect[] {
  const w = Math.min(CARDS.widest, Math.floor((width - 2 * CARDS.side - 2 * CARDS.gap) / 3));
  const h = Math.min(rows, of === 'words' ? CARDS.words : of === 'keys' ? CARDS.words + 6 : beside ? CARDS.notes : CARDS.alone);
  const x = Math.floor((width - 3 * w - 2 * CARDS.gap) / 2);
  // with nothing over them they stand in the middle of the picture
  const y = beside ? rows - h - CARDS.foot : Math.floor((rows - h) / 2);
  return [0, 1, 2].map((i) => ({ x: x + i * (w + CARDS.gap), y, w, h }));
}

/** An answer's notes on a small staff of `viewport`, with no time signature: they are read, not counted. */
export function pickStaffLayout(ask: AskedKeys, viewport: StaffLayoutOptions['viewport'], options: Omit<StaffLayoutOptions, 'viewport'>, settings: StaffAsked): StaffLayout {
  const names = answerNames(ask), { notes, chords } = ask;
  const chart = lessonChart({ shown: notes, answer: notes, spelled: { shown: names, answer: names }, ...(chords ? { chords } : {}), played: 0 }, false);
  return { ...layoutOnOnePage(chart, { ...options, viewport, allPlayTracks: true }, settings), timeSignatures: [] };
}
