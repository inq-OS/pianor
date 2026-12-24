// Covers ft_1_83.AC2: a musician plays its part in time, where its instrument sounds like itself, with a player's breaths and slurs.
import { describe, expect, it } from 'vitest';
import { breathsOf, moveOf, octaveFor, playedPart } from '../../src/core/band/playing';
import { playbackLengthMs, playbackNotes, sliceChart } from '../../src/core/chart';
import { MAX_STAFF_SPACE, MIN_STAFF_SPACE } from '../../src/core/layout/staff';
import { layoutOnOnePage } from '../../src/core/layout/staffSettings';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const tunes = listBandTunes(BAND_DIR).map((tune) => [tune, new Map(checkBandTune(BAND_DIR, tune, levels).pieces.map((p) => [p.meta.id, p.chart]))] as const);

describe('a musician playing its part', () => {
  it.each(tunes)('ft_1_83.AC2 %s on the harmonica keeps every note on its beat, never runs into the next and ends with the tune', (tune, charts) => {
    for (const job of ['tune', 'second']) {
      const chart = charts.get(`${tune}-${job}`)!, heard = playbackNotes(chart, { tempoScale: 0.5 }), part = playedPart(chart, 'harmonica', 50);
      expect(part).toHaveLength(heard.length);
      part.forEach((n, i) => expect(n.at * 1000).toBeCloseTo(heard[i]!.startMs, 3));
      const move = octaveFor('harmonica', heard.map((n) => n.midi));
      expect(part.map((n) => n.midi - move)).toEqual(heard.map((n) => n.midi));
      part.forEach((note, i) => {
        expect(note.length).toBeGreaterThan(0);
        expect(note.at + note.length).toBeLessThanOrEqual((part[i + 1]?.at ?? playbackLengthMs(chart, { tempoScale: 0.5 }) / 1000) + 0.001);
        // joined notes touch, all others leave air between them
        if (part[i + 1]?.slur) expect(note.at + note.length).toBeCloseTo(part[i + 1]!.at, 3);
        expect(note.midi).toBeGreaterThanOrEqual(60);
        expect(note.midi).toBeLessThanOrEqual(93);
      });
    }
  });

  it('ft_1_83.AC2 a part under an instrument is played an octave higher, one in its reach where it is written', () => {
    expect(octaveFor('harmonica', [60, 62, 64])).toBe(12);
    expect(octaveFor('harmonica', [67, 72, 76])).toBe(0);
    expect(octaveFor('nylon', [60, 62, 74])).toBe(0);
  });
});

describe('a part breath by breath', () => {
  it.each(tunes)('ft_1_83.AC2 the breaths of %s together are the whole part, each beginning on a note of the page and none running into the next', (tune, charts) => {
    for (const job of ['tune', 'second', 'chords'] as const) {
      const chart = charts.get(`${tune}-${job}`)!, whole = playedPart(chart, 'harmonica', 80), breaths = breathsOf(chart, 'harmonica', 80);
      expect(breaths.flatMap((b) => b.notes.map((n) => n.midi))).toEqual(whole.map((n) => n.midi));
      let i = 0;
      for (const [k, { tick, end, notes }] of breaths.entries()) {
        expect(notes[0]!.at).toBe(0);
        // joined inside, never to the breath before
        expect(notes.map((n) => n.slur)).toEqual(notes.map((_, at) => at > 0));
        const start = whole[i]!.at;
        for (const n of notes) expect(start + n.at).toBeCloseTo(whole[i++]!.at, 6);
        expect(chart.notes.some((n) => n.tick === tick)).toBe(true);
        expect(end).toBeGreaterThan(tick);
        const next = breaths[k + 1];
        if (next && next.tick !== tick) expect(end).toBeLessThanOrEqual(next.tick);
      }
    }
  });

  it.each(tunes)('ft_1_83.AC2 some bars of %s sound on the keys they have in the whole tune, however low the bars by themselves', (tune, charts) => {
    for (const job of ['tune', 'second'] as const) {
      const chart = charts.get(`${tune}-${job}`)!, whole = breathsOf(chart, 'harmonica', 80).flatMap((b) => b.notes.map((n) => n.midi)), move = moveOf(chart, 'harmonica');
      for (let bar = 0; bar < chart.bars.length; bar++) {
        const slice = sliceChart(chart, bar, bar), heard = breathsOf(slice, 'harmonica', 80, move).flatMap((b) => b.notes.map((n) => n.midi));
        expect(heard).toEqual(playbackNotes(slice).filter((n) => n.noteIndexes.length > 0).map((n) => n.midi + move));
        for (const midi of heard) expect(whole).toContain(midi);
      }
    }
  });
});

describe('the band at the staff', () => {
  it.each(tunes)('ft_1_83.AC4 every part of %s stands on one page whatever lines the student has, so its beginning is in view when it goes round', (_, charts) => {
    const options = { viewport: { width: 1920, height: 345 }, minStaffSpace: MIN_STAFF_SPACE, maxStaffSpace: MAX_STAFF_SPACE };
    for (const [id, chart] of charts) {
      for (const lines of [1, 2, 4, 'all'] as const) {
        for (const barsPerLine of ['auto', 2, 4] as const) {
          const { fits, pageCount } = layoutOnOnePage(chart, options, { lines, barsPerLine });
          expect({ fits, pageCount }, `${id} ${lines} lines ${barsPerLine} bars`).toEqual({ fits: true, pageCount: 1 });
        }
      }
    }
  });
});
