// Covers how a style's own rules and the chords written with a piece change the facts and findings (core_25 rule 10), on small
// tunes written for each case.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { factSheet, findingLines, parseRates, ratesOf, readMusic, STYLES, type FindingKind } from './index';

function tune(rh: string, lh: string | undefined, chords: string | undefined, key = 'C'): Chart {
  const abc = ['X:1', 'T:T', 'M:4/4', 'L:1/4', 'Q:1/4=80', `K:${key}`, 'V:RH clef=treble', ...(lh ? ['V:LH clef=bass'] : []), 'V:RH', rh, ...(lh ? ['V:LH', lh] : [])].join('\n');
  const meta = { id: 't', title: 'T', level: 1, status: 'draft', hands: lh ? ['RH', 'LH'] : ['RH'], phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } };
  const { chart, diagnostics } = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!chart) throw new Error(diagnostics.map((d) => d.message).join('; '));
  return chords === undefined ? chart : { ...chart, chords };
}
const kinds = (chart: Chart, style?: string): FindingKind[] => readMusic(chart, style).findings.map((f) => f.kind);
const roles = (chart: Chart, style?: string) => readMusic(chart, style).tune.map((t) => t.role);
const at = (chart: Chart, style?: string) => readMusic(chart, style).harmony.filter((h) => h.pulse.place === 0).map((h) => `${h.chord?.root}${h.chord?.quality}`);

describe('chords written with a piece (core_25 rule 10)', () => {
  it('core_25.AC11 stand over what the notes alone would say, sixth chords too', () => {
    const [rh, lh] = ['c2 e2 | a2 f2 | c4 |]', '[C,E,]4 | [F,A,]4 | [C,E,]4 |]'];
    expect(at(tune(rh, lh, undefined))).toEqual(['0', '5', '0']);
    expect(at(tune(rh, lh, 'Am7 | Dm7:2 G7:2 | C6'))).toEqual(['9m7', '2m7', '06']);
    expect(factSheet(readMusic(tune(rh, lh, 'Am7 | Dm7 | C6'), 'jazz')).split('\n')[0]).toContain('the chords as written with it');
  });

  it('core_25.AC11 begin at the first whole bar, and are left aside where they do not fit the bars', () => {
    const upbeat = (chords: string) => tune('g | c2 e2 | f3 |]', undefined, chords);
    expect(readMusic(upbeat('C | F')).harmony.map((h) => h.chord!.root)).toEqual([0, 0, 0, 0, 0, 5, 5, 5]);
    expect(readMusic(upbeat('C | F | G')).harmony.some((h) => h.given)).toBe(false);
  });

  it('core_25.AC11 hold a note that comes in ahead of its chord', () => {
    expect(roles(tune('e2 g/ f3/2- | f4 |]', undefined, 'C | F'), 'jazz')).toEqual(['chord', 'chord', 'chord']);
    // F7's seventh, outside the key
    expect(kinds(tune('c2 g/ _e3/2- | _e4 | f4 |]', '[C,E,]4 | [F,A,]4 | [_B,,F,]4 |]', 'C | F7 | Bb'), 'jazz')).not.toContain('foreign');
    // struck again once its chord is there
    expect(kinds(tune('g2 f2 | f2 a2 |]', '[C,E,]4 | [F,A,]4 |]', 'C | F'), 'jazz')).not.toContain('stray');
  });

  it('core_25.AC11 a chord outside the key explains its own notes', () => {
    const over = (chords?: string) => kinds(tune('c4 | ^g2 e2 | a4 |]', '[C,G,]4 | E,4 | [F,C]4 |]', chords)).filter((k) => k === 'foreign');
    expect(over('C | E | F')).toEqual([]);
    expect(over()).toEqual(['foreign']);
  });

  it('core_25.AC11 a last note tied into the home chord, or held on through a turnaround, ends at home', () => {
    const end = (rh: string, chords: string) => kinds(tune(`e2 d2 | ${rh} |]`, '[C,E,]4 | [G,,F,]4 | [C,E,]4 |]', chords), 'jazz').filter((k) => k === 'stray' || k.endsWith('-end'));
    expect(end('c4- | c4', 'C | G7 | C6')).toEqual([]);
    expect(end('d2 c2- | c2 z2', 'C | G7 | C6')).toEqual([]);
    expect(end('c4- | c4', 'C | C6 | Dm7:2 G7:2')).toEqual([]);
    expect(end('f4- | f4', 'C | F | C6')).toEqual(['open-end']);
  });

  it('core_25.AC11 a long wrong note is not cleared by touching a chord it fits, nor called foreign over the chord it began in', () => {
    const held = (rh: string, chords: string) => kinds(tune(`${rh} |]`, '[C,E,]4 | [C,E,]4 | [F,A,]4 |]', chords), 'jazz');
    expect(held('c4 | f4- | f/ c3/ a2', 'C | C | F')).toContain('stray');
    expect(held('c4 | f4- | f c a2', 'C | C | F')).not.toContain('stray');
    expect(held('c2 g _e- | _e2 a2 | f4', 'F7 | C | F')).not.toContain('foreign');
  });

  it('core_25.AC11 are never called out for where they go', () => {
    const [rh, lh] = ['c4 | ^c4 | c4 |]', '[C,E,G,]4 | [A,,C,_E,^F,]4 | [C,E,G,]4 |]'];
    const odd = (chords?: string) => kinds(tune('c4 | ^g4 | c4 |]', '[C,E,G,]4 | [E,^G,B,]4 | [C,E,G,]4 |]', chords)).filter((k) => k === 'odd-chord');
    expect(odd()).toHaveLength(1);
    expect(odd('C | E | C')).toEqual([]);
    expect(kinds(tune(rh, lh, undefined))).not.toContain('odd-chord');
  });
});

describe('a bar against its written chords (core_25 rule 10)', () => {
  it('core_25.AC11 passing notes are no word against a written chord, a left hand of another chord is', () => {
    const under = (lh: string) => kinds(tune('f d f d | e4 |]', `${lh} | [C,E,G,]4 |]`, 'C | C'));
    expect(kinds(tune('d e/ f/ d e/ f/ | e4 |]', undefined, 'C | C'))).not.toContain('misfit');
    expect(under('[C,E,G,]4')).not.toContain('misfit');
    expect(under('[D,F,A,]4')).toContain('misfit');
  });
});

describe("a style's own notes (core_25 rule 10)", () => {
  // a ninth over Dm7, a thirteenth over G7, a seventh over C, each left by a leap
  const colours = tune('e2 a2 | e2 B2 | B2 e2 |]', '[D,F,C]4 | [G,,F,B,]4 | [C,E,G,]4 |]', 'Dm7 | G7 | Cmaj7');

  it('core_25.AC12 a ninth, a thirteenth and a major seventh are colours in jazz, and outside the chord in a book', () => {
    expect(roles(colours, 'jazz')).toEqual(['colour', 'chord', 'colour', 'chord', 'chord', 'chord']);
    expect(roles(colours)[0]).not.toBe('colour');
    expect(factSheet(readMusic(colours, 'jazz'))).toMatch(/E5\(3\) 2 colour 9/);
  });

  it("core_25.AC12 a colour's rub with the chord under it is its sound, a half step over a chord note is not", () => {
    expect(kinds(tune('B4 |]', '[C,E,G,]4 |]', 'C'), 'jazz')).not.toContain('grind');
    expect(kinds(tune('B4 |]', '[C,E,G,]4 |]', undefined))).toContain('grind');
    expect(kinds(tune('_d4 |]', '[C,E,G,]4 |]', 'C'), 'jazz')).toContain('grind');
  });

  it('core_25.AC12 finds a long note that is neither the chord nor a colour, unless a step leads away, now or after it is struck again', () => {
    const over = (rh: string, style = 'jazz') => kinds(tune(`${rh} | c4 |]`, '[C,E,G,]4 | [C,E,G,]4 |]', 'C | C'), style);
    expect(over('g f2 c')).toContain('stray');
    expect(over('g f2 e')).not.toContain('stray');
    expect(over('g f f e')).not.toContain('stray');
    expect(over('g f f c')).toContain('stray');
    expect(over('g d2 g')).not.toContain('stray');
    expect(over('g f2 c', 'book')).not.toContain('stray');
  });

  it('core_25.AC12 a dominant takes its flat ninth where the key has it', () => {
    const flatNinth = (key: string, home: string) => kinds(tune('d _a2 d | g4 |]', '[G,,D,F,]4 | [C,,G,,]4 |]', `G7 | ${home}`, key), 'jazz');
    expect(flatNinth('Cm', 'Cm')).not.toContain('stray');
    expect(flatNinth('C', 'C')).toContain('stray');
  });

  it('core_25.AC12 the blues holds its flat third and flat fifth, a book does not', () => {
    const riff = tune('g _e2 c | c4 |]', '[C,E,_B,]4 | [C,E,G,]4 |]', 'C7 | C');
    expect(kinds(riff, 'blues')).not.toContain('stray');
    expect(kinds(riff, 'blues')).not.toContain('foreign');
    expect(kinds(riff)).toContain('foreign');
  });

  it("core_25.AC12 klezmer's raised fourth belongs to its minor key, with no chord to explain it", () => {
    const raised = tune('A ^d2 A | A4 |]', '[A,,C,E,]4 | [A,,C,E,]4 |]', 'Am | Am', 'Am');
    expect(kinds(raised, 'klezmer')).not.toContain('foreign');
    expect(kinds(raised)).toContain('foreign');
  });

  it('core_25.AC12 a plain major chord on the fifth step takes its seventh, for lead sheets write G for G7; the home chord does not', () => {
    const seventh = (rh: string, chord: string) => kinds(tune(`${rh} | c4 |]`, '[C,G,]4 | [C,G,]4 |]', `${chord} | C`), 'jazz');
    expect(seventh('d f2 A', 'G')).not.toContain('stray');
    expect(seventh('g _b2 e', 'C')).toContain('stray');
  });

  it('core_25.AC12 a klezmer tune in a minor signature is at home on its fifth and its fourth, in a major one not', () => {
    const end = (last: string, key: string) => kinds(tune(`e f g a | ${last}4 |]`, undefined, undefined, key), 'klezmer').filter((k) => k.endsWith('-end'));
    expect(end('e', 'Am')).toEqual([]);
    expect(end('d', 'Am')).toEqual([]);
    expect(end('f', 'C')).toEqual(['open-end']);
    expect(kinds(tune('e f ^g a | f4 |]', undefined, undefined, 'Am'), 'klezmer')).toContain('open-end');
  });

  it('core_25.AC12 with chords written, a jazz tune may end on a colour of home, not on the fourth', () => {
    const end = (last: string) => kinds(tune(`g2 a2 | ${last}4 |]`, '[G,,B,,F,]4 | [C,E,]4 |]', 'G7 | C6'), 'jazz').filter((k) => k === 'open-end' || k === 'half-end');
    expect(end('d')).toEqual([]);
    expect(end('f')).toEqual(['open-end']);
  });
});

describe('the rates of a style (core_25 rules 5 and 10)', () => {
  const grind = tune('c _d2 c | c4 |]', '[C,E,G,]4 | [C,E,G,]4 |]', undefined);

  it("core_25.AC4 a style with no count of its own is held against the one that stands for it, by that one's name", () => {
    const rates = parseRates({ schemaVersion: 1, styles: { book: { passages: 9, share: {} }, jazz: { passages: 10, share: { 'open-end': 0.6 } } } });
    const open = tune('g2 a2 | f4 |]', '[G,,B,,F,]4 | [C,E,]4 |]', 'G7 | C6');
    expect(findingLines(readMusic(open), readMusic(open, 'manouche').findings, rates, 'manouche').join()).toContain('60 in 100 real jazz passages');
    for (const [style, { rates: stands }] of Object.entries(STYLES)) expect(STYLES[stands]?.rates, style).toBe(stands);
  });

  it('core_25.AC4 rates counted over written chords say nothing of a tune whose chords are guessed', () => {
    const jazz = (chords?: string) => tune('c4 | _e4 | ^f4 | c4 |]', '[C,E,G,]4 | [_A,,C,_E,]4 | [D,^F,A,]4 | [C,E,G,]4 |]', chords);
    const share = ratesOf([{ chart: jazz('C | Ab | D | C') }], 'jazz');
    expect(share).toMatchObject({ passages: 1, written: true, share: { 'odd-chord': 0 } });
    const rates = parseRates({ schemaVersion: 1, styles: { book: { passages: 9, share: {} }, jazz: share } });
    const lines = (style: string, chart = jazz()) => findingLines(readMusic(chart, style), readMusic(chart, style).findings, rates, style);
    expect(lines('jazz').join()).toContain('odd-chord');
    expect(lines('jazz').join()).not.toMatch(/RARE|in 100/);
    expect(ratesOf([{ chart: jazz() }], 'jazz')).not.toHaveProperty('written');
  });

  it('core_25.AC4 a cut passage says nothing of how a style ends, and too few whole ones say nothing either', () => {
    const open = tune('c d e f | a4 |]', undefined, undefined);
    const whole = (n: number, cut: boolean) => Array.from({ length: n }, () => ({ chart: open, cut }));
    expect(ratesOf(whole(3, false)).share['open-end']).toBe(1);
    expect(ratesOf([...whole(3, false), ...whole(9, true)]).share).not.toHaveProperty('open-end');
    expect(ratesOf([{ chart: grind, cut: true }]).share.grind).toBeDefined();
  });
});
