// Covers ft_1_83.AC4, ft_1_83.AC5: a host of the band asks for a kind of tune and an instrument, one of them just out of reach; the seats are won by hosts.
import { describe, expect, it } from 'vitest';
import type { EveningRecord, WorldState } from '../island/worldState';
import { worldDocument } from '../save/documents';
import { eveningStage, hostsWon, type TogetherRound } from './evening';
import type { TuneKind } from './tune';
import { WISH_ROUNDS, WISH_RULES, agreeWish, allMet, comingAlong, playedWish, seatsWon, wishAhead, wishMet, wishOf, wishStage, type WishBook } from './wishes';

const DAY = '2000-02-20';
const met = { firstDay: '2000-01-01', lastDay: '2000-01-01', taught: ['a-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } as const;
/** The island with these musicians won, these met, and these evenings. */
const world = (won: readonly string[], known: readonly string[] = [], evenings: Record<string, EveningRecord> = {}, rounds: Record<string, number> = {}): WorldState => ({
  flags: [], items: [], teacherVisits: [], met: Object.fromEntries([...won, ...known].map((id) => [id, met])),
  band: { musicians: { ...Object.fromEntries(known.map((id) => [id, { rounds: rounds[id] ?? 0 }])), ...Object.fromEntries(won.map((id) => [id, { joinedOn: '2000-01-10', job: 'tune' as const }])) }, evenings },
});
const heard = { on: '2000-02-01', playedOn: '2000-02-02' };
const book = (...learned: string[]): WishBook => ({
  musicians: ['fisherman', 'accordionist', 'birdwatcher', 'fiddler'],
  tunes: ([['haul', 'sea'], ['reel', 'dance'], ['jig', 'dance'], ['lull', 'quiet'], ['bells', 'feast']] as [string, TuneKind][]).map(([id, kind]) => ({ id, kind })),
  learned: (part) => learned.includes(part),
});
const rounds = (right: number, of = 20): TogetherRound[] => Array.from({ length: WISH_ROUNDS }, () => ({ right, of }));

describe('an evening a host has wishes for', () => {
  it('ft_1_83.AC5 one musician sits beside the student at first, more once more hosts heard the band', () => {
    const hosts = (n: number) => world([], [], Object.fromEntries(['a', 'b', 'c', 'd'].slice(0, n).map((id) => [id, heard])));
    expect([0, 1, 2, 3, 4].map((n) => seatsWon(hosts(n), DAY))).toEqual([1, 2, 2, 3, 3]);
  });

  it('ft_1_83.AC4 it wishes for a musician met and not won yet, with a kind of tune the student can play', () => {
    const now = world(['fisherman'], ['birdwatcher', 'fiddler'], { fisherman: heard }, { fiddler: 2 });
    expect(wishOf(now, 'fisherman', DAY, book('haul-second'))).toEqual({ kind: 'sea', with: 'fiddler' });
    // met, but it has taught nothing yet: not within reach
    const stranger = { ...now, met: { ...now.met, fiddler: { ...met, taught: [] } } };
    expect(wishOf(stranger, 'fisherman', DAY, book('haul-second')).with).toBe('birdwatcher');
  });

  it('ft_1_83.AC4 with nobody left to win it wishes for one of the band and a kind the student has no part of', () => {
    const now = world(['fisherman', 'accordionist'], [], { fisherman: heard });
    expect(wishOf(now, 'fisherman', DAY, book('haul-second', 'jig-chords-full'))).toEqual({ kind: 'quiet', with: 'accordionist' });
    // everything learned: something of all that, still
    expect(wishOf(now, 'fisherman', DAY, book('haul-tune', 'jig-tune', 'lull-tune', 'bells-tune')).kind).toBe('sea');
  });

  it('ft_1_83.AC4 while the band has one seat it wishes for a kind of tune alone', () => {
    expect(wishOf(world(['fiddler'], ['birdwatcher']), 'fiddler', DAY, book('reel-tune'))).toEqual({ kind: 'sea' });
  });

  it('ft_1_83.AC4 what was wished for least comes first, so the hosts do not all ask for the same', () => {
    const now = world(['fisherman', 'accordionist', 'fiddler'], [], { fisherman: { ...heard, wish: { kind: 'dance', with: 'accordionist' } }, accordionist: { ...heard, wish: { kind: 'quiet', with: 'fisherman' } } });
    expect(wishOf(now, 'fiddler', DAY, book('haul-tune'))).toEqual({ kind: 'feast', with: 'fisherman' });
    expect(wishOf(now, 'fisherman', DAY, book('haul-tune')).with).toBe('fiddler');
  });

  it('ft_1_83.AC4 a host alone goes round the kinds the student has no part of, and round the musicians', () => {
    const kinds: string[] = [], others: string[] = [];
    let now = world(['fisherman', 'accordionist', 'fiddler'], [], { fisherman: heard });
    for (let i = 0; i < 6; i++) {
      const wish = wishOf(now, 'fisherman', DAY, book('haul-tune'));
      kinds.push(wish.kind); others.push(wish.with!);
      now = world(['fisherman', 'accordionist', 'fiddler'], [], { fisherman: { ...heard, wish } });
    }
    expect(kinds).toEqual(['dance', 'quiet', 'feast', 'dance', 'quiet', 'feast']);
    expect(others).toEqual(['accordionist', 'fiddler', 'accordionist', 'fiddler', 'accordionist', 'fiddler']);
  });

  it('ft_1_83.AC4 a host asks for another kind than the last time, whatever the other hosts asked for', () => {
    const others = { fisherman: { ...heard, wish: { kind: 'sea' as const, with: 'birdwatcher' } }, fiddler: { ...heard, wish: { kind: 'sea' as const, with: 'birdwatcher' } } };
    const now = world(['fisherman', 'accordionist', 'fiddler'], ['birdwatcher'], { ...others, accordionist: { ...heard, wish: { kind: 'dance', with: 'birdwatcher' } } });
    expect(wishOf(now, 'accordionist', DAY, book('haul-tune', 'jig-tune'))).toEqual({ kind: 'sea', with: 'birdwatcher' });
  });

  it('ft_1_83.AC4 a host the student cannot meet holds the others back for some days only, and its evening still stands', () => {
    const waiting = { fiddler: { on: '2000-02-10', wish: { kind: 'sea' as const } } }, now = world(['fisherman', 'fiddler'], [], { ...waiting, fisherman: heard });
    expect(['2000-02-16', '2000-02-17'].map((day) => wishStage(now, 'fisherman', day))).toEqual([null, 'wishes']);
    const both = agreeWish(now, 'fisherman', DAY, { kind: 'dance' }, book('haul-tune'));
    expect([undefined, 'fiddler', 'accordionist'].map((host) => wishAhead(both, host)?.host)).toEqual(['fisherman', 'fiddler', 'fisherman']);
    expect(wishStage(both, 'fiddler', DAY)).toBe('wishReady');
  });

  it('ft_1_83.AC4 a host asks again some days after its last evening, and only while no other evening is agreed', () => {
    const played = world(['fisherman', 'fiddler'], [], { fisherman: { on: '2000-02-18', playedOn: '2000-02-18' } });
    expect(WISH_RULES.againAfter).toBe(4);
    expect(['2000-02-18', '2000-02-21', '2000-02-22'].map((day) => wishStage(played, 'fisherman', day))).toEqual([null, null, 'wishes']);
    expect(wishStage(played, 'fiddler', DAY)).toBe('wishes');
    expect(wishStage(played, 'birdwatcher', DAY)).toBeNull();
    // one that begins with its own tune asks for that first
    expect(wishStage(world(['fisherman']), 'fisherman', DAY, true)).toBeNull();
    expect(eveningStage(world(['fisherman']), 'fisherman', DAY)).toBe('asks');
    const agreed = agreeWish(played, 'fiddler', DAY, { kind: 'sea' }, book('haul-tune'));
    expect(wishStage(agreed, 'fisherman', '2000-02-28')).toBeNull();
  });

  it('ft_1_83.AC4 the day is further off when something is yet to be won or learned, waits for the student, and the host stays won', () => {
    const now = world(['fisherman'], ['fiddler'], { fisherman: { on: '2000-02-02', playedOn: '2000-02-03' } });
    const on = (wish: Parameters<typeof agreeWish>[3]) => agreeWish(now, 'fisherman', DAY, wish, book('haul-second')).band!.evenings!['fisherman'];
    expect(on({ kind: 'sea' })).toEqual({ on: '2000-02-23', wish: { kind: 'sea' }, heardOn: '2000-02-03' });
    expect(on({ kind: 'sea', with: 'fiddler' })!.on).toBe('2000-02-26');
    expect(on({ kind: 'dance' })!.on).toBe('2000-02-26');
    const agreed = agreeWish(now, 'fisherman', DAY, { kind: 'sea' }, book('haul-second'));
    expect(['2000-02-22', '2000-02-23', '2000-12-31'].map((day) => wishStage(agreed, 'fisherman', day))).toEqual(['wishNears', 'wishReady', 'wishReady']);
    expect(eveningStage(agreed, 'fisherman', '2000-02-23')).toBeNull();
    expect(wishAhead(agreed)).toEqual({ host: 'fisherman', on: '2000-02-23', wish: { kind: 'sea' } });
    expect(hostsWon(agreed, DAY)).toEqual(['fisherman']);
    expect(agreeWish(agreed, 'fisherman', DAY, { kind: 'feast' }, book())).toBe(agreed);
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: worldDocument.schemaVersion, ...agreed }))).toEqual(agreed);
  });

  it('ft_1_83.AC5 more musicians set in the room than there are seats: the one wished for comes first, then the host, then from the tune down', () => {
    const room = { tune: 'fiddler', second: 'student', chords: 'accordionist', bass: 'fisherman' };
    expect(comingAlong(room, 3, 'fisherman', { kind: 'sea' })).toEqual(room);
    expect(comingAlong(room, 2, 'fisherman', { kind: 'sea', with: 'accordionist' })).toEqual({ second: 'student', chords: 'accordionist', bass: 'fisherman' });
    expect(comingAlong(room, 1, 'birdwatcher', { kind: 'sea' })).toEqual({ tune: 'fiddler', second: 'student' });
  });

  it('ft_1_83.AC4 a wish is met by who sits there and what kind of tune it is, and one missed is only not there', () => {
    const seats = { tune: 'student', second: 'fisherman' };
    expect(wishMet({ kind: 'sea', with: 'fisherman' }, seats, {}, 'sea')).toEqual({ kind: true, with: true });
    expect(wishMet({ kind: 'sea', with: 'fiddler' }, seats, {}, 'dance')).toEqual({ kind: false, with: false });
    expect([wishMet({ kind: 'sea' }, seats, {}, 'sea'), wishMet({ kind: 'sea', with: 'fiddler' }, seats, {}, 'sea')].map(allMet)).toEqual([true, false]);
    // sent to rest in one round he is heard, in all of them he is not
    expect([[0], [0, 1, 2]].map((second) => wishMet({ kind: 'sea', with: 'fisherman' }, seats, { second }, 'sea').with)).toEqual([true, false]);
    const ready = agreeWish(world(['fiddler']), 'fiddler', '2000-02-01', { kind: 'sea' }, book('haul-tune'));
    expect(playedWish(ready, 'fiddler', '2000-02-02', rounds(20), true)).toBe(ready);
    expect(playedWish(ready, 'fiddler', DAY, rounds(20).slice(1), true)).toBe(ready);
    expect(playedWish(ready, 'fiddler', DAY, rounds(5), true)).toBe(ready);
    const some = playedWish(ready, 'fiddler', DAY, rounds(12), false);
    expect(some.band!.evenings!['fiddler']).toEqual({ on: '2000-02-04', wish: { kind: 'sea' }, playedOn: DAY });
    expect(hostsWon(some, '2000-02-21')).toEqual(['fiddler']);
    expect(playedWish(ready, 'fiddler', DAY, rounds(12), true).band!.evenings!['fiddler']!.full).toBe(true);
  });
});
