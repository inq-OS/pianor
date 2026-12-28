import type { AilmentNeed } from '../../core/ailment/ailment';
import type { CastToday } from '../../core/island/castToday';
import { castToday } from '../../core/island/castToday';
import { withCastDefaults } from '../../core/island/cast';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import type { WorldState } from '../../core/island/worldState';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { ENDING_STEPS } from '../../core/ending';
import { MODE_STEPS } from '../../core/mode';
import { STEADY_STEPS } from '../../core/steady';
import { BY_EAR_STEPS } from '../../core/byear';
import { JOINED_STEPS } from '../../core/joined';
import { SLOW_STEPS } from '../../core/slow';
import { TRANSPOSE_STEPS } from '../../core/transpose';
import { byEarOn, endingOn, joinedOn, modesOn, slowOn, steadyOn, transposeOn } from '../../core/learn/progress';
import { pieceLearned } from '../../core/learn/route';
import type { PracticeLog } from '../../core/progression/practiceLog';
import { dayString } from '../../io/teacher/teacherDesk';
import { bandTuneKinds } from '../adventure/bandWishes';
import { keepsRhythm } from '../../core/band/jam';
import { ringsOn } from '../../core/sound/sceneVoices';
import { CHARACTERS, MUSICIANS, WANDERER_RULES } from '../adventure/scenesData';
import { MOVE_MINUTES, type Outing } from '../../core/island/habits';
import { Outings, type Out } from '../../core/island/outings';
import { walksBetween, type Walk } from '../../core/island/walks';
import { practiceMinutes } from '../../core/progression/practiceTime';
import { contextOf } from '../context';
import { tunePieces } from '../pieceList';
import { BALLADS } from '../band/ballads';
import { STYLE_TUNES } from '../band/styleTunes';
import { openHaunts } from './islandVisit';
import { lookNow } from './lookNow';
import { fullAccess } from '../fullAccess';
import type { CastChanges } from '../../core/island/sceneCast';

/** What `castHere` needs of the moment: the player's own documents, read by the scene, and the day and minute now. */
export interface CastHereInput {
  readonly player: string;
  readonly day: string;
  /** Minutes after midnight. */
  readonly minute: number;
  readonly world: WorldState;
  /** The player's curriculum as read, before the admin's defaults are put under it. */
  readonly curriculum: Curriculum;
  readonly log: PracticeLog;
}

const outings = new Outings();

/** Who a power user brought into a scene or sent away from it, by scene (ft_Y_20.AC9): held until they are back in the room, never saved. */
const byHand = new Map<string, CastChanges>();
const UNCHANGED: CastChanges = new Map();

/** The changes a power user made to the cast of scene `id`; none for any other player. */
export function castChanges(from: Phaser.Scene, id: string): CastChanges {
  return (fullAccess(from) && byHand.get(id)) || UNCHANGED;
}

export function changeCast(id: string, changes: CastChanges): void {
  byHand.set(id, changes);
}

/** Every scene has its own cast again. */
export function forgetCastChanges(): void {
  byHand.clear();
}

/** The student is in the room: their next outing is settled by the next read (ft_1_25.AC8), and a power user's changes to the scenes are over. */
export function startOuting(): void {
  forgetCastChanges();
  outings.start();
}

/** The student opens the map: the outing they last saw there (`walksHere`). */
export function outOnMap(): Out | null {
  return outings.onMap();
}

let onTheWay: readonly Walk[] = [];

/** The student leaves the map for a scene while `walks` are still under way: who walks there is seen coming in (ft_1_24.AC10). */
export function leaveWalkers(walks: readonly Walk[]): void {
  onTheWay = walks;
}

/** Who comes into `scene` as the student opens it, and from which scene; told once. */
export function comingTo(scene: string): Map<string, string> {
  const walks = onTheWay;
  onTheWay = [];
  return new Map(walks.filter(({ to }) => to === scene).map(({ who, from }) => [who, from]));
}

/** What the outing is settled by, as it stands now. */
/** Who can keep the rhythm of a jam: those on strings first, for an accordion's chords lie where the others lead. */
const RHYTHM = [...MUSICIANS].filter(([, m]) => keepsRhythm(m.instrument)).sort(([, a], [, b]) => Number(b.instrument === 'nylon') - Number(a.instrument === 'nylon') || Number(ringsOn(b.instrument)) - Number(ringsOn(a.instrument))).map(([id]) => id);

function outingNow(scene: Phaser.Scene, { day, log, world, minute }: CastHereInput, learned: number): Outing {
  const { phase, wind, weather } = lookNow(scene);
  const played = practiceMinutes(log, day, (iso) => dayString(new Date(iso)));
  return { moment: { move: Math.floor(played.today / MOVE_MINUTES), phase, wind, weather }, world, minutes: played.total, learned, ...(minute === undefined ? {} : { minute }), played: contextOf(scene).profiles.playedWith, level: contextOf(scene).profiles.progress.level.level };
}

/** The needs the player can answer (ft_1_73): with a tune learned, and the teacher's switch for its rounds on. */
export function needsAnswered(scene: Phaser.Scene): Set<AilmentNeed> {
  const { profiles, pieces } = contextOf(scene), settings = profiles.learnSettings, can = new Set<AilmentNeed>();
  if (!tunePieces(pieces.all()).some(({ chart }) => pieceLearned(chart, profiles.learnProgressOf(chart.id), settings))) return can;
  if (transposeOn(settings)) can.add('reach');
  if (endingOn(settings)) can.add('home');
  if (modesOn(settings)) can.add('colour');
  if (steadyOn(settings)) can.add('pulse');
  if (joinedOn(settings)) can.add('join');
  if (byEarOn(settings)) can.add('ear');
  if (slowOn(settings)) can.add('pace');
  return can;
}

/** The needs whose rounds the player knows to the last step: a character asks for those for the pleasure of it (ft_1_73.AC11). */
export function needsMastered(scene: Phaser.Scene): Set<AilmentNeed> {
  const { profiles } = contextOf(scene), known = (steps: readonly { readonly id: string }[], { cleared }: { readonly cleared: readonly string[] }) => steps.every(({ id }) => cleared.includes(id));
  const all: readonly [AilmentNeed, boolean][] = [
    ['reach', known(TRANSPOSE_STEPS, profiles.transposeProgress)], ['home', known(ENDING_STEPS, profiles.endingProgress)],
    ['colour', known(MODE_STEPS, profiles.modeProgress)], ['pulse', known(STEADY_STEPS, profiles.steadyProgress)],
    ['join', known(JOINED_STEPS, profiles.joinedProgress)], ['ear', known(BY_EAR_STEPS, profiles.byEarProgress)],
    ['pace', known(SLOW_STEPS, profiles.slowProgress)],
  ];
  return new Set(all.flatMap(([need, mastered]) => (mastered ? [need] : [])));
}

/**
 * Who stands where today for the player, as the scenes and the room show it (ft_1_37, ft_1_66): the curriculum with the
 * admin's cast defaults under it, the pieces learned, the scenes open to the player. Played, never saved.
 */
export async function castHere(scene: Phaser.Scene, input: CastHereInput): Promise<{ readonly cast: CastToday; readonly curriculum: Curriculum; readonly learned: number }> {
  const { at, curriculum, outing, learned } = await standing(scene, input), cast = at(outing);
  seen = { player: input.player, cast };
  return { cast, curriculum, learned };
}

let seen: { readonly player: string; readonly cast: CastToday } | null = null;

/** Who stands where as it was read last for `player`; null before the first read. */
export const castSeen = (player: string): CastToday | null => (seen?.player === player ? seen.cast : null);

/** Who walks over the map as the student opens it (ft_1_24.AC5): those who moved since `last`, what they saw there before (`outOnMap`). */
export async function walksHere(scene: Phaser.Scene, input: CastHereInput, last: Out | null): Promise<Walk[]> {
  const { at, outing } = await standing(scene, input);
  return last === null || last.outing === outing || last.player !== input.player || last.day !== input.day ? [] : walksBetween(at(last.outing), at(outing));
}

/** What `castHere` reads, the outing under way, and the cast of an outing. */
async function standing(scene: Phaser.Scene, input: CastHereInput): Promise<{ readonly at: (outing: Outing) => CastToday; readonly curriculum: Curriculum; readonly outing: Outing; readonly learned: number }> {
  const settled = outings.read();
  const { profiles, pieces, castDefaults, flags } = contextOf(scene);
  const defaults = await castDefaults.read();
  const curriculum = withCastDefaults(input.curriculum, defaults.cast);
  const learned = tunePieces(pieces.all()).map((p) => p.chart).filter((chart) => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings)).map((c) => c.id);
  const at = (outing: Outing): CastToday => castToday({
    day: input.day, log: input.log, dayOf: (iso) => dayString(new Date(iso)), characters: [...CHARACTERS.values()], world: input.world,
    curriculum, openScenes: openHaunts(scene), learned, minute: input.minute, outing, player: input.player, answers: needsAnswered(scene),
    ...(flags.evenings === false ? {} : { ballads: BALLADS.map(({ tune }) => tune), styles: STYLE_TUNES.map(({ id }) => id), fireBook: { musicians: MUSICIANS, tunes: bandTuneKinds(scene) }, rhythm: RHYTHM }),
  }, { presence: DEFAULT_PRESENCE_RULES, wanderers: WANDERER_RULES });
  return { at, curriculum, learned: learned.length, outing: settled(input.player, input.day, () => outingNow(scene, input, learned.length)) };
}
