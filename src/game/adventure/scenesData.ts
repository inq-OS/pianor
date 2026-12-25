import birdCallsJson from '../../../content/band/bird-calls.json';
import questionsJson from '../../../content/band/questions.json';
import musiciansJson from '../../../content/band/musicians.json';
import { questionsSchema, type Question } from '../../core/band/answerRound';
import { birdCallsSchema, type BirdCall } from '../../core/band/birdCall';
import { parseMusicians, type Musician } from '../../core/band/persuade';
import { sceneDataSchema, type SceneData } from '../../core/scene/scene';
import { actorDefSchema, type ActorDef } from '../../core/scene/actor';
import { scriptSchema, type Script } from '../../core/scene/script';
import { characterDefSchema, phrasePieceCharacters, type CharacterDef } from '../../core/character/character';
import { conversationSchema, type Conversation } from '../../core/dialogue/conversation';
import { DEFAULT_TUG_RULES, type TugRules } from '../../core/exchange/tug';
import { EXCHANGE_RULES } from '../../core/exchange/answer';
import { parseConcept, type ConceptDef } from '../../core/exchange/concept';
import itemsJson from '../../../content/items/items.json';
import { parseItems, type ItemDef } from '../../core/item/item';
import { parseWandererRules, type WandererRules } from '../../core/island/wanderer';
import wanderersJson from '../../../content/world/wanderers.json';

const sceneFiles = import.meta.glob<unknown>('../../../content/scenes/*.json', { eager: true, import: 'default' });
const actorFiles = import.meta.glob<unknown>('../../../content/actors/*.json', { eager: true, import: 'default' });

/** Every scene of `content/scenes/` by its id, validated once (ft_1_24.AC1). */
export const SCENES: ReadonlyMap<string, SceneData> = new Map(Object.values(sceneFiles).map((raw) => {
  const scene = sceneDataSchema.parse(raw);
  return [scene.id, scene];
}));

/** Every actor of `content/actors/` by its id, validated once (ft_1_24.AC3). */
export const ACTORS: ReadonlyMap<string, ActorDef> = new Map(Object.values(actorFiles).map((raw) => {
  const actor = actorDefSchema.parse(raw);
  return [actor.id, actor];
}));

const scriptFiles = import.meta.glob<unknown>('../../../content/scripts/*.json', { eager: true, import: 'default' });

/** Every script of `content/scripts/` by its id, validated once (ft_1_24.AC6). */
export const SCRIPTS: ReadonlyMap<string, Script> = new Map(Object.values(scriptFiles).map((raw) => {
  const script = scriptSchema.parse(raw);
  return [script.id, script];
}));

const characterFiles = import.meta.glob<unknown>('../../../content/characters/*.json', { eager: true, import: 'default' });
const conversationFiles = import.meta.glob<unknown>('../../../content/conversations/*.json', { eager: true, import: 'default' });

/** Every character of `content/characters/` by its id, validated once (ft_1_22.AC2). */
export const CHARACTERS: ReadonlyMap<string, CharacterDef> = new Map(Object.values(characterFiles).map((raw) => {
  const character = characterDefSchema.parse(raw);
  return [character.id, character];
}));

/** The characters' phrase pieces, by piece id: the character that teaches each. */
export const CHARACTER_PIECES = phrasePieceCharacters(CHARACTERS.values());

/** Every conversation of `content/conversations/` by its id, validated once (ft_1_22.AC1; the linter runs in a unit test). */
export const CONVERSATIONS: ReadonlyMap<string, Conversation> = new Map(Object.values(conversationFiles).map((raw) => {
  const conversation = conversationSchema.parse(raw);
  return [conversation.id, conversation];
}));

/** The characters who can be won for the student's band (ft_1_83), by id, validated once. */
export const MUSICIANS: ReadonlyMap<string, Musician> = parseMusicians(musiciansJson);

/** The traveler's questions (ft_1_83), validated once. */
export const QUESTIONS: readonly Question[] = questionsSchema.parse(questionsJson).questions;
/** The birdwatcher's calls (ft_1_83), validated once. */
export const BIRD_CALLS: readonly BirdCall[] = birdCallsSchema.parse(birdCallsJson).calls;

/** The tug's numbers (ft_1_21.AC5): the System config tunables (ft_1_63), read at each use; content/challenge/rules.json holds the same defaults. */
export const TUG_RULES: TugRules = DEFAULT_TUG_RULES;
/** The exchange's numbers (ft_1_21.AC23): the System config tunables (ft_1_63), read when an exchange starts. */
export { EXCHANGE_RULES };

const conceptFiles = import.meta.glob<unknown>('../../../content/concepts/*.json', { eager: true, import: 'default' });

/** Every concept of `content/concepts/` by the character that carries it, validated once (ft_1_52 rule 9). */
export const CONCEPTS: ReadonlyMap<string, ConceptDef> = new Map(Object.values(conceptFiles).map((raw) => {
  const concept = parseConcept(raw);
  return [concept.carrier, concept];
}));

/** Every item of `content/items/items.json` by its id, validated once (ft_1_20 item model, ft_1_21.AC15). */
export const ITEMS: ReadonlyMap<string, ItemDef> = parseItems(itemsJson);

/** The wanderers the teacher can send, their keepsakes and share (ft_1_37, content/world/wanderers.json), validated once. */
export const WANDERER_RULES: WandererRules = parseWandererRules(wanderersJson);

/** How a character or a wanderer looks and moves. */
export function actorOf(id: string): ActorDef | undefined {
  return ACTORS.get(CHARACTERS.get(id)?.actor ?? WANDERER_RULES.wanderers.find((w) => w.id === id)?.actor ?? '');
}
