// Covers ft_1_82.AC13 (the tune a character tells, as the student's book has it) and AC15 (how it plays written music).
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../core/text/language';
import { chartWith } from '../../tests/helpers/charts';
import type { PlaceNow } from '../core/sound/sceneVoices';
import { playsPlainly } from '../core/voices';
import { asInBook, playsLike, tuneTitle } from './humming';
import type { Piece } from './pieceList';

afterEach(() => setLanguage('en'));

describe('the tune a character was humming (ft_1_82)', () => {
  it('ft_1_82.AC13 a tune is known by its title, as the book writes it where the student has it', () => {
    const book = [{ chart: { id: 'syne', title: 'Auld Lang Syne', titles: { et: 'Eesti nimi' } } }] as unknown as Piece[];
    const title = tuneTitle('auld-lang-syne')!;
    expect(asInBook(title, book, [])).toEqual({ title: 'Auld Lang Syne', inBook: true });
    setLanguage('et');
    expect(asInBook(title, book, [])).toEqual({ title: 'Eesti nimi', inBook: true });
    // turned off for the student, or never in the book
    expect(asInBook(title, book, ['syne'])).toEqual({ title: 'Auld Lang Syne', inBook: false });
    expect(asInBook(title, [], [])).toEqual({ title: 'Auld Lang Syne', inBook: false });
    expect(tuneTitle('no-such-tune')).toBeNull();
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

  it('goes by the dials the admin turned for it, and by its own for the rest', () => {
    const quick = playsLike('oak-spirit', day, { nature: { pace: 1 } })(phrase);
    expect(quick.lengthMs).toBeLessThan(playsLike('oak-spirit', day)(phrase).lengthMs * 0.9);
    expect(quick.notes.map((n) => n.velocity)).toEqual(playsLike('oak-spirit', day)(phrase).notes.map((n) => n.velocity));
  });

  it('is plain for one with no voice', () => {
    expect(playsLike(undefined, day)(phrase)).toEqual(playsPlainly(phrase));
  });
});
