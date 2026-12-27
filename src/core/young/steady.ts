/**
 * Whether a phrase of the colour row was played in time (ft_1_61 rule 16): the pulse, the step after the right keys. The
 * judge is Learn's Pulse layer (ft_1_64, `pulseRun`) at the pace the student chose, as there is no click here; only its bands
 * are wider, since a beat gets steadier with age. Pure.
 */
import type { Chart } from '../chart/schema';
import { midiToSpelling } from '../chart/pitch';
import { PPQ } from '../chart/time';
import type { NoteJudged } from '../judge/types';
import { pulseRun } from '../learn/pulse';
import type { RowTune } from './rowTunes';

/**
 * `AX-3 provisional:` every note within this share of a beat of where the student's own pace puts it. A half beat is the
 * shortest difference between two notes of a song, so a phrase with its long and short notes played alike is never steady.
 * Read at call time (the admin's system settings).
 */
export const SONG_TIME_RULES: { band: number } = { band: 0.35 };
/** With fewer notes than this there is no beat to compare. */
const LEAST_NOTES = 3;

/** The phrase as a chart of one long bar, for the judge; `bpm` only sets its written pace. */
function phraseChart(tune: Pick<RowTune, 'id' | 'dots'>, bpm: number): Chart {
  let tick = 0;
  const notes = tune.dots.map(({ midi, beats }) => {
    const note = { tick, dur: Math.round(beats * PPQ), midi, spelling: midiToSpelling(midi), track: 'play', voice: 1, bar: 0 };
    tick += note.dur;
    return note;
  });
  const midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2, id: tune.id, contentVersion: 1, title: tune.id, level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm }], meterMap: [{ tick: 0, num: 4, den: 4 }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: 'play', role: 'play', hand: 'RH', clef: 'treble' }], notes, rests: [],
    bars: [{ index: 0, startTick: 0, endTick: tick }], phrases: [{ name: 'phrase', startBar: 0, endBar: 0 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** Whether every note of the phrase came in time, by when its keys were pressed (ms), one time a note. */
export function playedSteady(tune: Pick<RowTune, 'id' | 'dots'>, pressedMs: readonly number[], bpm = 100): boolean {
  if (pressedMs.length !== tune.dots.length || pressedMs.length < LEAST_NOTES) return false;
  const events = pressedMs.map((timeMs, i): NoteJudged => ({
    type: 'NoteJudged', verdict: 'correct', timeMs, midi: tune.dots[i]!.midi, noteIndex: i, stepIndex: i, bar: 0, firstTry: true, intervalErrorMs: null, v: 1, hints: { noteNames: true, fingers: false },
  }));
  const run = pulseRun(phraseChart(tune, bpm), events, null);
  return run.complete && run.stops === 0 && run.notes.every((n) => n.deviation === null || Math.abs(n.deviation) <= SONG_TIME_RULES.band);
}
