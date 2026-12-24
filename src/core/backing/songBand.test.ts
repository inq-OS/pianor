import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { SONG_JOBS, jobsWithout, type BandNote } from '../band/score';
import { sliceChart, unrollRepeats, type Chart } from '../chart';
import { chordText } from './chordNames';
import { toKey } from './edit';
import { songBacking } from './songBacking';
import { bandScore, songBand, songChords, type PlayedOf } from './songBand';
import type { BackingTrack } from './track';

const whole = (chart: Chart, loops = false): PlayedOf => {
  const play = unrollRepeats(chart);
  return { bars: play.chart.bars, written: play.writtenBar, loops };
};
const inBar = (score: readonly BandNote[], played: PlayedOf, bar: number) => score.filter((n) => n.tick >= played.bars[bar]!.startTick && n.tick < played.bars[bar]!.endTick);
const TWINKLE = 'V:RH\nc c g g | a a g2 | f f e e | d d c2 |]\nV:LH\nC4 | F,2 C2 | F,2 C2 | G,2 C2 |]';

describe('the chords of a song along its page (ft_1_81 rule 19)', () => {
  const names = (chart: Chart, kept: BackingTrack | null = null) => {
    const { key, chords } = songChords(chart, kept)!;
    return chords.map((c) => `${c.tick}:${chordText(key, c.chord, 'B')}${c.sure ? '' : '?'}`);
  };

  it('ft_1_81.AC19 written chords stand on their beats, after a pick-up too, and are sure', () => {
    expect(names({ ...chartFromAbc(TWINKLE), chords: 'C | F C | F C | G7:3 C:1' })).toEqual(['0:C', '1920:F', '2880:C', '3840:F', '4800:C', '5760:G7', '7200:C']);
    const waltz = chartFromAbc('G | c2 e c | g3 e | d2 B G | c3 |]');
    const full = waltz.bars[1]!.startTick;
    expect(names({ ...waltz, chords: 'C | C | G7 | C' })[0]).toBe(`${full}:C`);
  });

  it('ft_1_81.AC19 a chord read from the notes is a guess where the reading is unsure, one the player set never', () => {
    const chart = chartFromAbc('c d e f | g a b c | d c B A | c4 |]');
    const own = songBacking(chart)!;
    const guesses = songChords(chart, null)!.chords.filter((c) => !c.sure);
    expect(guesses.length).toBeGreaterThan(0);
    const { fifths, mode } = own.track;
    const set = { ...own.track, fifths, mode, sections: own.track.sections.map((s) => ({ ...s, bars: s.bars.split(' | ').map(() => 'iiø7').join(' | ') })) };
    expect(songChords(chart, set)!.chords.every((c) => c.sure)).toBe(true);
  });

  it('ft_1_81.AC19 a piece that has no backing has none', () => {
    expect(songChords(chartFromAbc('C D E F |\nM:3/4\nC D E |]'), null)).toBeNull();
  });
});

describe('the band under a song (ft_1_81 rule 16)', () => {
  it('ft_1_81.AC15 plays the song\'s chords in the bars of the piece, inside them', () => {
    const chart = chartFromAbc(TWINKLE), played = whole(chart);
    const score = bandScore(songBand(chart, null)!, played, jobsWithout('tune'));
    expect(new Set(score.map((n) => n.job))).toEqual(new Set(['chords', 'bass']));
    for (let bar = 0; bar < 4; bar++) expect(inBar(score, played, bar).filter((n) => n.job === 'bass').length).toBeGreaterThan(0);
    // bar 1 stands on C, bar 2 goes from F to C
    expect(inBar(score, played, 0).filter((n) => n.job === 'bass')[0]!.midi % 12).toBe(0);
    expect(inBar(score, played, 1).filter((n) => n.job === 'bass')[0]!.midi % 12).toBe(5);
    for (const n of score) expect(n.end > n.tick && n.end <= played.bars.at(-1)!.endTick).toBe(true);
    expect(score.map((n) => n.tick)).toEqual(score.map((n) => n.tick).sort((a, b) => a - b));
  });

  it('ft_1_81.AC15 follows a repeat and a section to their own bars', () => {
    const chart = chartFromAbc('|: C E G E | F A c A :| G B d B | c4 |]');
    const band = songBand(chart, null)!;
    const played = whole(chart), score = bandScore(band, played, ['bass']);
    const roots = (p: PlayedOf, s: readonly BandNote[]) => p.bars.map((_, bar) => inBar(s, p, bar)[0]!.midi % 12);
    expect(roots(played, score)).toEqual([0, 5, 0, 5, 7, 0]);
    const cut = unrollRepeats(sliceChart(chart, 1, 2)), part = { bars: cut.chart.bars, written: cut.writtenBar.map((b) => b + 1), loops: true };
    expect(roots(part, bandScore(band, part, ['bass']))).toEqual([5, 7]);
  });

  it('ft_1_81.AC15 waits through a pick-up, which only a tune of its own plays, and gives a short last bar no more than its beats', () => {
    const chart = chartFromAbc('G | c2 e c | g3 e | d2 B G | c3 |]'), played = whole(chart);
    const score = bandScore(songBand(chart, null)!, played, SONG_JOBS);
    expect(inBar(score, played, 0).map((n) => [n.job, n.midi, n.tick])).toEqual([['tune', 67, 0]]);
    const tune = score.filter((n) => n.job === 'tune').map((n) => [Math.round(n.tick), n.midi]);
    expect(tune).toEqual(chart.notes.map((n) => [n.tick, n.midi]));
    expect(Math.max(...score.map((n) => n.end))).toBeLessThanOrEqual(chart.bars.at(-1)!.endTick);
  });

  it('ft_1_81.AC15 lets the last chord ring where the song ends, and goes on where it goes round', () => {
    const chart = chartFromAbc(TWINKLE);
    const last = (loops: boolean) => { const p = whole(chart, loops); return inBar(bandScore(songBand(chart, null)!, p, ['chords']), p, 3); };
    const longest = (s: readonly BandNote[]) => Math.max(...s.map((n) => n.end - n.tick));
    expect(longest(last(false))).toBeGreaterThan(longest(last(true)));
  });

  it('ft_1_81.AC15 takes the chords, the way of playing and the sound the player kept, in the key and the swing of the page', () => {
    const chart = chartFromAbc(TWINKLE), own = songBacking(chart)!.track;
    const kept = { ...toKey(own, { fifths: 2, mode: 'major' }), feel: 'walk' as const, swing: true, sound: 'piano' as const, bpm: 200, sections: [{ name: 'A', bars: 'I | IV | V7 | I' }] };
    expect(songBand(chart, kept)!.track).toEqual({ ...own, feel: 'walk', sound: 'piano', sections: [{ name: 'A', bars: 'I | IV | V7 | I' }] });
    // a form of other bars no longer lies under the piece
    expect(songBand(chart, { ...kept, form: ['A', 'A'] })!.track).toEqual({ ...own, feel: 'walk', sound: 'piano' });
  });

  it('ft_1_81.AC15 goes on to the end of a song longer than the backing\'s screen, and is none where the meter changes', () => {
    const long = chartFromAbc(Array.from({ length: 70 }, () => 'C E G E |').join(' ')), played = whole(long);
    expect(inBar(bandScore(songBand(long, null)!, played, ['bass']), played, 69).length).toBeGreaterThan(0);
    // a chord the player set on the screen's bars is heard, and the bars after them are the song's
    const own = songBacking(long)!.track;
    const kept = { ...own, sections: own.sections.map((s) => ({ ...s, bars: s.bars.replace(/^\S+/, 'IV') })) };
    const roots = bandScore(songBand(long, kept)!, played, ['bass']);
    expect([0, 1, 69].map((bar) => inBar(roots, played, bar)[0]!.midi % 12)).toEqual([5, 0, 0]);
    expect(songBand({ ...long, meterMap: [...long.meterMap, { tick: 1920, num: 3, den: 4 }] }, null)).toBeNull();
  });
});
