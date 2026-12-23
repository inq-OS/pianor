// Covers ft_1_68.AC11 (the wrong signature: which pages are fair, how the page is mended, what a key says) and ft_1_68.AC9 (the steps it adds).
import { afterEach, describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { keyAlters, printedAccidentals } from '../chart/key';
import { diatonicIndex, spellingToMidi, type Step } from '../chart/pitch';
import type { SignStep } from './mendProgress';
import { mendSteps } from './mendQuest';
import { SIDE_QUEST_RULES } from './sideQuests';
import { octaveUp, servesSign, signAnswer, signHeardMs, signHelp, signLit, signPage, signRound, type SignRound } from './signQuest';

const TUNE = 'C2 F2 | A2 G2 | F2 E2 | D2 C2 | E2 F2 | G2 C2 |]';
const inC = chartFromAbc(TUNE);
const inG = chartFromAbc('G2 F2 | A2 B2 | c2 F2 | G4 | F2 A2 | G4 |]', { key: 'G' });
const rules = { ...SIDE_QUEST_RULES };
afterEach(() => void Object.assign(SIDE_QUEST_RULES, rules));

const seeds = Array.from({ length: 80 }, (_, i) => `s${i}`);
const rounds = (chart: Chart, step: SignStep): SignRound[] => seeds.flatMap((seed) => signRound(chart, step, seed) ?? []);
const none: ReadonlySet<Step> = new Set();
const keys = (chart: Chart) => chart.notes.map((n) => n.midi);
/** The sharps, flats and naturals the staff prints before the notes. */
const signs = (chart: Chart) => printedAccidentals(chart.notes.map((n) => ({ ...n.spelling, tick: n.tick, bar: n.bar })), chart.keyMap).filter((s) => s !== null);

describe('a round of the wrong signature (ft_1_68 rule 6)', () => {
  it('ft_1_68.AC11 sounds as written under another signature, which puts every note of its wrong letters a semitone off and no other', () => {
    for (const chart of [inC, inG]) for (const step of ['flagged', 'key', 'sign'] as const) for (const r of rounds(chart, step)) {
      const page = signPage(r, none), own = r.written.keyMap[0]!.fifths, letters = r.wrong.map((w) => w.letter);
      expect(page.keyMap[0]!.fifths).toBe(r.fifths);
      expect(r.fifths).not.toBe(own);
      r.written.notes.forEach((n, i) => expect(Math.abs(n.midi - page.notes[i]!.midi)).toBe(letters.includes(n.spelling.step) ? 1 : 0));
      // nothing on the page says so
      expect(signs(page)).toEqual(signs(r.written));
      expect(page.notes.every((n) => n.midi === spellingToMidi(n.spelling))).toBe(true);
      expect(chartSchema.safeParse(page).success).toBe(true);
    }
  });

  it('ft_1_68.AC11 the two signatures differ in the asked letters alone, so what sounds tells the right one whole', () => {
    for (const r of rounds(inC, 'key')) {
      const a = keyAlters(r.written.keyMap[0]!.fifths), b = keyAlters(r.fifths);
      expect((Object.keys(a) as Step[]).filter((s) => a[s] !== b[s]).sort()).toEqual(r.wrong.map((w) => w.letter).sort());
    }
  });

  it('ft_1_68.AC11 a sign or two wrong first, then a far key, then a sign or two again', () => {
    const counts = (step: SignStep) => [...new Set(rounds(inC, step).map((r) => r.wrong.length))].sort();
    expect([counts('flagged'), counts('key'), counts('sign')]).toEqual([[1, 2], [3, 4], [1, 2]]);
  });

  it('ft_1_68.AC11 a letter found stands with its own sign, and with the last one the signature is right and the page as written', () => {
    const r = rounds(inC, 'flagged').find((o) => o.fifths === 2)!;
    const one = signPage(r, new Set<Step>(['F']));
    expect(one.keyMap[0]!.fifths).toBe(2);
    expect(one.notes.filter((n) => n.spelling.step === 'F').every((n) => n.spelling.alter === 0)).toBe(true);
    expect(signs(one).length).toBeGreaterThan(0);
    expect(signPage(r, new Set<Step>(['F', 'C']))).toBe(r.written);
  });

  it('ft_1_68.AC11 a key is right when it is a note of a wrong letter as it sounded, in any order; its octave is no answer and no slip', () => {
    const r = rounds(inC, 'flagged').find((o) => o.fifths === 2)!;
    expect([65, 60, 66, 61, 64, 77].map((midi) => signAnswer(r, none, midi))).toEqual(['F', 'C', null, null, null, 'octave']);
    expect([77, 41, 48].map((midi) => octaveUp(r, none, midi))).toEqual([false, true, true]);
    // a letter found is asked no more
    expect(signAnswer(r, new Set<Step>(['F']), 65)).toBeNull();
    const g = rounds(inG, 'flagged').find((o) => o.fifths === 0)!;
    expect(keys(g.written)).toContain(66);
    expect([66, 65].map((midi) => signAnswer(g, none, midi))).toEqual(['F', null]);
  });

  it.each([
    ['it sounds only before every other note', 'F2 E2 | G2 E2 | D2 E2 | C4 |]'],
    ['it follows a chord, not a note the page has right', 'E2 [FA]2 | F2 E2 | D2 E2 | C4 |]'],
    ['a wrong letter does not sound', 'C2 E2 | G2 E2 | D2 E2 | C4 |]'],
    ['it sounds only too fast to hear', 'C2 E2 | G2 E/4F/4E/4F/4 E | D2 E2 | C4 |]'],
    ['it sounds only inside a chord', 'C2 E2 | [FA]2 E2 | D2 E2 | C4 |]'],
    ['it sounds both ways', 'C2 F2 | G2 ^F2 | D2 E2 | C4 |]'],
    ['a bar is silent', 'C2 F2 | z4 | F2 E2 | C4 |]'],
    ['the key changes on the way', 'C2 F2 | A2 G2 |\nK:F\nF2 E2 | C4 |]'],
    ['a note has a grace', 'C2 {E}F2 | A2 G2 | F2 E2 | C4 |]'],
  ])('ft_1_68.AC11 is not asked when %s', (_, abc) => {
    SIDE_QUEST_RULES.mendChoices = 1;
    expect(rounds(chartFromAbc(abc), 'flagged').filter((r) => r.wrong.some((w) => w.letter === 'F'))).toEqual([]);
  });

  it('ft_1_68.AC11 a letter is shown by a note next to one the page has right, before it when only a sign or two are wrong', () => {
    for (const step of ['flagged', 'key', 'sign'] as const) for (const r of rounds(inC, step)) {
      const letters = r.wrong.map((w) => w.letter), stands = (i: number) => i >= 0 && i < r.written.notes.length && !letters.includes(r.written.notes[i]!.spelling.step);
      for (const { note } of r.wrong) expect(stands(note - 1) || (step === 'key' && stands(note + 1))).toBe(true);
    }
  });

  it('ft_1_68.AC11 the keys count from the first note that shows a wrong letter, and what is played at the end holds every wrong note', () => {
    for (const r of rounds(inC, 'sign')) {
      const letters = r.wrong.map((w) => w.letter), off = r.written.notes.filter((n) => letters.includes(n.spelling.step));
      expect(signHeardMs(r)).toBeCloseTo((r.written.notes[r.wrong[0]!.note]!.tick / 480) * 60_000 / r.written.tempoMap[0]!.bpm);
      expect(off.every((n) => n.bar >= r.play.from && n.bar <= r.play.to)).toBe(true);
      // never one bar alone: a mended note is played against another
      expect(r.play.to).toBeGreaterThan(r.play.from);
    }
  });

  it('is the same for the same seed, and takes another page than the round before', () => {
    const r = signRound(inC, 'sign', 'a')!;
    expect(signRound(inC, 'sign', 'a')).toEqual(r);
    for (const seed of seeds) expect(signRound(inC, 'sign', seed, r.gap)!.gap).not.toBe(r.gap);
  });

  it('ft_1_68.AC11 the same tune over another bass is the same page: never twice running', () => {
    const tune = 'C2 F2 | A2 G2 | F2 E2 | D2 C2';
    const over = chartFromAbc(`V:RH\n${tune} | ${tune} |]\nV:LH\nC,4 | F,4 | F,4 | G,4 | E,4 | D,4 | A,4 | C,4 |]`);
    const look = (r: SignRound) => `${r.fifths}:${keys(r.written).join()}`;
    for (const seed of seeds) {
      const r = signRound(over, 'flagged', seed)!;
      expect(look(signRound(over, 'flagged', `${seed}+`, r.gap)!)).not.toBe(look(r));
    }
  });

  it('ft_1_68.AC11 after wrong keys the place shows, then its sign; the first step shows the place at once', () => {
    expect([0, 1, 2, 3, 9].map((n) => signHelp('sign', n))).toEqual(['none', 'none', 'place', 'sign', 'sign']);
    expect([0, 1].map((n) => signHelp('flagged', n))).toEqual(['place', 'sign']);
  });
});

describe('its steps', () => {
  it('ft_1_68.AC9 stand among the others of Mend; a tune with one possible page in its own key has the last step too, in other keys', () => {
    expect(mendSteps(inC).filter((s) => ['flagged', 'key', 'sign'].includes(s))).toEqual(['flagged', 'key', 'sign']);
    const oneSharp = chartFromAbc('G2 F2 | A2 G2 | F2 G2 | A4 | F2 A2 | G4 |]', { key: 'G' });
    expect((['flagged', 'key', 'sign'] as const).map((s) => servesSign(oneSharp, s))).toEqual([true, false, true]);
    SIDE_QUEST_RULES.mendChoices = 20;
    expect(servesSign(oneSharp, 'flagged')).toBe(false);
  });

  it('ft_1_68.AC11 the last step has no letter wrong every time, and draws each answer as often as another', () => {
    const drawn = new Map<string, number>();
    for (const r of rounds(inC, 'sign')) drawn.set(r.wrong.map((w) => w.letter).sort().join(''), (drawn.get(r.wrong.map((w) => w.letter).sort().join('')) ?? 0) + 1);
    expect(drawn.size).toBeGreaterThan(3);
    expect(Math.max(...drawn.values())).toBeLessThan(seeds.length / 2);
    expect(new Set(rounds(inC, 'sign').map((r) => r.written.keyMap[0]!.fifths)).size).toBeGreaterThan(2);
    // the tune is the same in every key: the same steps up and down
    const steps = (r: SignRound) => r.written.notes.map((n) => diatonicIndex(n.spelling)).map((n, _, all) => n - all[0]!).join();
    expect(new Set(rounds(inC, 'sign').map((r) => `${r.bars.from}:${steps(r)}`)).size).toBe(new Set(rounds(inC, 'sign').map((r) => r.bars.from)).size);
  });

  it('ft_1_68.AC11 the last step is left out where one note of the tune would be the answer every time', () => {
    SIDE_QUEST_RULES.mendChoices = 1;
    expect(servesSign(chartFromAbc('C2 F2 | C4 | C4 | C4 |]'), 'flagged')).toBe(true);
    expect(servesSign(chartFromAbc('C2 F2 | C4 | C4 | C4 |]'), 'sign')).toBe(false);
  });

  it('ft_1_68.AC11 never prints sharps over a note that keeps its flat', () => {
    const flat = chartFromAbc('C2 F2 | _E2 D2 | F2 G2 | C4 | G2 F2 | C4 |]');
    SIDE_QUEST_RULES.mendChoices = 1;
    for (const step of ['flagged', 'key', 'sign'] as const) for (const r of rounds(flat, step)) if (r.written.notes.some((n) => n.spelling.alter < 0 && !r.wrong.some((w) => w.letter === n.spelling.step))) expect(r.fifths).toBeLessThanOrEqual(0);
  });

  it('light the notes in the first signLitSteps of them', () => {
    SIDE_QUEST_RULES.signLitSteps = 1;
    expect((['flagged', 'key', 'sign'] as const).map((s) => signLit(['flagged', 'key', 'sign'], s))).toEqual([true, false, false]);
  });
});
