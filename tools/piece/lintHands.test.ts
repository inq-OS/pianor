// Covers ft_0_04.AC4: the warnings of au05 about two hands on one key, a bare rub, unread fingers and a tempo in quarters.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkPiece } from '../../src/core/piece/check';
import { loadLevelsFile } from './levels';
import { contentStyles } from './styles';

const { levels } = loadLevelsFile(join(__dirname, '../../content/curriculum/levels.json'));

interface Music {
  rh?: string;
  lh?: string;
  meter?: string;
  tempo?: string;
  phrases?: { name: string; bars: [number, number] }[];
  own?: boolean;
}

/** The bars and messages of one warning in a piece written in quarters, for the hands given. */
function warned(rule: string, { rh, lh, meter = '4/4', tempo = '1/4=80', phrases = [], own }: Music): string[] {
  const voices = [...(rh ? [['RH', 'treble', rh] as const] : []), ...(lh ? [['LH', 'bass', lh] as const] : [])];
  const abc = `X:1\nT:Test\nM:${meter}\nL:1/4\nQ:${tempo}\nK:C\n${voices.map(([v, clef]) => `V:${v} clef=${clef}\n`).join('')}${voices.map(([v, , music]) => `V:${v}\n${music} |]\n`).join('')}`;
  const meta = { id: 'test', title: 'Test', level: 7, status: 'draft', hands: voices.map(([v]) => v), phrases, styles: ['original'], tags: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' } };
  const check = checkPiece({ folder: null, abc, meta: JSON.stringify(meta), levels, styles: contentStyles, ...(own ? { privatePiece: true } : {}) });
  expect(check.compiled.chart, check.diagnostics.map((d) => d.message).join('\n')).not.toBeNull();
  return check.lint.filter((d) => d.rule === rule).map((d) => d.message);
}

describe('a key one hand strikes while the other holds it', () => {
  it('is named at the stroke, whichever hand holds', () => {
    expect(warned('held-key', { rh: 'C4', lh: 'E,2 C2' })).toEqual([expect.stringMatching(/^bar 1, beat 3: the left hand strikes C4 while the right hand still holds it/)]);
    expect(warned('held-key', { rh: 'E2 C2', lh: 'C4' })).toEqual([expect.stringMatching(/^bar 1, beat 3: the right hand strikes C4/)]);
  });

  it('counts a tied note to the end of its tie, and once', () => {
    expect(warned('held-key', { rh: 'C4- | C4', lh: 'E,4 | E,2 C2' })).toHaveLength(1);
  });

  it('is fine where the note has ended, is staccato, or both hands strike at once', () => {
    expect(warned('held-key', { rh: 'C2 E2', lh: 'E,2 C2' })).toEqual([]);
    expect(warned('held-key', { rh: '.C4', lh: 'E,2 C2' })).toEqual([]);
    expect(warned('held-key', { rh: 'C4', lh: 'C4' })).toEqual([]);
  });
});

describe('a bare half step or minor ninth between the hands', () => {
  it('is named when both strike it for a beat or more, though the tune steps on', () => {
    expect(warned('rub', { rh: 'F E D2', lh: 'E,2 G,2' })).toEqual([expect.stringMatching(/^bar 1, beat 1: the hands strike F4 and E3 together/)]);
    expect(warned('rub', { rh: 'C4', lh: 'B,4' })).toHaveLength(1);
    expect(warned('rub', { rh: 'E4', lh: 'F4' }), 'hands crossed').toHaveLength(1);
  });

  it('is fine when short, softened by another note, struck apart, octaves wider, or a major seventh', () => {
    expect(warned('rub', { rh: 'F/ E/ D3', lh: 'E,4' })).toEqual([]);
    expect(warned('rub', { rh: 'F4', lh: '[C,E,]4' })).toEqual([]);
    expect(warned('rub', { rh: 'G F E2', lh: 'E,4' })).toEqual([]);
    expect(warned('rub', { rh: 'B4', lh: 'C,4' })).toEqual([]);
    expect(warned('rub', { rh: 'C4', lh: 'B4' }), 'hands crossed').toEqual([]);
    expect(warned('rub', { rh: 'f4', lh: 'E,4' })).toEqual([]);
  });

  it('counts the beat of the meter: a quarter is no whole beat in 6/8', () => {
    expect(warned('rub', { rh: 'F E/ D3/2', lh: 'E,3', meter: '6/8', tempo: '3/8=60' })).toEqual([]);
  });
});

describe('finger numbers a student cannot read on from', () => {
  it('names a note outside the hand, once until the next number', () => {
    expect(warned('finger-missing', { rh: '!1!C D E F | c2 c2 | !5!c4' })).toEqual([expect.stringMatching(/^bar 2, beat 1: no finger for C5/)]);
  });

  it('names a step past the thumb, which must turn', () => {
    expect(warned('finger-missing', { rh: '!2!D !1!C B, C' })).toEqual([expect.stringMatching(/^bar 1, beat 3: no finger for B3/)]);
  });

  it('lets the open hand reach a little past the thumb or the little finger', () => {
    expect(warned('finger-missing', { lh: '!4!G,, !2!B,, D, B,,' })).toEqual([]);
    expect(warned('finger-missing', { rh: '!1!C E A2' })).toEqual([]);
  });

  it('names the first note of a hand that has numbers, and says nothing of a hand with none', () => {
    expect(warned('finger-missing', { rh: 'C D !3!E F' })).toEqual([expect.stringMatching(/^bar 1, beat 1: this hand has finger numbers, but its first note C4 has none/)]);
    expect(warned('finger-missing', { rh: 'C D E c' })).toEqual([]);
  });

  it('lets a figure go on with its fingers on other keys', () => {
    expect(warned('finger-missing', { rh: '!1!C !2!E !5!c z | D F d z' })).toEqual([]);
  });
});

describe('one finger on two neighbouring keys', () => {
  it('is named inside a phrase', () => {
    expect(warned('finger-repeated', { rh: '!1!C !2!D !2!E F' })).toEqual([expect.stringMatching(/^bar 1, beat 3: finger 2 plays E4 right after D4/)]);
  });

  it('is named after a tied note, and not where another voice holds on through a tie', () => {
    expect(warned('finger-repeated', { rh: '!1!C D E/ F/ G/ !2!D/- | D/ !2!E/ F G2' })).toHaveLength(1);
    expect(warned('finger-repeated', { rh: 'z !2!D !2!E F & !1!C- C3' })).toEqual([]);
  });

  it('is fine after a long or staccato note, at a new phrase, or sliding off a black key', () => {
    expect(warned('finger-repeated', { rh: '!2!D2 !2!E F' })).toEqual([]);
    expect(warned('finger-repeated', { rh: '!1!C .!2!D !2!E F' })).toEqual([]);
    expect(warned('finger-repeated', { rh: '!1!C D E !4!F | !4!G F E D', phrases: [{ name: 'A', bars: [1, 1] }, { name: 'B', bars: [2, 2] }] })).toEqual([]);
    expect(warned('finger-repeated', { rh: '!1!C !2!^D !2!E F' })).toEqual([]);
  });
});

describe('a tempo in quarters where the beat is a dotted quarter', () => {
  it('is named with the beats it comes to', () => {
    expect(warned('tempo-beat', { rh: 'C3/2 D3/2', meter: '6/8', tempo: '1/4=72' })).toEqual([expect.stringMatching(/72 quarters are 48 beats a minute/)]);
    expect(warned('tempo-beat', { rh: 'C3/2 D3/2', meter: '6/8', tempo: '72' })).toHaveLength(1);
  });

  it('is fine in dotted quarters or eighths, in simple time, and in an own piece, whose tempo the editor writes', () => {
    expect(warned('tempo-beat', { rh: 'C3/2 D3/2', meter: '6/8', tempo: '3/8=48' })).toEqual([]);
    expect(warned('tempo-beat', { rh: 'C3/2 D3/2', meter: '6/8', tempo: '1/8=112' })).toEqual([]);
    expect(warned('tempo-beat', { rh: 'C4' })).toEqual([]);
    expect(warned('tempo-beat', { rh: 'C3/2 D3/2', meter: '6/8', tempo: '1/4=72', own: true })).toEqual([]);
  });
});
