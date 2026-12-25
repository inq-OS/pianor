// Covers ft_1_82.AC13 (the tune a character tells, as the student's book has it), AC15 (how it plays written music) and AC17 (the student's tunes).
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../core/text/language';
import { chartWith } from '../../tests/helpers/charts';
import type { PlaceNow } from '../core/sound/sceneVoices';
import { playsPlainly } from '../core/voices';
import { carriedLines, comingLines, linesFromStudent, playsLike, shippedTitles, sentTune, toldOf, yourLines } from './humming';
import type { Piece } from './pieceList';

afterEach(() => setLanguage('en'));

describe('the tune a character was humming (ft_1_82)', () => {
  it('ft_1_82.AC13 a tune is told by its title, as the book writes it where the student has it', () => {
    const book = [{ chart: { id: 'syne', title: 'Auld Lang Syne', titles: { et: 'Eesti nimi' } } }] as unknown as Piece[];
    expect(toldOf('auld-lang-syne', book, [])).toEqual({ title: 'Auld Lang Syne', as: 'hummedBook' });
    setLanguage('et');
    expect(toldOf('auld-lang-syne', book, [])).toEqual({ title: 'Eesti nimi', as: 'hummedBook' });
    // turned off for the student, or never in the book
    expect(toldOf('auld-lang-syne', book, ['syne'])).toEqual({ title: 'Auld Lang Syne', as: 'hummed' });
    expect(toldOf('auld-lang-syne', [], [])).toEqual({ title: 'Auld Lang Syne', as: 'hummed' });
    expect(toldOf('no-such-tune', [], [])).toBeNull();
  });

  const tune = (id: string, title: string, more: object = {}): Piece =>
    ({ chart: { ...chartWith([60, 62, 64, 65, 67, 64, 62, 60].map((midi, i) => ({ tick: i * 480, dur: 480, midi }))), id, title }, ...more }) as unknown as Piece;
  const on = (day: number) => ({ learnedAt: `2000-01-${10 + day}T10:00:00.000Z` });

  it('ft_1_82.AC17 the tunes the student learned last go round, told as theirs', () => {
    const pieces = [1, 2, 3, 4, 5, 6, 7].map((n) => tune(`p${n}`, `Tune ${n}`));
    const learning = { p1: on(1), p2: on(2), p3: on(3), p4: on(4), p5: on(5), p6: on(6), p7: {} };
    const ids = [...new Set(yourLines(pieces, [], learning).map((l) => l.tune))];
    // six are learned, the seventh only begun: the newest five
    expect(ids.map((id) => toldOf(id, pieces, [])!)).toEqual([6, 5, 4, 3, 2].map((n) => ({ title: `Tune ${n}`, as: 'hummedYours' })));
    expect(yourLines(pieces, [], {})).toEqual([]);
  });

  it('ft_1_82.AC20 the first piece before the student goes round too, exactly as it is written, told as one of the book', () => {
    const pieces = [tune('next', 'Next'), tune('later', 'Later')], charts = pieces.map((p) => p.chart);
    const lines = comingLines(charts, pieces, []), [id] = new Set(lines.map((l) => l.tune));
    expect(lines.every((l) => l.exact && l.tune === id)).toBe(true);
    expect(toldOf(id!, pieces, [])).toEqual({ title: 'Next', as: 'hummedBook' });
    // turned off after it was hummed
    expect(toldOf(id!, pieces, ['next'])).toBeNull();
    // learned, it is the student's own
    expect(yourLines(pieces, [], { next: on(1) }).some((l) => l.exact)).toBe(false);
  });

  it('ft_1_82.AC20 no study is hummed beforehand, no piece turned off, none a character knows anyway, none too long a name to tell: the one beside it is', () => {
    const beside = tune('beside', 'Beside');
    for (const piece of [tune('study', 'Five Fingers', { styles: ['exercise'] }), tune('off', 'Turned Off'), tune('syne', 'Auld Lang Syne'), tune('long', 'A Tune with a Name That Goes On and On and On')]) {
      expect(comingLines([piece.chart], [piece], ['off']), piece.chart.title).toEqual([]);
      const [line] = comingLines([piece.chart, beside.chart], [piece, beside], ['off']);
      expect(toldOf(line!.tune, [piece, beside], ['off']), piece.chart.title).toEqual({ title: 'Beside', as: 'hummedBook' });
    }
  });

  it('ft_1_95.AC5 a tune sent to a character goes round with that one alone, told as whose it is; none it has of its own, none turned off', () => {
    const pieces = [tune('boat', 'The Boat'), tune('own:reel', 'The Reel'), tune('syne', 'Auld Lang Syne')];
    const sent = (piece: string, to: string, heardAt?: string) => ({ piece, from: 'fiddler', to, askedOn: '2000-01-10', ...(heardAt ? { heardAt } : {}) });
    const world = { carried: [sent('boat', 'fisherman', '2000-01-10T10:00:00Z'), sent('own:reel', 'fisherman', '2000-01-12T10:00:00Z'), sent('boat', 'puuvaim')] };
    const heard = (id: string, hidden: string[] = []) => [...new Set(carriedLines(id, world, pieces, hidden).map((l) => l.tune))];
    const told = heard('fisherman').map((id) => toldOf(id, pieces, [], { nameOf: (who) => `the ${who}` }));
    expect(told).toEqual(['The Boat', 'The Reel'].map((title) => ({ title, as: 'hummedFrom', name: 'the fiddler' })));
    // the one who sent it plays it with the friend, and says only that it is in the book
    expect(toldOf(sentTune('fiddler', 'boat'), pieces, [], { by: 'fiddler' })).toEqual({ title: 'The Boat', as: 'hummedBook' });
    expect(heard('fisherman', ['boat'])).toHaveLength(1);
    expect([heard('puuvaim'), heard('scholar'), carriedLines('fisherman', null, pieces, [])]).toEqual([[], [], []]);
    const known = shippedTitles('puuvaim')[0]!, theirs = { carried: [sent('t', 'puuvaim', '2000-01-10T10:00:00Z')] };
    expect(carriedLines('puuvaim', theirs, [tune('t', known)], [])).toEqual([]);
  });

  it('ft_1_95.AC5 the friend hums a newly learned tune that was brought to it as its sender\'s alone, never as the student\'s too; the others hum it as the student\'s', () => {
    const pieces = [tune('boat', 'The Boat'), tune('kite', 'The Kite')], learning = { boat: on(1), kite: on(2) };
    const world = { carried: [{ piece: 'boat', from: 'fiddler', to: 'fisherman', askedOn: '2000-01-10', heardAt: '2000-01-10T10:00:00Z' }] };
    const told = (id: string) => [...new Set(linesFromStudent(id, world, pieces, [], learning).map((l) => l.tune))].map((t) => { const { title, as } = toldOf(t, pieces, [], { nameOf: () => 'x' })!; return `${title} ${as}`; }).sort();
    expect(told('fisherman')).toEqual(['The Boat hummedFrom', 'The Kite hummedYours']);
    expect(told('puuvaim')).toEqual(['The Boat hummedYours', 'The Kite hummedYours']);
  });

  it('ft_1_82.AC21 a tune played with others of the band is told by its title', () => {
    const titleOf = (id: string) => (id === 'up-she-rises' ? 'Up She Rises' : undefined);
    expect(toldOf('band:up-she-rises', [], [], { bandTitleOf: titleOf })).toEqual({ title: 'Up She Rises', as: 'hummed' });
    expect(toldOf('band:gone', [], [], { bandTitleOf: titleOf })).toBeNull();
  });

  it('ft_1_82.AC33 a tune in a style is told by its name, played alone or by two', () => {
    expect(toldOf('traveler-rumba', [], [])).toEqual({ title: 'Rumba from the Road', as: 'hummed' });
    expect(toldOf('band:plaza-musette', [], [], { bandTitleOf: () => undefined })).toEqual({ title: 'Waltz under the Lanterns', as: 'hummed' });
  });

  it('ft_1_82.AC17 no study, no tune turned off, none a character knows anyway, none too long a name to tell', () => {
    const pieces = [tune('study', 'Five Fingers', { styles: ['exercise'] }), tune('off', 'Turned Off'), tune('syne', 'Auld Lang Syne'), tune('long', 'A Tune with a Name That Goes On and On and On')];
    expect(yourLines(pieces, ['off'], { study: on(1), off: on(2), syne: on(3), long: on(4) })).toEqual([]);
  });
});

describe('how a character plays written music (ft_1_82.AC15)', () => {
  const phrase = chartWith([0, 1, 2, 3, 4, 5, 6, 7].map((beat) => ({ tick: beat * 480, dur: 480, midi: 60 + beat })));
  const day = { phase: 'day', wind: 1 } as const;
  const loudness = (voice: string, now: PlaceNow = day) => {
    const { notes } = playsLike(voice, now)(phrase);
    return notes.reduce((sum, n) => sum + n.velocity, 0) / notes.length;
  };

  it('is its own: the oak spirit asks slower and softer than the fisherman', () => {
    expect(playsLike('oak-spirit', day)(phrase).lengthMs).toBeGreaterThan(playsLike('fisherman', day)(phrase).lengthMs * 1.08);
    expect(loudness('fisherman')).toBeGreaterThan(loudness('oak-spirit') + 8);
  });

  it('follows the hour and the wind it feels', () => {
    expect(loudness('fisherman', { phase: 'night', wind: 1 })).toBeLessThan(loudness('fisherman') - 8);
    expect(loudness('fisherman', { phase: 'day', wind: 3 })).toBeGreaterThan(loudness('fisherman') + 8);
  });

  it('ft_1_82.AC34 the fiddler plays softer in the rain', () => {
    expect(loudness('fiddler', { phase: 'day', wind: 1, weather: 'rain' })).toBeLessThan(loudness('fiddler') - 4);
  });

  it('goes by the dials the admin turned for it, and by its own for the rest', () => {
    const quick = playsLike('oak-spirit', day, { nature: { pace: 1 } })(phrase);
    expect(quick.lengthMs).toBeLessThan(playsLike('oak-spirit', day)(phrase).lengthMs * 0.9);
    expect(quick.notes.map((n) => n.velocity)).toEqual(playsLike('oak-spirit', day)(phrase).notes.map((n) => n.velocity));
  });

  it('is plain for one with no voice', () => {
    expect(playsLike(undefined, day)(phrase)).toEqual(playsPlainly(phrase));
  });
});
