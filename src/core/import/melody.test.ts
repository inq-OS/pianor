import { describe, expect, it } from 'vitest';
import type { AudioNote } from './audioNotes';
import { leadLine } from './melody';

const note = (start: number, end: number, midi: number, strength = 0.7): AudioNote => ({ start, end, midi, strength });

describe('the lead line of a recording (ft_Y_23)', () => {
  it('ft_Y_23.AC3 takes the highest strong note of each moment and keeps the others to show', () => {
    const lead = leadLine([note(0, 1, 69), note(0.02, 1, 57), note(0.03, 1, 76, 0.2), note(1, 2, 72)]);
    expect(lead.map((l) => l.midi)).toEqual([69, 72]);
    expect(lead[0]!.others).toEqual([76, 57]);
  });

  it('ft_Y_23.AC3 ends a lead where the next one begins', () => {
    const lead = leadLine([note(0, 3, 69), note(1, 2, 71)]);
    expect(lead.map((l) => [l.start, l.end, l.midi])).toEqual([[0, 1, 69], [1, 2, 71]]);
  });

  it('ft_Y_23.AC3 does not let a low note cut a lead that still sounds, but a higher or near one does', () => {
    const held = [note(0, 4, 74)];
    expect(leadLine([...held, note(1, 1.5, 60)]).map((l) => [l.midi, l.end])).toEqual([[74, 4]]);
    expect(leadLine([...held, note(1, 1.5, 70)]).map((l) => [l.midi, l.end])).toEqual([[74, 1], [70, 1.5]]);
    expect(leadLine([...held, note(1, 1.5, 80)]).map((l) => l.midi)).toEqual([74, 80]);
    // a low note after the lead ended is a new lead
    expect(leadLine([note(0, 1, 74), note(1.2, 1.7, 60)]).map((l) => l.midi)).toEqual([74, 60]);
  });

  it('ft_Y_23.AC3 keeps only the pitches of the range and drops leads that are cut too short', () => {
    expect(leadLine([note(0, 1, 40), note(1, 2, 72)]).map((l) => l.midi)).toEqual([72]);
    expect(leadLine([note(0, 1, 40), note(1, 2, 72)], { lowMidi: 30 }).map((l) => l.midi)).toEqual([40, 72]);
    expect(leadLine([note(0, 1, 70), note(0.04, 1.5, 72)], { momentSeconds: 0.01 }).map((l) => l.midi)).toEqual([72]);
  });
});
