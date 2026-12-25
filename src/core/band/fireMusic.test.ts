import { describe, expect, it } from 'vitest';
import type { FireBook } from '../island/fireEvening';
import { mulberry32 } from '../random';
import { fireMusic } from './fireMusic';

const book: FireBook = {
  musicians: new Map([
    ['fisherman', { jobs: ['tune', 'second'], tune: 'haul' }], ['scholar', { jobs: ['second', 'tune'], tune: 'ode' }], ['fiddler', { jobs: ['tune', 'second'], tune: 'branle' }], ['traveller', { jobs: ['chords'], tune: '' }],
  ]),
  tunes: [{ id: 'haul', kind: 'sea' }, { id: 'branle', kind: 'dance' }, { id: 'jig', kind: 'dance' }, { id: 'air', kind: 'quiet' }],
};
const evening = { tune: 'branle', who: ['fiddler', 'fisherman', 'scholar'] };
/** The first `n` things they play. */
const played = (present: readonly string[], n = 9) => {
  const heard: string[] = [];
  return Array.from({ length: n }, (_, i) => { const next = fireMusic(evening, present, book, heard, mulberry32(i))!; heard.push(next.tune); return next; });
};

describe('what is played by the fire (ft_1_82 rule 22)', () => {
  it('ft_1_82.AC29 the tune of the evening comes first, then the other jolly ones in turn, each led by whoever it belongs to', () => {
    const all = played(evening.who);
    expect(all[0]).toMatchObject({ tune: 'branle', seats: { tune: 'fiddler' } });
    expect(new Set(all.slice(0, 3).map(({ tune }) => tune))).toEqual(new Set(['haul', 'branle', 'jig']));
    for (const { tune, seats } of all) if (tune === 'haul') expect(seats.tune).toBe('fisherman');
  });

  it('ft_1_82.AC29 of three with two jobs between them each plays sooner or later, and the traveler has the chords', () => {
    expect(new Set(played(evening.who).flatMap(({ seats }) => Object.values(seats)))).toEqual(new Set(evening.who));
    for (const { seats } of played([...evening.who, 'traveller'])) expect(seats.chords).toBe('traveller');
  });

  it('ft_1_82.AC29 one alone, or nobody who can lead, plays no such tune', () => {
    expect(fireMusic(evening, ['fisherman'], book, [], mulberry32(1))).toBeNull();
    expect(fireMusic(evening, ['traveller'], book, [], mulberry32(1))).toBeNull();
    expect(fireMusic(evening, [], book, [], mulberry32(1))).toBeNull();
  });
});
