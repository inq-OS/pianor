// Every character in content/characters keeps the character rules (d169), as pieces.test.ts holds every piece to
// piece:lint. A new character that breaks one fails CI with the rule it broke (`src/core/character/rules.ts`). A
// character still being made lists its known gaps here exactly, so the list can only shrink.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { characterDefSchema, type CharacterDef } from '../../src/core/character/character';
import { castProblems, characterProblems, type CharacterFacts } from '../../src/core/character/rules';
import { conversationSchema } from '../../src/core/dialogue/conversation';
import { RECALL_KINDS, RECALL_WORDS, TITLE_FITS, type RecallKind } from '../../src/core/dialogue/recall';
import { tunesAwaited } from '../../src/core/island/habits';
import { parseWandererRules } from '../../src/core/island/wanderer';
import { songIdOfChart } from '../../src/core/song/chartId';
import { songSchema, walkSong } from '../../src/core/song/schema';
import { voicesFileSchema } from '../../src/core/sound/sceneVoices';
import { parseItems } from '../../src/core/item/item';
import { strings, type StringKey } from '../../src/core/text/strings';
import { stringsEt } from '../../src/core/text/strings.et';
import { drawnText, hasGlyph } from '../../src/game/ui/pixel/font';
import { PRIZE_PICTURES } from '../../src/game/ui/pixel/prizeArt';
import { spokenPages } from '../../src/game/ui/pixel/talkArt';
import { checkPieceFolder, listPieceFolders } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';
import { loadHumming } from '../../tools/voices/files';

const root = join(__dirname, '../..');
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));
const piecesDir = join(root, 'content/pieces');
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
/** Every title a character may name (`TITLE_FITS`). */
const titles = listPieceFolders(piecesDir).flatMap((folder) => {
  const { title, titles: other } = read(`content/pieces/${folder}/piece.meta.json`) as { title: string; titles?: { et?: string } };
  return [title, other?.et ?? title].filter((s) => s.length <= TITLE_FITS);
});
const pieces = new Map(listPieceFolders(piecesDir).flatMap((folder) => {
  const compiled = checkPieceFolder(piecesDir, folder, levels).compiled;
  const chart = compiled?.chart, meta = compiled?.meta;
  return chart && meta ? [[chart.id, { bars: chart.bars.length, source: meta.source, license: meta.license, status: meta.status }] as const] : [];
}));
const conversations = new Map(readdirSync(join(root, 'content/conversations')).filter((f) => f.endsWith('.json')).map((f) => {
  const conv = conversationSchema.parse(read(`content/conversations/${f}`));
  return [conv.id, conv] as const;
}));
const items = parseItems(read('content/items/items.json'));
const characters = readdirSync(join(root, 'content/characters')).filter((f) => f.endsWith('.json'))
  .map((f) => characterDefSchema.parse(read(`content/characters/${f}`)));

/** The pieces each song is made of, in song order. */
const songs = new Map(readdirSync(join(root, 'content/songs'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
  const song = songSchema.parse(read(`content/songs/${d.name}/song.json`));
  return [song.id, walkSong(song.nodes).flatMap(({ node }) => (node.kind === 'piece' ? [node.piece] : []))] as const;
}));
/** The tunes with a piece of their own that a character teaches. */
const tunesOf = (c: CharacterDef) => Object.values(c.phrases).flat().filter((id) => songIdOfChart(id) === null);

const facts: CharacterFacts = {
  song: (id) => songs.get(id),
  piece: (id) => pieces.get(id),
  conversation: (id) => conversations.get(id),
  item: (id) => items.get(id),
  text: (key) => (key in strings ? { et: stringsEt[key as StringKey], en: strings[key as StringKey] } : undefined),
  keys: Object.keys(strings),
  hasActor: (id) => existsSync(join(root, `content/actors/${id}.json`)),
  drawn: (picture) => picture in PRIZE_PICTURES,
};

describe('every character keeps the character rules (content/characters)', () => {
  it('there is at least one character to check', () => {
    expect(characters.length).toBeGreaterThan(0);
  });

  /** What a character still being made lacks (each a tag in its doc); a gap closed must come off this list. */
  const GAPS: Record<string, readonly string[]> = {
  };

  for (const def of characters) {
    it(`ft_1_21.AC18 ${def.id}: levels of 4 to 16 bars of a real public-domain song with its background told, a lesson on its specialty, its name ??? until known, a better prize for every level, Estonian sentence-case words with no label word, its art drawn`, () => {
      expect(characterProblems(def, facts)).toEqual(GAPS[def.id] ?? []);
    });
  }

  it('a character that says who it is says the name its button shows, in both languages', () => {
    for (const def of characters) {
      const who = `talk.${def.id}.who` as StringKey;
      if (!(who in strings)) continue;
      const name = `character.${def.id}.name` as StringKey;
      expect(strings[who].toLowerCase(), `${def.id} in English`).toContain(strings[name].toLowerCase());
      expect(stringsEt[who].toLowerCase(), `${def.id} in Estonian`).toContain(stringsEt[name].toLowerCase());
    }
  });

  it('ft_1_22.AC3 whoever teaches says how a teaching went, in both languages', () => {
    for (const def of characters.filter((c) => Object.values(c.phrases).flat().length > 0)) {
      for (const [end, names] of [['teachHeard', []], ['teachNotYet', ['right', 'total']]] as const) {
        const key = `talk.${def.id}.${end}` as StringKey;
        for (const text of [strings[key], stringsEt[key]]) expect([...new Set([...(text ?? 'silent').matchAll(/\{(\w+)[^}]*\}/g)].map((m) => m[1]!))].sort(), `${key}: ${text}`).toEqual(names);
        expect(key in strings, key).toBe(true);
      }
    }
  });

  /** The teachers with one tune so far (the TODO in ft_1_22): a name goes from here once its tunes are in. */
  const ONE_TUNE = ['border-guard', 'traveller'];

  it('ft_1_22.AC23 whoever teaches has three tunes or more, one of them for both hands, so there is something new to ask for', () => {
    const teachers = characters.filter((c) => Object.values(c.phrases).flat().length > 0);
    expect(teachers.filter((c) => Object.values(c.phrases).flat().length < 3).map((c) => c.id).sort()).toEqual(ONE_TUNE);
    for (const def of teachers.filter((c) => !ONE_TUNE.includes(c.id))) {
      const taught = tunesOf(def), hands = taught.map((id) => (read(`content/pieces/${id}/piece.meta.json`) as { hands: string[] }).hands.length);
      expect(taught.length, def.id).toBeGreaterThanOrEqual(3);
      expect(hands, def.id).toContain(2);
    }
  });

  /** The memories a character can never have: of habits that wait for the student, of help to one never unwell. */
  const neverRecalls = (def: CharacterDef): readonly RecallKind[] => [...(tunesAwaited(def, 0) === null ? ['waits' as const] : []), ...(def.ailments ? [] : ['healed' as const])];

  it('ft_1_22.AC14 a character has a line for all it remembers and every moment, each naming only what its kind knows and one page long, so a memory costs no press', () => {
    for (const def of characters) {
      const long: string[] = [];
      const { recalls = {} } = conversations.get(def.conversation)!;
      expect(Object.keys(recalls).sort(), def.id).toEqual(RECALL_KINDS.filter((kind) => !neverRecalls(def).includes(kind)).sort());
      for (const [kind, keys] of Object.entries(recalls)) {
        for (const text of keys.flatMap((key) => [strings[key as StringKey], stringsEt[key as StringKey]])) {
          const names = [...text.matchAll(/\{(\w+)[^}]*\}/g)].map((m) => m[1]!);
          // a line of how the exchange went may do without the count: who won is enough
          if (kind !== 'answers' || names.length > 0) expect([...new Set(names)].sort(), text).toEqual([...(RECALL_WORDS[kind as RecallKind] ?? [])].sort());
          // the tunes it hums are named elsewhere (ft_1_82.AC13)
          if (text.includes('{tune}')) continue;
          for (const said of text.includes('{piece}') ? titles.map((title) => text.replace('{piece}', title)) : [text.replace(/\{\w+\|[^|]*\|([^}]*)\}/g, '$1')]) if (spokenPages(said).length > 1) long.push(said);
        }
      }
      expect(long, def.id).toEqual([]);
    }
  });

  it('ft_1_82.AC13 whoever hums tells every tune of its own by name, one page long, in both languages', () => {
    const wanderers = parseWandererRules(read('content/world/wanderers.json')).wanderers.map((w) => w.id);
    const { voices } = voicesFileSchema.parse(read('content/music/voices.json'));
    for (const { character, tunes } of voices.filter((v) => v.tunes !== undefined)) {
      const { sayings } = loadHumming(tunes!);
      expect(Object.keys(sayings.titles ?? {}).sort()).toEqual([...new Set(sayings.lines.map((l) => l.tune))].sort());
      // a voice made ready before its character comes to the island: nobody can ask it yet, and the lines are asked for the day it comes
      if (!wanderers.includes(character) && !characters.some((c) => c.id === character)) continue;
      const recalls = conversations.get(characters.find((c) => c.id === character)?.conversation ?? '')?.recalls;
      const keys = wanderers.includes(character) ? ['wanderer.hummed', 'wanderer.hummedBook', 'wanderer.hummedYours'] : [...recalls?.hummed ?? [], ...recalls?.hummedBook ?? [], ...recalls?.hummedYours ?? []];
      expect(keys.length, character).toBeGreaterThanOrEqual(3);
      const told = [...Object.values(sayings.titles!), ...titles];
      const said = told.flatMap((title) => keys.flatMap((key) => [strings, stringsEt].map((lines) => lines[key as StringKey].replace('{tune}', title))));
      expect(said.filter((text) => spokenPages(text).length > 1), character).toEqual([]);
      expect(said.filter((text) => [...drawnText(text)].some((letter) => !hasGlyph(letter))), character).toEqual([]);
    }
  });

  it('ft_1_95.AC2 what a character says of a tune sent to another or to it names both for every tune and friend, with letters the font has: what it remembers on one page, the rest on two at most', () => {
    const taught = [...new Set(characters.flatMap(tunesOf))].flatMap((id) => { const { title, titles: other } = read(`content/pieces/${id}/piece.meta.json`) as { title: string; titles?: { et?: string } }; return [[title, other?.et ?? title] as const]; });
    const long: string[] = [];
    for (const def of characters) for (const [key, words] of [[`talk.${def.id}.carry.asks`, ['name', 'tune']], [`talk.${def.id}.carry.arrives`, ['name', 'tune']], [`talk.${def.id}.recall.carried`, ['name', 'tune']], [`talk.${def.id}.carry.heard`, []], ['talk.carry.hummed', ['name', 'tune']], ['talk.carry.place', ['name', 'place']], ['talk.carry.waits', ['name', 'place']]] as const) {
      for (const [language, lines] of [strings, stringsEt].entries()) {
        const text = lines[key as StringKey];
        expect([...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort(), key).toEqual(words);
        for (const friend of characters) for (const tune of taught) {
          const said = text.replaceAll('{name}', lines[`character.${friend.id}.name` as StringKey]).replaceAll('{tune}', tune[language]!).replace('{place}', lines['map.scene.plaza.at']);
          if (spokenPages(said).length > (/\.(asks|arrives)$/.test(key) ? 2 : 1) || [...drawnText(said)].some((letter) => !hasGlyph(letter))) long.push(said);
        }
      }
    }
    expect([...new Set(long)]).toEqual([]);
  });

  it('ft_1_22.AC15 what a character says of another names one who comes to the island and where it stands, one page long at every place', () => {
    const others = new Set([...characters.map((c) => c.id), ...parseWandererRules(read('content/world/wanderers.json')).wanderers.map((w) => w.id)]);
    for (const def of characters) for (const [id, keys] of Object.entries(conversations.get(def.conversation)!.sees ?? {})) {
      expect(id !== def.id && others.has(id), `${def.id} of ${id}`).toBe(true);
      for (const lines of [strings, stringsEt]) for (const key of keys) {
        const text = lines[key as StringKey], places = Object.keys(strings).filter((k) => /^map\.scene\..*\.at$/.test(k)).map((k) => lines[k as StringKey]);
        expect(text).toContain('{place}');
        for (const place of places) expect(spokenPages(text.replace('{place}', place)).length, `${text} ${place}`).toBe(1);
      }
    }
  });

  it('ft_1_25.AC10 a wanderer with a habit that waits for the student has a line for it, one page long', () => {
    for (const who of parseWandererRules(read('content/world/wanderers.json')).wanderers) {
      expect(who.waits !== undefined, who.id).toBe(tunesAwaited(who, 0) !== null);
      for (const lines of who.waits === undefined ? [] : [strings, stringsEt]) {
        const text = lines[who.waits as StringKey];
        expect(text).toContain('{left}');
        expect(spokenPages(text.replace(/\{\w+\|[^|]*\|([^}]*)\}/g, '$1')).length, text).toBe(1);
      }
    }
  });

  it('ft_1_21.AC18 no prize is on two characters\' ladders', () => {
    expect(castProblems(characters)).toEqual([]);
  });
});
