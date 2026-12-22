// Covers core_08 rule 22: a chord's fingers read from the wrong end of their column.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema';
import { midiToSpelling } from '../chart/pitch';
import { chordFingersUpright } from './chordFingers';
import { musicXmlToChart } from './musicxml';

type Fingered = [midi: number, finger: number];
/** One chord, its notes from the lowest. */
const chord = (track: 'LH' | 'RH', ...held: Fingered[]): Chart['notes'] =>
  held.map(([midi, finger]) => ({ tick: 0, dur: 480, midi, spelling: midiToSpelling(midi), track, voice: 1, bar: 0, finger }));
const fingers = (notes: Chart['notes']) => {
  const read = chordFingersUpright(notes, (track) => track as 'LH' | 'RH');
  return { fingers: read.notes.map((n) => n.finger), turned: read.turned };
};

describe('the fingers of a chord read the right way up', () => {
  it('turns a column read from the wrong end: real chords of Lemoine Op. 37 and Schumann Op. 68', () => {
    // Lemoine No. 12 bar 6 and No. 49 bar 17 (left hand, the thumb on the lowest note), Schumann No. 1 bar 9 (right hand)
    expect(fingers(chord('LH', [48, 1], [52, 3], [57, 5]))).toEqual({ fingers: [5, 3, 1], turned: 1 });
    expect(fingers(chord('LH', [55, 1], [59, 2], [62, 4]))).toEqual({ fingers: [4, 2, 1], turned: 1 });
    expect(fingers(chord('RH', [72, 4], [76, 2]))).toEqual({ fingers: [2, 4], turned: 1 });
  });

  it('leaves a playable chord, and one no turn makes playable, as the file has it', () => {
    expect(fingers(chord('LH', [48, 5], [52, 3], [55, 1]))).toEqual({ fingers: [5, 3, 1], turned: 0 });
    expect(fingers(chord('RH', [60, 1], [64, 3], [67, 5]))).toEqual({ fingers: [1, 3, 5], turned: 0 });
    // Lemoine No. 2 bar 7 and Czerny Op. 821 No. 11 bar 3
    expect(fingers(chord('RH', [79, 2], [83, 4], [86, 1]))).toEqual({ fingers: [2, 4, 1], turned: 0 });
    expect(fingers(chord('LH', [58, 3], [62, 3]))).toEqual({ fingers: [3, 3], turned: 0 });
  });

  it('is done as a MusicXML file is read, with a warning (synthetic)', () => {
    const note = (staff: number, step: string, octave: number, finger: number, held = false) =>
      `<note>${held ? '<chord/>' : ''}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><voice>${staff}</voice><staff>${staff}</staff><notations><technical><fingering>${finger}</fingering></technical></notations></note>`;
    const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>${note(1, 'E', 4, 3)}<backup><duration>4</duration></backup>${note(2, 'C', 3, 1)}${note(2, 'E', 3, 3, true)}</measure></part></score-partwise>`, 'test');
    if (!result.ok) throw new Error(result.reason);
    expect(result.chart.notes.map((n) => [n.midi, n.finger])).toEqual([[48, 3], [52, 1], [64, 3]]);
    expect(result.warnings).toContain('fingers of a chord read from the wrong end turned over (1)');
  });
});
