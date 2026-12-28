// The shipped voices (ft_1_70): each pack is what its public-domain tunes give, every character's voice exists, and the
// phrases drawn in a voice keep the level, the load and the tunes' own notes to themselves.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { referenceWindows, melodiesOf, sharesWindow, WINDOW } from '../../src/core/generate/similarity';
import { profileOf } from '../../src/core/difficulty';
import { madeSource, poolFor, type MadePair } from '../../src/core/templates';
import { voicedContext, voicedPool, voicedSource, VOICE_MARKS, VOICE_RULES } from '../../src/core/voices';
import { generatorContext, SHIPPED_VOICES } from '../../src/game/generatorContent';
import { loadRepository } from '../../tools/analysis/madePairSheet';
import { buildVoices } from '../../tools/voices/build';
import { askingIds, voiceTunes } from '../../tools/voices/files';
import { learnVoices, stretchesOf, wordsOf } from '../../tools/voices/tell';

const root = join(import.meta.dirname, '../..');
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));
const tunes = new Map(askingIds().map((id) => [id, voiceTunes(id)]));
const context = generatorContext();
/** A student who reads a hand and a half in eighth notes, asked a fourth: one of three `voices:measure` tries. */
const levels = { 'reading-c4': 7, 'reading-g4': 2, 'reading-c5': 2, values: 8, intervals: 4, hands: 1 };
const request = { ladder: 'intervals', level: 4, levels, count: 12, seed: 'voices' };
const draw = (id: string) => voicedPool(request, context, voicedContext(context, SHIPPED_VOICES.get(id)!, { ...VOICE_RULES, ...VOICE_MARKS })).pairs;
const drawn = new Map([...SHIPPED_VOICES.keys()].map((id) => [id, draw(id)]));
const plain = poolFor(request, context).pairs;
const teller = learnVoices(new Map([...tunes].map(([id, set]) => [id, set.flatMap((t) => stretchesOf(t.chart)).map(wordsOf)])));
const load = (pairs: readonly MadePair[]) => pairs.reduce((sum, p) => sum + p.load.value, 0) / pairs.length;

describe('the shipped voices (ft_1_70)', () => {
  it('ft_1_70 rule 3 every pack is what its tunes give (npm run voices:build)', () => {
    for (const pack of buildVoices(tunes, loadRepository('content/templates'))) expect(read(`content/voices/${pack.id}.json`), pack.id).toEqual(pack);
    expect([...SHIPPED_VOICES.keys()].sort()).toEqual(askingIds());
  });

  it('a character\'s voice is a pack the game ships', () => {
    const named = readdirSync(join(root, 'content/characters')).filter((f) => f.endsWith('.json')).map((f) => (read(`content/characters/${f}`) as { voice?: string }).voice).filter((v) => v !== undefined);
    expect(named.sort()).toEqual(['fisherman', 'oak-spirit']);
    for (const voice of named) expect(SHIPPED_VOICES.has(voice)).toBe(true);
  });

  it('ft_1_70.AC1 a voice asks exactly the level, nothing above the student\'s others, and about the usual load', () => {
    const usual = load(plain);
    for (const [id, pairs] of drawn) {
      expect(pairs, id).toHaveLength(request.count);
      for (const { profile } of pairs) {
        expect(profile.demand.intervals, id).toBe(request.level);
        for (const [ladder, at] of Object.entries(profile.demand)) expect(at, `${id} ${ladder}`).toBeLessThanOrEqual((levels as Record<string, number>)[ladder] ?? 0);
      }
      // AX-3 provisional: two and a half of the estimator's hundred points
      expect(Math.abs(load(pairs) - usual), id).toBeLessThan(2.5);
    }
  });

  it('ft_1_70.AC1 a voice\'s phrases lie nearer its tunes than plain ones do', () => {
    const near = (pairs: readonly MadePair[], id: string) => pairs.reduce((sum, p) => sum + teller.near(wordsOf(p.chart), id), 0) / pairs.length;
    for (const [id, pairs] of drawn) expect(near(pairs, id), id).toBeGreaterThan(near(plain, id));
  });

  it('ft_1_70.AC3 a classifier taught only the tunes names the right character for at least 7 in 10 phrases', () => {
    const right = [...drawn].flatMap(([id, pairs]) => pairs.map((p) => teller.name(wordsOf(p.chart)) === id));
    expect(right.filter(Boolean).length / right.length).toBeGreaterThanOrEqual(0.7);
  });

  it('ft_1_70 rule 2 every phrase of a voice comes to rest: its last note starts on a beat and lasts one or more', () => {
    for (const [id, pairs] of drawn) {
      for (const { chart, abc } of pairs) {
        const { num, den } = chart.meterMap[0]!;
        const beat = den === 8 && num % 3 === 0 ? 720 : 1920 / den;
        const last = chart.notes.reduce((late, n) => (n.tick > late.tick ? n : late));
        expect([last.tick % beat, last.dur >= beat], `${id}\n${abc}`).toEqual([0, true]);
      }
    }
  });

  it('ft_1_70.AC4 no phrase repeats eight notes of a tune of its voice', () => {
    for (const [id, pairs] of drawn) {
      const windows = referenceWindows(tunes.get(id)!.map((t) => t.chart), WINDOW);
      expect(pairs.filter((p) => melodiesOf(p.chart).some((m) => sharesWindow(m, windows))).map((p) => p.abc), id).toEqual([]);
    }
  });

  it('ft_1_70.AC2 with no voice, one nobody knows, or none of it mixed in, the questions are the plain ones; else they say the voice', () => {
    const asked = { ladder: 'intervals', level: 3, levels, count: 1, seed: 'plain' };
    const source = voicedSource(context, SHIPPED_VOICES);
    const without = madeSource(context)(asked);
    expect(source(asked)).toEqual(without);
    expect(source({ ...asked, voice: { id: 'nobody', share: 0.75 } })).toEqual(without);
    expect(source({ ...asked, voice: { id: 'fisherman', share: 0 } })).toEqual(without);
    // the whole of a small set at the very first level still leaves something to draw
    const first = { 'reading-c4': 1, values: 1, intervals: 2, hands: 1 };
    for (const id of SHIPPED_VOICES.keys()) expect(source({ ladder: 'intervals', level: 2, levels: first, count: 1, seed: 'whole', voice: { id, share: 1 } }), id).toHaveLength(1);
    // his darker day (ft_1_73.AC4, AC16): other phrases than usual, some in Mixolydian, asking for nothing more
    const day = (colour: number) => source({ ...request, count: 12, voice: { id: 'fisherman', share: VOICE_RULES.share, ...(colour ? { colour } : {}) } }).map((q) => q.chart);
    const mixolydian = (charts: ReturnType<typeof day>) => charts.filter((c) => c.keyMap[0]!.colour === 'mixolydian').length;
    const [usual, darker] = [day(0), day(1)];
    expect(mixolydian(usual)).toBe(0);
    expect(mixolydian(darker)).toBeGreaterThanOrEqual(2);
    for (const chart of darker) for (const [ladder, at] of Object.entries(profileOf(chart, context.ladders).demand)) expect(at, ladder).toBeLessThanOrEqual((levels as Record<string, number>)[ladder] ?? 0);
    const voice = { id: 'fisherman', share: VOICE_RULES.share };
    expect(source({ ...asked, voice }).map((made) => [made.voice, made.held])).toEqual([[voice, true]]);
  });
}, 120_000);
