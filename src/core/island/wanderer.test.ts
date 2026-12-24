import { describe, expect, it } from 'vitest';
import wanderersJson from '../../../content/world/wanderers.json';
import itemsJson from '../../../content/items/items.json';
import type { Curriculum } from '../curriculum/curriculum';
import { curriculumDocument, worldDocument } from '../save/documents';
import type { Hummed } from '../dialogue/recall';
import { setCast } from './cast';
import {
  DEFAULT_WANDERER_RULES, giveKeepsake, keptToday, parseWandererRules, playedFor, sendWanderer, wandererAsks, wandererIdle, wandererPiece, wandererVerdict, wandererWords, wanderersAiling, wanderersToday,
} from './wanderer';
import type { WorldState } from './worldState';

const rules = DEFAULT_WANDERER_RULES;
const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const open = [{ id: 'knoll' }, { id: 'port' }];

describe('the wanderers as content', () => {
  it('content/world/wanderers.json holds the defaults, and every keepsake is an item', () => {
    expect(parseWandererRules(wanderersJson)).toEqual(DEFAULT_WANDERER_RULES);
    const items = new Set(itemsJson.items.map((i) => i.id));
    for (const id of rules.keepsakes) expect(items.has(id), id).toBe(true);
    expect(rules.wanderers.length).toBeGreaterThan(0);
  });
});

describe('a wanderer the teacher sends (ft_1_37)', () => {
  it('ft_1_37.AC6 stands in an open scene on the day it was sent, and on no other day', () => {
    const id = rules.wanderers[0]!.id;
    const sent = sendWanderer(plain, id, '1998-11-18');
    expect(wanderersToday(sent, '1998-11-17', open, rules)).toEqual({});
    const today = wanderersToday(sent, '1998-11-18', open, rules);
    expect(open.map((s) => s.id)).toContain(today[id]);
    expect(wanderersToday(sent, '1998-11-18', open, rules)).toEqual(today);
    expect(wanderersToday(sent, '1998-11-19', open, rules)).toEqual({});
    expect(wanderersToday(sent, '1998-11-18', [], rules)).toEqual({});
    expect(wanderersToday(setCast(sent, id, { on: false }), '1998-11-18', open, rules)).toEqual({});
  });

  it('sending it again the same day replaces the first, and the sending is kept in the curriculum document', () => {
    const id = rules.wanderers[0]!.id;
    const twice = sendWanderer(sendWanderer(plain, id, '1998-11-18'), id, '1998-11-18', 'twinkle');
    expect(twice.cast?.sent).toEqual([{ wanderer: id, day: '1998-11-18', piece: 'twinkle' }]);
    expect(curriculumDocument.parse(curriculumDocument.serialize(twice))).toEqual(twice);
  });

  it('ft_1_37.AC6 asks for the piece the teacher named, else a learned piece drawn for the day, else none', () => {
    const id = rules.wanderers[0]!.id;
    const named = sendWanderer(plain, id, '1998-11-18', 'twinkle');
    expect(wandererPiece(named, id, '1998-11-18', ['a', 'b'])).toBe('twinkle');
    const set = sendWanderer(setCast(plain, id, { piece: 'lullaby' }), id, '1998-11-18');
    expect(wandererPiece(set, id, '1998-11-18', ['a', 'b'])).toBe('lullaby');
    const drawn = sendWanderer(plain, id, '1998-11-18');
    const piece = wandererPiece(drawn, id, '1998-11-18', ['b', 'a', 'c']);
    expect(['a', 'b', 'c']).toContain(piece);
    expect(wandererPiece(drawn, id, '1998-11-18', ['c', 'a', 'b'])).toBe(piece);
    expect(wandererPiece(drawn, id, '1998-11-18', [])).toBeUndefined();
    expect(wandererPiece(drawn, id, '1998-11-17', ['a'])).toBeUndefined();
  });

  it('ft_1_22.AC16 remembers the piece it was last given a keepsake for, from the day after', () => {
    const id = rules.wanderers[0]!.id;
    const once = giveKeepsake(empty, id, '1998-11-18', rules, 'twinkle');
    const world = giveKeepsake(giveKeepsake(once, 'another', '1998-11-20', rules, 'lullaby'), id, '1998-11-21', rules, 'little-steps');
    expect(playedFor(empty, id, '1998-11-18')).toBeUndefined();
    expect(playedFor(once, id, '1998-11-18')).toBeUndefined();
    expect(playedFor(once, id, '1998-11-19')).toBe('twinkle');
    expect(playedFor(world, id, '1998-11-21')).toBe('twinkle');
    expect(playedFor(world, id, '1998-11-25')).toBe('little-steps');
    expect(worldDocument.parse(worldDocument.serialize(world))).toEqual(world);
    // a gift kept before the piece was
    expect(playedFor(giveKeepsake(empty, id, '1998-11-18', rules), id, '1998-11-19')).toBeUndefined();
  });

  it('ft_1_22.AC16 asks for another learned piece than the one it was last played, unless that is the only one or the teacher named it', () => {
    const id = rules.wanderers[0]!.id, days = Array.from({ length: 20 }, (_, i) => `1998-11-${String(i + 10)}`);
    for (const day of days) {
      const sent = sendWanderer(plain, id, day);
      expect(wandererPiece(sent, id, day, ['a', 'b', 'c'], undefined, 'b')).not.toBe('b');
      expect(wandererPiece(sent, id, day, ['b'], undefined, 'b')).toBe('b');
      expect(wandererPiece(sendWanderer(plain, id, day, 'b'), id, day, ['a', 'b'], undefined, 'b')).toBe('b');
    }
  });

  it('ft_1_22.AC16 speaks of the piece it was last played as it asks: of another before the plain ask, of the same once more', () => {
    expect(wandererAsks('twinkle', undefined)).toEqual(['wanderer.ask']);
    expect(wandererAsks('twinkle', 'lullaby')).toEqual(['wanderer.askAfter', 'wanderer.ask']);
    expect(wandererAsks('twinkle', 'twinkle')).toEqual(['wanderer.askAgain', 'wanderer.ask']);
  });

  it('ft_1_73.AC3 ft_1_73.AC8 may be homesick or seasick where it stands, but asks for the piece the teacher named and nothing else', () => {
    const id = 'traveller', day = '1998-11-18';
    const ill = [{ id, ailments: [{ need: 'home', picture: 'far-home' }, { need: 'pulse', picture: 'rough-sea' }], visitor: true }];
    const sent = sendWanderer(plain, id, day);
    expect(wanderersAiling(sent, day, [id], rules)).toEqual(ill);
    expect(wanderersAiling(sent, day, [], rules)).toEqual([]);
    // each has its own words
    const words = ['far-home', 'rough-sea'].map((picture) => wandererWords(rules, id, picture)!);
    expect(new Set(words.flatMap((w) => [w.ask, w.pleasure, w.well])).size).toBe(6);
    expect(wandererWords(rules, id, 'grey-sky')).toBeUndefined();
    expect(wanderersAiling(sendWanderer(plain, id, day, 'twinkle'), day, [id], rules)).toEqual([]);
    expect(wanderersAiling(setCast(sent, id, { piece: 'lullaby' }), day, [id], rules)).toEqual([]);
  });

  it('ft_1_25.AC10 with nothing to ask it says once a visit how many more pieces it waits for, then that it gave its keepsake or is passing by', () => {
    const idle = (learned: number | null, kept = true, said = false) => wandererIdle(rules, 'traveller', { kept, learned, said });
    expect([0, 2].map((learned) => idle(learned))).toEqual([{ key: 'wanderer.traveller.waits', left: 3 }, { key: 'wanderer.traveller.waits', left: 1 }]);
    expect(idle(0, false)).toEqual({ key: 'wanderer.traveller.waits', left: 3 });
    // said once, its habit open, or the log not read yet
    for (const done of [idle(0, true, true), idle(3), idle(null)]) expect(done).toEqual({ key: 'wanderer.thanks' });
    expect(idle(3, false)).toEqual({ key: 'wanderer.passing' });
    // one without such a line of its own
    const plainOne = { wanderers: rules.wanderers.map((w) => ({ ...w, waits: undefined })) };
    expect(wandererIdle(plainOne, 'traveller', { kept: true, learned: 0, said: false })).toEqual({ key: 'wanderer.thanks' });
  });

  it('ft_1_82.AC13 with nothing to ask it tells first which tune it was humming', () => {
    const idle = (as: Hummed['as']) => wandererIdle(rules, 'traveller', { kept: true, learned: 0, said: false, hummed: { title: 'Annie Laurie', as } });
    expect(idle('hummed')).toEqual({ key: 'wanderer.hummed', tune: 'Annie Laurie' });
    expect(idle('hummedBook')).toEqual({ key: 'wanderer.hummedBook', tune: 'Annie Laurie' });
    expect(idle('hummedYours')).toEqual({ key: 'wanderer.hummedYours', tune: 'Annie Laurie' });
  });

  it('ft_1_37.AC7 ft_1_37.AC8 keeps a keepsake when the play reaches the share its neediness needs, never takes anything', () => {
    const id = rules.wanderers[0]!.id;
    expect(wandererVerdict(plain, id, 0.8, rules)).toEqual({ needed: 0.8, kept: true });
    expect(wandererVerdict(plain, id, 0.79, rules)).toEqual({ needed: 0.8, kept: false });
    const needy = setCast(plain, id, { neediness: 5 });
    expect(wandererVerdict(needy, id, 0.95, rules)).toEqual({ needed: 1, kept: false });
    const easy = setCast(plain, id, { neediness: 1 });
    expect(wandererVerdict(easy, id, 0.6, rules)).toEqual({ needed: 0.6, kept: true });
  });

  it('ft_1_37.AC9 gives one keepsake a wanderer a day, kept in the world, several of a kind side by side', () => {
    const id = rules.wanderers[0]!.id;
    const one = giveKeepsake(empty, id, '1998-11-18', rules);
    expect(one.items).toHaveLength(1);
    expect(rules.keepsakes).toContain(one.items[0]);
    expect(keptToday(one, id, '1998-11-18')).toBe(true);
    expect(giveKeepsake(one, id, '1998-11-18', rules)).toBe(one);
    let world = one;
    for (const day of ['1998-11-19', '1998-11-20', '1998-11-21', '1998-11-22', '1998-11-23', '1998-11-24']) world = giveKeepsake(world, id, day, rules);
    expect(world.items).toHaveLength(7);
    expect(new Set(world.items).size).toBeLessThan(7);
    expect(worldDocument.parse(worldDocument.serialize(world))).toEqual(world);
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: 1, ...empty })).wandererGifts).toBeUndefined();
  });
});
