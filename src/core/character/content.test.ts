import { describe, expect, it } from 'vitest';
import { pieceMetaSchema } from '../chart/schema';
import { conversationSchema } from '../dialogue/conversation';
import { continueTalk, lintConversation, startTalk, type TalkFacts } from '../dialogue/talk';
import keri from '../../../content/world/keri.json';
import { mayStandIn } from '../island/haunts';
import { headsUpLine, placeKey } from '../island/presenceRules';
import { strings } from '../text/strings';
import { wholePlaces, type ScenePlace } from '../world/openScenes';
import itemsJson from '../../../content/items/items.json';
import { bandInventory, parseItems } from '../item/item';
import { conceptSchema } from '../exchange/concept';
import { characterDefSchema, knownFlag, prizeFor, winPrize } from './character';

const characters = import.meta.glob<unknown>('../../../content/characters/*.json', { eager: true, import: 'default' });
const concepts = import.meta.glob<unknown>('../../../content/concepts/*.json', { eager: true, import: 'default' });
const conversations = import.meta.glob<unknown>('../../../content/conversations/*.json', { eager: true, import: 'default' });
const metas = import.meta.glob<unknown>('../../../content/pieces/*/piece.meta.json', { eager: true, import: 'default' });

const fileId = (path: string) => path.split('/').pop()!.replace(/\.json$/, '');
const pieces = new Map(Object.values(metas).map((m) => pieceMetaSchema.parse(m)).map((m) => [m.id, m]));
// the places a character is drawn to; a part of one (the docks' hut) is told of as the place
const sceneIds = wholePlaces<ScenePlace>(keri.scenes).map((scene) => scene.id);
const conversationIds = new Set(Object.values(conversations).map((c) => conversationSchema.parse(c).id));

describe('every character in content/characters (ft_1_22.AC2)', () => {
  it('parses, is named by its file, and every reference resolves: keys, its conversation, its phrases', () => {
    expect(Object.keys(characters).length).toBeGreaterThan(0);
    for (const [path, raw] of Object.entries(characters)) {
      const c = characterDefSchema.parse(raw);
      expect(c.id, path).toBe(fileId(path));
      // ft_1_25.AC5: Kiur's heads-up about it in every scene it may be in, and where that scene is
      const keys = [c.musicTie, ...(c.name.kind === 'generated' ? [] : [c.name.name]), ...sceneIds.filter((scene) => mayStandIn(c, scene)).flatMap((scene) => [headsUpLine(c.id, scene).line, placeKey(scene)])];
      for (const key of keys) expect(key in strings, `${c.id}: ${key}`).toBe(true);
      expect(conversationIds.has(c.conversation), `${c.id}: conversation ${c.conversation}`).toBe(true);
      for (const [level, ids] of Object.entries(c.phrases)) {
        for (const id of ids ?? []) {
          const meta = pieces.get(id);
          expect(meta, `${c.id}: phrase ${id}`).toBeDefined();
          // The difficulty of the piece its tug is played on (the first) is the tug's level, the other tunes keep the estimator's (d138); its style is the character's,
          // unless it is an original piece the maintainer approved for the game (d169).
          if (id === ids[0]) expect(meta!.difficulty, `${id} difficulty`).toBe(Number(level));
          const approvedOriginal = meta!.status === 'approved' && meta!.styles.includes('original');
          if (!approvedOriginal) expect(meta!.styles.some((s) => (c.styles as readonly string[]).includes(s)), `${id} style`).toBe(true);
        }
      }
    }
  });
});

/** Who still asks plainly, a move of its own to come (ft_1_21, the `TODO` on the traveler's move). */
const PLAIN_SO_FAR = ['traveller'];

it('ft_1_21.AC37 every character asks by something of its own, a concept or a move, and no two by the same', () => {
  const carried = new Map(Object.values(concepts).map((raw) => conceptSchema.parse(raw)).map((c) => [c.carrier, c.id]));
  const own = Object.values(characters).map((raw) => characterDefSchema.parse(raw)).map((c) => ({ id: c.id, by: [carried.get(c.id), c.move].filter((x) => x !== undefined) }));
  expect(own.filter((c) => c.by.length !== 1)).toEqual(PLAIN_SO_FAR.map((id) => ({ id, by: [] })));
  expect(new Set(own.flatMap((c) => c.by)).size).toBe(own.length - PLAIN_SO_FAR.length);
});

it('ft_1_22.AC15 every place somebody may stand in has the words for where it is', () => {
  expect(sceneIds.filter((scene) => !(placeKey(scene) in strings))).toEqual([]);
});

/**
 * The character rules (d169, d263), held by a test so a new character cannot miss one; the rules a test
 * cannot judge (a folklore name, a tune that fits, true facts) are the checklist in docs/architect/cast-and-phrases.md.
 */
describe('every character keeps the character rules (ft_1_22.AC10)', () => {
  const convs = new Map(Object.values(conversations).map((raw) => conversationSchema.parse(raw)).map((c) => [c.id, c]));

  it('ft_1_22.AC10 is "???" until the student picks a choice that asks who they are: no talk names them on the way', () => {
    for (const raw of Object.values(characters)) {
      const c = characterDefSchema.parse(raw);
      const conv = convs.get(c.conversation)!;
      const naming = Object.entries(conv.nodes).filter(([, n]) => (n.effects ?? []).some((e) => 'setFlag' in e && e.setFlag === knownFlag(c.id)));
      expect(naming.length, `${c.id}: a node that sets ${knownFlag(c.id)}`).toBeGreaterThan(0);
      for (const [id] of naming) {
        expect(id, `${c.id}: the talk opens on its naming node`).not.toBe(conv.start);
        // reached only by a choice the student picks, never by walking on (talking and leaving is not enough)
        // or skipped into from another way the same answer goes, itself held to this
        const walkedInto = Object.entries(conv.nodes).filter(([from, n]) => n.next === id && !naming.some(([other]) => other === from)).map(([from]) => from);
        expect(walkedInto, `${c.id}: ${id} is reached without a choice`).toEqual([]);
        const asked = Object.values(conv.nodes).some((n) => (n.choices ?? []).some((ch) => ch.next === id)), skipped = naming.some(([, n]) => n.next === id);
        expect(asked || skipped, `${c.id}: a choice leads to ${id}`).toBe(true);
      }
      expect(naming.some(([id]) => Object.values(conv.nodes).some((n) => (n.choices ?? []).some((ch) => ch.next === id))), `${c.id}: a choice asks who it is`).toBe(true);
      expect(lintConversation(conv, { hasKey: (k) => k in strings }), `${c.id}: the AX-0 test`).toEqual([]);
    }
  });

  it('plays only pieces with an open licence and a named source, and tells about each one it teaches', () => {
    for (const raw of Object.values(characters)) {
      const c = characterDefSchema.parse(raw);
      for (const id of Object.values(c.phrases).flat()) {
        const meta = pieces.get(id)!;
        // a draft until it is approved (d262)
        expect(['draft', 'approved'], `${id} status`).toContain(meta.status);
        expect(['public-domain', 'CC0-1.0'], `${id} licence`).toContain(meta.license);
        expect(meta.source.trim().length, `${id} source`).toBeGreaterThan(0);
        expect(`piece.${id}.about` in strings, `${id}: the string piece.${id}.about, what the character tells about it`).toBe(true);
      }
      // the node that teaches a piece says its about line first
      for (const [node, n] of Object.entries(convs.get(c.conversation)!.nodes)) {
        for (const e of n.effects ?? []) if ('teach' in e) expect(n.line, `${c.id}: ${node} teaches ${e.teach}`).toBe(`piece.${e.teach}.about`);
      }
    }
  });
});

describe('every conversation in content/conversations (ft_1_22.AC2)', () => {
  it('teaches and checks only pieces that exist', () => {
    for (const raw of Object.values(conversations)) {
      const conv = conversationSchema.parse(raw);
      for (const effect of Object.values(conv.nodes).flatMap((n) => n.effects ?? [])) {
        const id = 'teach' in effect ? effect.teach : 'checkup' in effect ? effect.checkup : undefined;
        if (id !== undefined) expect(pieces.has(id), `${conv.id}: piece ${id}`).toBe(true);
      }
    }
  });
});

describe('the prize ladder (ft_1_21.AC18)', () => {
  const items = parseItems(itemsJson);
  const puuvaim = characterDefSchema.parse(Object.entries(characters).find(([path]) => fileId(path) === 'puuvaim')![1]);

  it('ft_1_21.AC18 the win line names the rung of the level won: Puuvaim gives the oak leaf, the acorn and the golden leaf for levels 1 to 3', () => {
    expect([1, 2, 3].map((level) => winPrize(puuvaim, level, items)?.id)).toEqual(['oak-leaf', 'acorn', 'golden-leaf']);
    for (const level of [1, 2, 3]) expect(winPrize(puuvaim, level, items)?.name).toBe(items.get(puuvaim.prizes![level - 1]!)!.name);
    // past the ladder, or a rung that is no item: no prize in the line
    expect(winPrize(puuvaim, 6, items)).toBeUndefined();
    expect(winPrize({ prizes: ['no-such-item'] }, 1, items)).toBeUndefined();
  });

  it('ft_1_21.AC18 an old save holding the golden leaf (the top rung when the ladder had three) reads as rung 3 of 5 with no migration: the rung it was won for', () => {
    const band = bandInventory(['oak-leaf', 'acorn', 'golden-leaf'], items, [puuvaim.prizes!]);
    expect(band).toEqual([{ item: items.get('golden-leaf'), rung: { at: 3, of: 5 } }]);
  });

  it('ft_1_21.AC18 a won tug at level N gives rung N, the first for level 1; past the top or with no ladder, nothing', () => {
    const def = { prizes: ['leaf', 'acorn', 'gold'] };
    expect([1, 2, 3].map((level) => prizeFor(def, level))).toEqual(['leaf', 'acorn', 'gold']);
    expect([0, 4, 1.5].map((level) => prizeFor(def, level))).toEqual([undefined, undefined, undefined]);
    expect(prizeFor({}, 1)).toBeUndefined();
    expect(() => characterDefSchema.parse({ ...(Object.values(characters)[0] as object), prizes: [] })).toThrow();
  });

  it('ft_1_21.AC18 Puuvaim\'s ladder climbs from a plain oak leaf at level 1 to the seed of life, five rungs, one per level', () => {
    const puuvaim = characterDefSchema.parse(Object.entries(characters).find(([p]) => fileId(p) === 'puuvaim')![1]);
    expect(puuvaim.prizes).toEqual(['oak-leaf', 'acorn', 'golden-leaf', 'singing-branch', 'seed-of-life']);
  });
});

describe("Puuvaim, the first character", () => {
  it('is a folk spirit on the knoll whose conversation teaches its level 1 phrase and passes the AX-0 test (ft_1_22.AC1)', () => {
    const raw = Object.entries(characters).find(([p]) => fileId(p) === 'puuvaim')![1];
    const puuvaim = characterDefSchema.parse(raw);
    expect(puuvaim).toMatchObject({ kind: 'spirit', styles: ['folk'], scenes: ['knoll'] });
    const conv = conversationSchema.parse(Object.entries(conversations).find(([p]) => fileId(p) === 'puuvaim')![1]);
    expect(lintConversation(conv, { hasKey: (k) => k in strings })).toEqual([]);
    const teaches = Object.values(conv.nodes).flatMap((n) => n.effects ?? []).filter((e) => 'teach' in e);
    expect(teaches).toEqual([{ teach: puuvaim.phrases[1]![0] }]);
    for (const id of Object.values(puuvaim.phrases).flat()) expect(['draft', 'approved'], id).toContain(pieces.get(id)!.status);
  });

  it('plays its first talk, a later talk, the invitation to the tug and the talk after teaching as cast-and-phrases.md section 5 drafts them', () => {
    const conv = conversationSchema.parse(Object.entries(conversations).find(([p]) => fileId(p) === 'puuvaim')![1]);
    const facts: TalkFacts = { flags: [], items: [], met: [], taught: [], knowledge: false };
    const lines = (step: ReturnType<typeof startTalk>, picks: number[]): string[] => {
      const seen: string[] = [];
      let s = step;
      while (s !== null) {
        seen.push(s.line);
        s = s.end ? null : continueTalk(conv, s, s.choices.length > 0 ? picks.shift() : undefined);
      }
      return seen;
    };
    const first = startTalk(conv, facts)!;
    // the first talk: his greeting and his music tie, then his menu: who he is, teach or leave; no tug before he taught (ft_1_22.AC1, AC10)
    expect(lines(first, [1])).toEqual(['talk.puuvaim.hello', 'character.puuvaim.music', 'talk.puuvaim.menu', 'piece.both-hands.about']);
    // asked who he is, he answers and offers his menu again
    expect(lines(startTalk(conv, facts), [0, 0])).toEqual(['talk.puuvaim.hello', 'character.puuvaim.music', 'talk.puuvaim.menu', 'talk.puuvaim.who', 'piece.both-hands.about']);
    expect(lines(startTalk(conv, { ...facts, flags: ['met-puuvaim', 'known-puuvaim'] }), [2])).toEqual(['talk.puuvaim.menu', 'talk.puuvaim.bye']);
    // the first talk after teaching: his taught line, and he leaves
    const after = startTalk(conv, { ...facts, flags: ['met-puuvaim'], taught: ['both-hands'] })!;
    expect(after.line).toBe('talk.puuvaim.taught');
    expect(after.outcome).toEqual({ leave: true });
    // a later talk: under what to play together he offers the tug, the invitation
    const games = continueTalk(conv, startTalk(conv, { ...after.facts, flags: [...after.facts.flags, 'known-puuvaim'] })!, 1)!;
    expect(games.line).toBe('talk.puuvaim.play');
    const tug = continueTalk(conv, games, 0)!;
    expect(tug.line).toBe('talk.puuvaim.tug');
    expect(tug.outcome).toEqual({ tug: 1 });
  });
});
