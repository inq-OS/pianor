/** The lines of "The last word" as charts (ft_1_85): what the staff shows, the character plays and the judge hears. Pure. */
import { buildBars, PPQ, ticksPerBar, type Chart, type ChartNote } from '../chart/index.ts';
import { midiOf, OCTAVE, spellingOf, stepOf } from './ask.ts';
import { lengthsOf, type Line, type SongRequest } from './song.ts';

/** `AX-3 provisional:` beats a minute the character sings at. */
export const SINGING_BPM = 92;

const RIGHT = { id: 'RH', role: 'play', hand: 'RH', clef: 'treble' } as const, LEFT = { id: 'LH', role: 'play', hand: 'LH', clef: 'bass' } as const;

/** The key `midi` as the lines of a song write it, whichever hand it is for; null for a black key. */
export function keyOf(midi: number, { left }: Pick<SongRequest, 'left'>): number | null {
  const step = stepOf(midi);
  return step === null ? null : step + (left ? OCTAVE : 0);
}

/** Lines `from` on of a song as one chart, one after another; a song for the left hand an octave lower on the bass staff. */
export function linesChart(lines: readonly Line[], from: number, { rhythm, left }: Pick<SongRequest, 'rhythm' | 'left'>): Chart {
  const { meter } = rhythm, track = left ? LEFT : RIGHT, bar = ticksPerBar(meter);
  const notes: ChartNote[] = [];
  let tick = 0;
  lines.forEach((line, i) => {
    lengthsOf(rhythm, from + i).forEach((dur, k) => {
      const step = line[k]! - (left ? OCTAVE : 0);
      notes.push({ tick, dur, midi: midiOf(step), spelling: spellingOf(step), track: track.id, voice: 1, bar: Math.floor(tick / bar) });
      tick += dur;
    });
  });
  const bars = buildBars([{ tick: 0, ...meter }], tick / bar);
  const midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2, id: 'last-word', contentVersion: 1, title: 'The last word', level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: SINGING_BPM }], meterMap: [{ tick: 0, ...meter }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [track],
    notes, rests: [], bars, phrases: [{ name: 'line', startBar: 0, endBar: bars.length - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** What is left to play of a line once its first `played` notes are in: the same chart without them. */
export const chartAfter = (chart: Chart, played: number): Chart => ({ ...chart, notes: chart.notes.slice(played) });
