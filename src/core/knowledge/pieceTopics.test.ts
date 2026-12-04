// Covers core_14.AC1, core_14.AC3.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import pieceTopicsJson from '../../../content/curriculum/piece-topics.json';
import { chartWith, graceAt } from '../../../tests/helpers/charts';
import { PPQ } from '../chart/time';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import { barFacts, loadPieceTopics, pieceBarTopics, PieceTopicCache, pieceVersionKey } from './pieceTopics.ts';

const Q = PPQ;
const BAR = 4 * Q;
const topics = new Set(catalogTopicIds(loadCatalog(catalogJson)));
const table = loadPieceTopics(pieceTopicsJson, topics);
const quarters = (midis: number[], bar = 0, track = 'rh') => midis.map((midi, i) => ({ tick: bar * BAR + i * Q, dur: Q, midi, track }));

describe('the topics of a piece\'s bars (core_14 rule 2)', () => {
  it('core_14.AC1 refuses a topic the catalog does not know, an unknown fact and a newer table, naming the topic', () => {
    expect(() => loadPieceTopics({ ...pieceTopicsJson, facts: { ...pieceTopicsJson.facts, chords: ['G77'] } }, topics)).toThrow(/G77/);
    expect(() => loadPieceTopics({ ...pieceTopicsJson, tempoOnly: { areas: ['C'], topics: ['Q99'] } }, topics)).toThrow(/Q99/);
    expect(() => loadPieceTopics({ ...pieceTopicsJson, facts: { ...pieceTopicsJson.facts, staccato: ['I3'] } }, topics)).toThrow();
    expect(() => loadPieceTopics({ ...pieceTopicsJson, schemaVersion: 2 }, topics)).toThrow();
  });

  it('core_14.AC3 reads each bar\'s facts from the piece analysis: notes, clefs, steps and skips, chords, accidentals, hands together', () => {
    const chart = chartWith([
      ...quarters([60, 64, 62, 60]), // C4 under the treble staff: a ledger line, a skip
      { tick: BAR, dur: 2 * Q, midi: 67 }, { tick: BAR, dur: 2 * Q, midi: 71 }, { tick: BAR + 2 * Q, dur: 2 * Q, midi: 66 }, // a chord, F#
      { tick: BAR, dur: 4 * Q, midi: 48, track: 'lh' },
    ]);
    const [one, two] = barFacts(chart);
    expect([...one!].sort()).toEqual(['leaps', 'ledger', 'notes', 'simpleMeter', 'treble']);
    // the chord after C4 to E4 leaves the five fingers: a shift; a chord is no skip
    expect([...two!].sort()).toEqual(['accidentals', 'bass', 'bothClefs', 'chords', 'handsTogether', 'notes', 'shifts', 'simpleMeter', 'treble']);
  });

  it('core_14.AC3 reads the rhythm of a bar: rests, dotted notes, ties, tuplets, a pick-up and the meter', () => {
    const chart = chartWith([
      { tick: 0, dur: 1.5 * Q, midi: 67, tieNext: true }, { tick: 1.5 * Q, dur: Q / 2, midi: 67 }, { tick: 2 * Q, dur: Q / 3, midi: 65 },
    ], {
      rests: [{ tick: 2.5 * Q, dur: Q / 2, track: 'rh', voice: 1, bar: 0 }],
      graces: [graceAt(2 * Q, 69)],
      meterMap: [{ tick: 0, num: 6, den: 8 }],
    });
    expect([...barFacts(chart)[0]!].sort()).toEqual(['compoundMeter', 'dotted', 'graces', 'notes', 'rests', 'ties', 'treble', 'tuplets']);
    const whole = chartWith(quarters([60, 62, 64, 65, 67]));
    const pickup = { ...whole, bars: [{ index: 0, startTick: 0, endTick: Q }, { index: 1, startTick: Q, endTick: Q + BAR }], notes: whole.notes.map((n) => ({ ...n, bar: n.tick < Q ? 0 : 1 })) };
    expect(barFacts(pickup)[0]!.has('pickup')).toBe(true);
    expect(barFacts(pickup)[1]!.has('pickup')).toBe(false);
  });

  it('core_14.AC3 gives each bar its catalog topics by the table, in catalog order; a bar with nothing to play has only its rhythm topics', () => {
    const chart = chartWith([...quarters([67, 69, 71, 72]), ...quarters([72], 2)], { rests: [{ tick: BAR, dur: 4 * Q, track: 'rh', voice: 1, bar: 1 }] });
    const bars = pieceBarTopics(chart, table);
    expect(bars[0]).toEqual(['B1', 'B2', 'C1', 'C2', 'C8', 'P7']);
    expect(bars[1]).toEqual(['C3', 'C8']);
    expect(bars).toHaveLength(3);
  });

  it('finds a piece version\'s topics once, and again when the piece changes', () => {
    const cache = new PieceTopicCache(table);
    const chart = chartWith(quarters([60, 62, 64, 65]));
    const first = cache.of(chart);
    expect(cache.of(structuredClone(chart))).toBe(first);
    const edited = { ...chart, notes: chart.notes.map((n, i) => (i === 0 ? { ...n, tieNext: true } : n)) };
    expect(pieceVersionKey(edited)).not.toBe(pieceVersionKey(chart));
    expect(cache.of(edited)).not.toBe(first);
    expect(pieceVersionKey({ ...chart, contentVersion: 4 })).not.toBe(pieceVersionKey(chart));
  });
});
