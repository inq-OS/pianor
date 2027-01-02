import type { Chart } from '../chart';
import type { SlipTime } from '../learn/slipQuest';
import type { NoteGlyph, StaffLayout } from './staffTypes';

/**
 * How wide the two lengths under the note of a wrong length are (ft_1_68.AC12): as written, from its head to the head of the next
 * note of its own hand, whatever the other hand strikes between them, and as it was heard by the same measure, to the end of its
 * bar at most. `shown` is the chart `layout` draws. Null where the note is not on the staff.
 */
export function slipSpan(layout: Pick<StaffLayout, 'notes' | 'bars'>, shown: Chart, note: { readonly track: string; readonly tick: number }, time: Pick<SlipTime, 'written' | 'heard'>): { glyph: NoteGlyph; written: number; heard: number } | null {
  const glyphAt = (tick: number) => {
    const index = shown.notes.findIndex((n) => n.track === note.track && n.tick === tick);
    return layout.notes.find((n) => n.index === index);
  };
  // a slip in time is always of two notes that follow each other in one bar (`timeSlips`)
  const glyph = glyphAt(note.tick), next = glyphAt(note.tick + time.written);
  const bar = layout.bars.find((b) => b.index === glyph?.bar);
  if (!glyph || !next || !bar) return null;
  const written = next.x - glyph.x;
  return { glyph, written, heard: Math.min(written * (time.heard / time.written), bar.x + bar.width - glyph.x) };
}
