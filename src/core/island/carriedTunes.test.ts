import { describe, expect, it } from 'vitest';
import { knownFlag } from '../character/character';
import { readDocument, worldDocument } from '../save/documents';
import { agreeToCarry, carriedHeard, carryToAsk, tunesKnownTo, tuneUnderWay, type CarryInput } from './carriedTunes';
import type { WorldState } from './worldState';

const world = (over: Partial<WorldState> = {}): WorldState => ({ flags: ['fisherman', 'fiddler', 'scholar'].map(knownFlag), items: [], met: {}, teacherVisits: [], ...over });
const listener = (id: string, ...teaches: string[]) => ({ id, teaches });
const input = (over: Partial<CarryInput> = {}): CarryInput => ({
  world: world(), from: 'fisherman', mine: [{ piece: 'boat', playedOn: '2000-03-01' }], listeners: [listener('fiddler', 'reel')],
  today: '2000-03-05', dayOf: (iso) => iso.slice(0, 10), seed: 's', ...over,
});
const rules = { asks: 1, rest: 2 };

describe('a tune carried to a friend (ft_1_95)', () => {
  it('ft_1_95.AC1 a character asks for a tune that is the student\'s own, to one they know by name who neither teaches it nor has it', () => {
    expect(carryToAsk(input(), rules)).toEqual({ piece: 'boat', to: 'fiddler' });
    expect(carryToAsk(input({ mine: [] }), rules)).toBeNull();
    expect(carryToAsk(input({ world: world({ flags: [] }) }), rules)).toBeNull();
    expect(carryToAsk(input({ listeners: [listener('fiddler', 'boat')] }), rules)).toBeNull();
    expect(carryToAsk(input({ listeners: [listener('fisherman')] }), rules)).toBeNull();
    expect(carryToAsk(input({ listeners: [] }), rules)).toBeNull();
    expect(carryToAsk(input(), { ...rules, asks: 0 })).toBeNull();
  });

  it('ft_1_95.AC1 the tune longest unplayed goes first, one never played whole before all, to the friend with the fewest tunes', () => {
    const mine = [{ piece: 'boat', playedOn: '2000-03-03' }, { piece: 'net', playedOn: '2000-02-01' }];
    expect(carryToAsk(input({ mine }), rules)?.piece).toBe('net');
    expect(carryToAsk(input({ mine: [...mine, { piece: 'oar', playedOn: null }] }), rules)?.piece).toBe('oar');
    const carried = [{ piece: 'net', from: 'fisherman', to: 'fiddler', askedOn: '2000-02-01', heardAt: '2000-02-02T10:00:00Z' }];
    const listeners = [listener('fiddler'), listener('scholar')];
    for (const seed of ['a', 'b', 'c', 'd']) expect(carryToAsk(input({ world: world({ carried }), listeners, seed }), rules)?.to).toBe('scholar');
    // a tune the friend has is passed over for one it has not
    expect(carryToAsk(input({ world: world({ carried }), mine }), rules)).toEqual({ piece: 'boat', to: 'fiddler' });
  });

  it('ft_1_95.AC1 after a tune was heard the next is asked for only some days later', () => {
    const carried = [{ piece: 'net', from: 'fisherman', to: 'fiddler', askedOn: '2000-03-01', heardAt: '2000-03-04T10:00:00Z' }];
    expect(carryToAsk(input({ world: world({ carried }) }), rules)).toBeNull();
    expect(carryToAsk(input({ world: world({ carried }), today: '2000-03-06' }), rules)).not.toBeNull();
  });

  it('ft_1_95.AC3 the tune is on its way until its friend has heard that very piece, and one tune is on its way at a time', () => {
    const agreed = agreeToCarry(world(), { piece: 'boat', from: 'fisherman', to: 'fiddler' }, '2000-03-05');
    expect(tuneUnderWay(agreed)).toMatchObject({ piece: 'boat', to: 'fiddler' });
    expect(tuneUnderWay(agreed, () => false)).toBeNull();
    expect(tunesKnownTo(agreed, 'fiddler')).toEqual([]);
    expect(carriedHeard(agreed, 'scholar', 'boat', 'x')).toBe(agreed);
    expect(carriedHeard(agreed, 'fiddler', 'reel', 'x')).toBe(agreed);
    const heard = carriedHeard(agreed, 'fiddler', 'boat', '2000-03-05T12:00:00Z');
    expect(tuneUnderWay(heard)).toBeNull();
    expect(tunesKnownTo(heard, 'fiddler')).toMatchObject([{ piece: 'boat', from: 'fisherman' }]);
    const next = agreeToCarry(agreeToCarry(heard, { piece: 'net', from: 'fisherman', to: 'scholar' }, '2000-03-08'), { piece: 'oar', from: 'fisherman', to: 'fiddler' }, '2000-03-09');
    expect(next.carried?.map((c) => c.piece)).toEqual(['boat', 'oar']);
  });

  it('ft_1_95.AC3 the tunes carried are saved with the world, and a world from before them reads as it was', () => {
    const agreed = agreeToCarry(world(), { piece: 'boat', from: 'fisherman', to: 'fiddler' }, '2000-03-05'), heard = agreeToCarry(carriedHeard(agreed, 'fiddler', 'boat', '2000-03-05T12:00:00Z'), { piece: 'net', from: 'fisherman', to: 'scholar' }, '2000-03-08');
    for (const one of [world(), agreed, heard]) expect(readDocument(worldDocument, JSON.stringify({ ...one, schemaVersion: 1 }))).toEqual({ ok: true, value: one });
  });
});
