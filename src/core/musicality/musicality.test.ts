// Covers the facts and findings a judge of written music reads (core_25 rules 1 to 6 and 10), on small tunes written for each case.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { FACTS_LEGEND, factSheet, findingLines, parseRates, ratesOf, readMusic, type FindingKind } from './index';

function tune(rh: string, lh?: string, key = 'C', meter = '4/4'): Chart {
  const abc = [`X:1`, `T:T`, `M:${meter}`, 'L:1/4', 'Q:1/4=80', `K:${key}`, 'V:RH clef=treble', ...(lh ? ['V:LH clef=bass'] : []), 'V:RH', rh, ...(lh ? ['V:LH', lh] : [])].join('\n');
  const meta = { id: 't', title: 'T', level: 1, status: 'draft', hands: lh ? ['RH', 'LH'] : ['RH'], phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } };
  const { chart, diagnostics } = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!chart) throw new Error(diagnostics.map((d) => d.message).join('; '));
  return chart;
}
const kinds = (chart: Chart): FindingKind[] => readMusic(chart).findings.map((f) => f.kind);
const chords = (chart: Chart) => readMusic(chart).harmony.filter((h) => h.pulse.place === 0).map((h) => `${h.chord?.root}${h.chord?.quality}`);
const roles = (chart: Chart) => readMusic(chart).tune.map((t) => t.role);

const HOME = tune('c e g e | f d B d | c e g e | c4 |]', '[C,E,G,]4 | [G,,B,,F,]4 | [C,E,G,]4 | [C,E,G,]4 |]');

describe('the harmony of a passage (core_25 rule 2)', () => {
  it('core_25.AC1 names the chord of each bar from both hands, broken chords too', () => {
    expect(chords(HOME)).toEqual(['0', '77', '0', '0']);
    expect(chords(tune('g2 g2 | a2 f2 | g4 |]', 'C, G, E, G, | F,, C, A,, C, | C, G, E, G, |]'))).toEqual(['0', '5', '0']);
  });

  it('core_25.AC1 tells a chord that is heard from one guessed from the tune alone', () => {
    expect(readMusic(HOME).harmony.every((h) => h.heard)).toBe(true);
    expect(readMusic(tune('c2 c2 | c4 |]')).harmony.some((h) => h.heard)).toBe(false);
    expect(factSheet(readMusic(tune('c2 c2 | c4 |]')))).toMatch(/\[.*\?\]/);
  });

  it('a tied note is heard once, over its whole length', () => {
    const { sounding } = readMusic(tune('c4- | c2 e2 |]'));
    expect(sounding.notes.map((n) => n.end - n.tick)).toEqual([2880, 960]);
  });
});

describe('what each tune note does (core_25 rule 3)', () => {
  const over = (rh: string) => roles(tune(`${rh} |]`, '[C,E,G,]4 |]'));
  it('core_25.AC2 names a note outside the chord by how the tune comes to it and leaves it', () => {
    expect(over('c d e g')).toEqual(['chord', 'passing', 'chord', 'chord']);
    expect(over('c d c g')).toEqual(['chord', 'neighbour', 'chord', 'chord']);
    expect(over('g d e c')).toEqual(['chord', 'leapt-to', 'chord', 'chord']);
    expect(over('e f c g')).toEqual(['chord', 'escape', 'chord', 'chord']);
    expect(over('c a e g')).toEqual(['chord', 'hanging', 'chord', 'chord']);
    expect(over('c f f e')).toEqual(['chord', 'repeated', 'held', 'chord']);
  });
});

describe('places worth a second look (core_25 rule 4)', () => {
  it('core_25.AC3 finds nothing in a plain tune that comes home', () => {
    expect(kinds(HOME)).toEqual([]);
  });

  it('core_25.AC3 finds a half step held against the left hand that never moves on by step, not one that resolves', () => {
    const left = '[C,E,G,]4 | [C,E,G,]4 |]';
    expect(kinds(tune('c f2 c | c4 |]', left))).toContain('grind');
    expect(kinds(tune('c f e c | c4 |]', left))).not.toContain('grind');
  });

  it('core_25.AC3 finds a note outside the key met once, not one the tune leans on by half step', () => {
    const left = '[C,E,G,]4 | [C,E,G,]4 | [C,E,G,]4 |]';
    expect(kinds(tune('c e _a c | c e g e | c4 |]', left))).toContain('foreign');
    expect(kinds(tune('c e g ^f | g e g e | c4 |]', left))).not.toContain('foreign');
  });

  it('core_25.AC3 finds a leap past an octave and back, a bar three times in a row, and a slip off the beat', () => {
    expect(kinds(tune("c d e f | g b' g f | e d c2 |]"))).toContain('leap');
    expect(kinds(tune('c d e c | c d e c | c d e c | c4 |]'))).toContain('same-bar');
    expect(kinds(tune('c d e f | g f e d | z/2 c d e f/2 | z/2 c d e f/2 | e d e d | c d e f | g f e d | c4 |]'))).toContain('off-beat');
  });

  it('core_25.AC3 finds a leapt-to note that rubs and leaps away, a bar no chord explains and outer voices in the same fifths', () => {
    expect(kinds(tune('c f c g | c4 |]', '[C,E,G,]4 | [C,E,G,]4 |]'))).toContain('hanging');
    expect(kinds(tune('e f ^f g | c4 |]', '[C,^C,D,^D,]4 | [C,E,G,]4 |]'))).toContain('misfit');
    expect(kinds(tune('g a b a | c4 |]', 'C D E D | C4 |]'))).toContain('parallel');
    expect(kinds(tune('g a b a | c4 |]', 'E F G F | C4 |]'))).not.toContain('parallel');
  });

  it('core_25.AC3 does not ask an upbeat for a chord of its own', () => {
    expect(kinds(tune('c/4^c/4d/4^d/4 | e c e g | c3 |]', 'z | [C,E,G,]4 | [C,E,G,]3 |]'))).not.toContain('misfit');
  });

  it('core_25.AC3 finds a chord from outside the key that leads nowhere, not one that falls a fifth', () => {
    const over = (middle: string, tuneBar: string) => kinds(tune(`c e g e | ${tuneBar} | g4 | c4 |]`, `[C,E,G,]4 | ${middle}4 | [G,B,D]4 | [C,E,G,]4 |]`));
    expect(over('[E,^G,B,]', 'e ^g b e')).toContain('odd-chord');
    expect(over('[D,^F,A,]', 'd ^f a d')).not.toContain('odd-chord');
  });

  it('core_25.AC3 reads a last note tied over the bar line against what lies under it there, or before where nothing does', () => {
    const end = (last: string, lh: string) => kinds(tune(`c2 e2 | g2 e2 | ${last} |]`, `[C,E,G,]4 | [C,E,G,]4 | ${lh} |]`)).filter((k) => k.endsWith('-end'));
    expect(end('c4- | c4', '[F,A,]4 | [C,E,G,]4')).toEqual([]);
    expect(end('c4- | c4', '[F,A,]4 | z4')).toEqual(['open-end']);
    expect(end('f4- | f4', '[G,,B,,D,]4 | z4')).toEqual(['half-end']);
  });

  it('core_25.AC3 tells an end at home, an end on the fifth and an end nowhere apart', () => {
    const end = (last: string, low: string) => kinds(tune(`c e g e | ${last}4 |]`, `[C,E,G,]4 | ${low} |]`)).filter((k) => k.endsWith('end'));
    expect(end('c', '[C,E,G,]4')).toEqual([]);
    expect(end('d', '[G,,B,,D,]4')).toEqual(['half-end']);
    expect(end('a', '[F,,A,,C,]4')).toEqual(['open-end']);
    expect(end('f', '[D,,F,,A,,]4')).toEqual(['open-end']);
    expect(kinds(tune('c e g e | f4 |]'))).toContain('open-end');
    expect(kinds(tune('c e g e | d c B c/ d/ |]'))).toContain('short-end');
  });
});

describe('the lines a reviewer reads (core_25 rules 5 and 6)', () => {
  const clash = tune('c f2 c | c4 |]', '[C,E,G,]4 | [C,E,G,]4 |]');

  it('core_25.AC4 says how many real passages of the style hold a finding, and marks a rare one', () => {
    const rates = parseRates({ schemaVersion: 1, styles: { book: { passages: 100, share: { grind: 0.03 } }, jazz: { passages: 10, share: { grind: 0.6 } } } });
    const lines = (style?: string) => findingLines(readMusic(clash), readMusic(clash).findings, rates, style).filter((l) => l.includes('grind'));
    expect(lines()[0]).toMatch(/^RARE bar 1: grind: F5 against E3 .*\[3 in 100 real book passages have one\]$/);
    expect(lines('jazz')[0]).toMatch(/^bar 1: grind: .*\[60 in 100 real jazz passages have one\]$/);
    expect(lines('waltz')[0]).toMatch(/book/);
  });

  it('core_25.AC4 counts the share of passages with a finding, not the findings', () => {
    expect(ratesOf([clash, HOME, HOME, HOME].map((chart) => ({ chart })))).toMatchObject({ passages: 4, share: { grind: 0.25, foreign: 0 } });
  });

  it('core_25.AC5 writes every tune note with its beat, degree, length and move, and the notes under it', () => {
    const sheet = factSheet(readMusic(clash));
    expect(sheet.split('\n')[0]).toBe('2 bars, 4/4, C major by its signature');
    expect(sheet).toContain('1 C5(1) 1, 2 F5(4) 2 +4th *no step in or out over G3 m7 E3 m2 C3 4th, 4 C5(1) 1 -4th');
    expect(sheet).toContain('under: 1 G3+E3+C3 4');
    expect(FACTS_LEGEND).toContain('degree of the key');
  });
});

describe('where a bar begins and what lies on (core_25 rules 1 and 6)', () => {
  it('core_25.AC5 counts a pick-up back from its bar line and gives its notes their own length', () => {
    const sheet = factSheet(readMusic(tune('c/ d/ e/ | f2 e2 | c2- c/ |]')));
    expect(sheet).toContain('bar 0 [');
    expect(sheet).toMatch(/3\.5 C5\(1\) 0\.5, 4 D5\(2\) 0\.5 .*, 4\.5 E5\(3\) 0\.5/);
  });

  it('core_25.AC5 counts an upbeat in the middle back from its bar line too, after the short bar it completes', () => {
    const whole = tune('c e g | c2 G | c d e | c2 G | c3 |]', undefined, 'C', '3/4');
    const split = [1440, 2880, 4320, 5760].flatMap((tick, i) => (i % 2 === 0 ? [tick, tick + 960] : [tick]));
    const starts = [0, ...split];
    const barOf = (tick: number) => starts.filter((t) => t <= tick).length - 1;
    const chart: Chart = {
      ...whole, notes: whole.notes.map((n) => ({ ...n, bar: barOf(n.tick) })),
      bars: starts.map((startTick, index) => ({ index, startTick, endTick: starts[index + 1] ?? 7200 })),
    };
    const sheet = factSheet(readMusic(chart));
    expect(sheet).toMatch(/^bar 2 .*\] 1 C5\(1\) 2 /m);
    expect(sheet).toMatch(/^bar 3 .*\] 3 G4\(5\) 1 /m);
    expect(sheet).toMatch(/^bar 5 .*\] 1 C5\(1\) 2 /m);
    expect(sheet).toMatch(/^bar 6 .*\] 3 G4\(5\) 1 /m);
    expect(readMusic(chart).harmony.map((h) => h.pulse.place)).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2]);
  });

  it('core_25.AC5 keeps a note the tune holds over the bar line in the tune, not under it', () => {
    const sheet = factSheet(readMusic(tune('c e g2- | g4 |]')));
    expect(sheet).toMatch(/^bar 2 .*\] held G5\(5\) 4$/m);
    expect(sheet).not.toContain('under:');
  });

  it('core_25.AC5 lists a note held over from the bar before, and each note under the tune with its own length', () => {
    const sheet = factSheet(readMusic(tune('c e g e | c4 |]', '[C,E,]4- | [C,E,]4 |]')));
    expect(sheet.match(/under: .*/g)).toEqual(['under: 1 E3+C3 8', 'under: held E3+C3 4']);
    expect(factSheet(readMusic(tune('[cG] e g e | c4 |]', 'C,4 | C,4 |]')))).toContain('under: 1 G4 1, 1 C3 4');
  });

  it('core_25.AC5 shows some bars in their place in the whole', () => {
    const lines = factSheet(readMusic(HOME), 1, 2).split('\n').filter((l) => l.startsWith('bar'));
    expect(lines.map((l) => l.slice(0, 5))).toEqual(['bar 2', 'bar 3']);
  });

  it('core_25.AC1 marks every chord of a tune alone as guessed, moving or not', () => {
    expect(readMusic(tune('c d e | f g a | g f e | c3 |]', undefined, 'C', '3/4')).harmony.some((h) => h.heard)).toBe(false);
  });

  it('reads 6/8 in two pulses, and a new key from where it starts', () => {
    const { harmony } = readMusic(tune('c3/2 e3/2 | g3/2 e3/2 | c3 |]', '[C,E,G,]3 | [C,E,G,]3 | [C,E,G,]3 |]', 'C', '6/8'));
    expect(harmony.map((h) => h.pulse.length)).toEqual(Array.from({ length: 6 }, () => 720));
    const moved = tune('c e g e | ^f d a d | g4 |]', '[C,E,G,]4 | [D,^F,A,]4 | [G,B,D]4 |]');
    const keyed: Chart = { ...moved, keyMap: [{ tick: 0, fifths: 0, mode: 'major' }, { tick: 1920, fifths: 1, mode: 'major' }] };
    expect(kinds(moved)).toContain('half-end');
    expect(kinds(keyed)).toEqual([]);
  });
});
