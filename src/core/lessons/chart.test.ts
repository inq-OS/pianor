// Covers ft_1_39.AC3, ft_1_39.AC9, ft_1_39.AC10.
import { describe, expect, it } from 'vitest';
import { parseNoteName } from '../chart/pitch.ts';
import { layoutStaff } from '../layout/staff.ts';
import { lessonChart, remindsOfSigns } from './chart.ts';
import { lessonItems } from './lesson.ts';
import { lessonSourceSchema } from './source.ts';

describe('lessonChart', () => {
  it('ft_1_39.AC3 draws the notes to copy as quarters on the treble staff, four to a bar', () => {
    const chart = lessonChart({ shown: [60, 62, 64, 65, 67], answer: [60, 62, 64, 65, 67], played: 2 }, false);
    expect(chart.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67]);
    expect(chart.notes.map((n) => n.bar)).toEqual([0, 0, 0, 0, 1]);
    expect(chart.bars).toHaveLength(2);
    expect(chart.tracks[0]!.clef).toBe('treble');
  });

  it('ft_1_39.AC3 shows an asked item as its shown note and only the answer played so far', () => {
    const now = { shown: [60], answer: [60, 62, 64, 65, 67, 69, 71, 72], played: 3 };
    expect(lessonChart(now, true).notes.map((n) => n.midi)).toEqual([60, 62, 64]);
    expect(lessonChart({ shown: [64], answer: [65], played: 0 }, true).notes.map((n) => n.midi)).toEqual([64]);
  });

  it('spells black keys as sharps and puts a low note on the bass staff', () => {
    const chart = lessonChart({ shown: [66], answer: [66], played: 0 }, false);
    expect(chart.notes[0]!.spelling).toEqual({ step: 'F', alter: 1, octave: 4 });
    expect(lessonChart({ shown: [48], answer: [48], played: 0 }, false).tracks[0]!.clef).toBe('bass');
  });

  it('ft_1_39.AC9 writes notes as the item spells them, under its key signature', () => {
    const [flat] = lessonItems({ kind: 'read', of: [{ notes: 'Bb4 A4', fifths: -1 }, { notes: 'Bb4 A4 G4', fifths: -1 }] }, 's', 1);
    const chart = lessonChart({ ...flat!, played: 0 }, true);
    expect(chart.notes[0]!.spelling).toEqual({ step: 'B', alter: -1, octave: 4 });
    expect(chart.keyMap[0]!.fifths).toBe(-1);
  });

  it('ft_1_39.AC10 shows a phrase to read whole, and notes far on both sides of middle C on the grand staff', () => {
    const chart = lessonChart({ shown: [53, 60, 67], answer: [53, 60, 67], read: true, played: 1 }, true);
    expect(chart.notes.map((n) => [n.midi, n.track])).toEqual([[53, 'left'], [60, 'play'], [67, 'play']]);
    expect(chart.tracks.map((t) => t.clef)).toEqual(['treble', 'bass']);
    // B3 under middle C stays on the treble staff
    expect(lessonChart({ shown: [59, 60], answer: [59, 60], played: 0 }, false).tracks).toHaveLength(1);
  });

  it('ft_1_39.AC12 writes a chord\'s notes on one beat after the note shown, and the finger at its note', () => {
    const chord = { shown: [60], answer: [67, 60, 64], chords: [3], played: 3 };
    expect(lessonChart(chord, true).notes.map((n) => [n.midi, n.tick])).toEqual([[60, 0], [67, 480], [60, 480], [64, 480]]);
    expect(lessonChart({ shown: [60, 60, 64, 67], answer: [60, 60, 64, 67], chords: [1, 3], played: 0 }, false).notes.map((n) => n.tick)).toEqual([0, 480, 480, 480]);
    const finger = lessonChart({ shown: [48], answer: [55], fingers: { shown: [5], answer: [1] }, hand: 'L', played: 1 }, true);
    expect(finger.notes.map((n) => n.finger)).toEqual([5, 1]);
    expect(finger.tracks.map((t) => t.hand)).toEqual(['LH']);
  });

  it('ft_1_39.AC9 writes a chord\'s flat again after the note that has it, but not where notes are read from the staff', () => {
    const notes = [70, 64, 67, 70], names = ['Bb4', 'E4', 'G4', 'Bb4'].map(parseNoteName);
    const chart = lessonChart({ shown: notes, answer: notes, spelled: { shown: names, answer: names }, chords: [1, 3], played: 0, read: true }, false);
    // a teacher's own lesson, as the studio keeps it: with items to read, with others, and with none
    const own = (task: object) => lessonSourceSchema.parse({ schemaVersion: 2, id: 'own', version: 1, topic: 'G8', needs: [], steps: [{ kind: 'copy', blocks: [{ type: 'staff', notes, marks: [] }, { type: 'task' }] }, { kind: 'check', blocks: [{ type: 'task', ...task }] }] });
    const signs = (task: object) => layoutStaff(chart, { viewport: { width: 1200, height: 400 }, reminders: remindsOfSigns(own(task)) }).notes.map((n) => n.accidental?.alter ?? null);
    const written = (task: object) => signs(task).filter((alter) => alter !== null).length;
    expect(written({ items: { kind: 'seventh', kinds: ['halfDiminishedSeventh'] }, count: 5 })).toBe(2);
    expect(written({})).toBe(2);
    expect(written({ items: { kind: 'read', of: [{ notes: 'C4 D4' }, { notes: 'D4 E4' }] }, count: 5 })).toBe(1);
  });
});

it('ft_1_39.AC12 a slash chord is asked on both staves from the start, before its bass is played', () => {
  const [over] = lessonItems({ kind: 'slash' }, 's', 1);
  expect(lessonChart({ ...over!, played: 0 }, true).tracks.map((track) => track.clef)).toEqual(['treble', 'bass']);
});

it('ft_1_39.AC12 a chord begun on the last beat stays in its bar, and the next bar comes with the chord after it', () => {
  const four = { shown: [60], answer: [60, 64, 67, 67, 71, 74, 69, 72, 76, 65, 69, 72], chords: [3, 3, 3, 3] };
  expect([6, 7, 8, 9].map((played) => lessonChart({ ...four, played }, true).bars.length)).toEqual([1, 1, 1, 2]);
});
