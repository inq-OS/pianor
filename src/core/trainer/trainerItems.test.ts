// Covers ft_1_51.AC10 (the ear trainer's and the scale trainer's items in the record).
import { describe, expect, it } from 'vitest';
import { earItem, earItemOf, earNotesOf, intervalLabel, shapeItem, shapeOfItem } from './trainerItems';
import { emptyRecord, ItemTally, itemTrouble, keepAnswers } from './practiceRecord';
import { practiceRecordSchema } from './noteBook';

describe('ear and scale items (ft_1_51.AC10)', () => {
  it('ft_1_51.AC10: a note heard is its key; two notes are the interval between them, from any first note', () => {
    expect(earItem([65])).toBe('ear:65');
    expect(earItem([60, 67])).toBe('ear:up7');
    expect(earItem([67, 60])).toBe('ear:down7');
    expect(earItem([62, 69])).toBe(earItem([60, 67]));
    expect(earItemOf('ear:65')).toEqual({ midi: 65 });
    expect(earItemOf('ear:down3')).toEqual({ semitones: -3 });
    expect(earItemOf('note:65')).toBeNull();
  });

  it('ft_1_51.AC10: a drilled interval starts on a key of the step and stays on the keyboard', () => {
    expect(earNotesOf('ear:65', [60], 's')).toEqual([65]);
    const notes = earNotesOf('ear:up7', [60, 62, 93], 's')!;
    expect(notes[1]! - notes[0]!).toBe(7);
    expect([60, 62]).toContain(notes[0]);
    expect(earNotesOf('ear:down4', [36], 's')).toEqual([72, 68]);
    expect(earNotesOf('shape:0_major_scale_RH', [60], 's')).toBeNull();
  });

  it('ft_1_51.AC10: intervals are named short, with their way', () => {
    expect([intervalLabel(7), intervalLabel(-3), intervalLabel(12), intervalLabel(14), intervalLabel(24), intervalLabel(-27)]).toEqual(['+P5', '-m3', '+P8', '+P8+M2', '+P8+P8', '-P8+P8+m3']);
  });

  it('ft_1_51.AC10: a scale or triad is its key, mode, shape and hand, and back', () => {
    const choice = { fifths: -3, mode: 'minor', shape: 'scale', hand: 'LH' } as const;
    expect(shapeItem(choice)).toBe('shape:-3_minor_scale_LH');
    expect(shapeOfItem(shapeItem(choice))).toEqual(choice);
    expect(shapeOfItem('ear:65')).toBeNull();
    // a key the record accepts, ranked on its own kind
    const book = keepAnswers(emptyRecord(), Array.from({ length: 3 }, () => ({ item: shapeItem(choice), firstTry: false })), '2000-01-10T10:00:00.000Z', (iso) => iso.slice(0, 10));
    expect(itemTrouble(book, 'shape').map((r) => r.item)).toEqual(['shape:-3_minor_scale_LH']);
    const ears = keepAnswers(book, [{ item: 'ear:down12', firstTry: true, latencyMs: 900 }, { item: 'ear:96', firstTry: false }], '2000-01-10T10:00:00.000Z', (iso) => iso.slice(0, 10));
    expect(practiceRecordSchema.parse(ears)).toEqual(ears);
  });

  it('ft_1_51.AC10: after hide, a wrong press belongs to nothing (a scale switcher round keeps nothing)', () => {
    const tally = new ItemTally();
    tally.show('shape:0_major_scale_RH', 0);
    tally.hide();
    tally.miss();
    tally.right(100);
    expect(tally.take()).toEqual([]);
  });
});
