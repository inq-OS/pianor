/**
 * The chart a puzzle is played from (ft_1_84 rule 1), so the staff draws it and the judge hears it as any piece's. A rhythm stands
 * on one line of the staff. Pure; never saved.
 */
import { parseNoteName, PPQ, spellingToMidi, type Chart } from '../chart';
import type { StoryPlay } from './model.ts';

/** The line a rhythm is written on: the staff's middle one. */
const RHYTHM_LINE = parseNoteName('B4');
/** Middle C: below it the bass clef. */
const MIDDLE_C = 60;

export function playChart(id: string, play: StoryPlay): Chart {
  const bar = play.beatsPerBar * PPQ;
  const notes: Chart['notes'] = [], rests: Chart['rests'] = [];
  play.bars.forEach((words, index) => {
    let tick = index * bar;
    for (const { beats, pitch, rest } of words) {
      const dur = beats * PPQ, spelling = pitch ?? RHYTHM_LINE;
      if (rest) rests.push({ tick, dur, track: 'play', voice: 1, bar: index });
      else notes.push({ tick, dur, midi: spellingToMidi(spelling), spelling, track: 'play', voice: 1, bar: index });
      tick += dur;
    }
  });
  const keys = notes.map((note) => note.midi), low = Math.min(...keys), high = Math.max(...keys);
  return {
    schemaVersion: 2, id, contentVersion: 1, title: id, level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 60 }],
    meterMap: [{ tick: 0, num: play.beatsPerBar, den: 4 }],
    keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: 'play', role: 'play', hand: null, clef: high < MIDDLE_C ? 'bass' : 'treble' }],
    notes, rests,
    bars: play.bars.map((_, index) => ({ index, startTick: index * bar, endTick: (index + 1) * bar })),
    phrases: [{ name: id, startBar: 0, endBar: play.bars.length - 1 }],
    range: { low, high },
  };
}
