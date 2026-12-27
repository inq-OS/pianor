/**
 * The chart a puzzle is played from (ft_1_84 rule 1), so the staff draws it and the judge hears it as any piece's. A rhythm stands
 * on one line of the staff. Pure; never saved.
 */
import { parseNoteName, PPQ, spellingToMidi, type Chart } from '../chart';
import { barsHelped } from './attempt.ts';
import type { Puzzle, WrittenPlay } from './model.ts';
import { withFingers } from './reach.ts';
import { pieceAsked } from './tuneBook.ts';

/** The line a rhythm is written on: the staff's middle one. */
const RHYTHM_LINE = parseNoteName('B4');
/** Middle C: below it the bass clef. */
const MIDDLE_C = 60;

export function playChart(id: string, play: WrittenPlay): Chart {
  const bar = play.beatsPerBar * PPQ;
  const notes: Chart['notes'] = [], rests: Chart['rests'] = [], directions: NonNullable<Chart['directions']> = [];
  play.bars.forEach((words, index) => {
    let tick = index * bar;
    for (const { beats, pitches, rest, chord } of words) {
      const dur = beats * PPQ;
      if (rest) rests.push({ tick, dur, track: 'play', voice: 1, bar: index });
      else for (const spelling of pitches.length > 0 ? pitches : [RHYTHM_LINE]) notes.push({ tick, dur, midi: spellingToMidi(spelling), spelling, track: 'play', voice: 1, bar: index });
      if (chord) directions.push({ kind: 'chord', track: 'play', startTick: tick, endTick: tick, text: chord });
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
    ...(directions.length > 0 ? { directions } : {}),
  };
}

/** The chart of `puzzle` with what a rope grown `step` steps writes on it; `pieceOf` finds a piece's own. Null where the piece is not there. */
export function puzzleChart(puzzle: Puzzle, step: number, pieceOf: (piece: string) => Chart | undefined): Chart | null {
  const { id, play, tool } = puzzle;
  if (play.kind === 'piece') {
    const piece = pieceOf(play.piece);
    return piece ? pieceAsked(piece) : null;
  }
  const chart = playChart(id, play);
  return tool?.id === 'rope' ? withFingers(chart, barsHelped(puzzle, step)) : chart;
}
