import type { AilmentNeed } from '../../core/ailment/ailment';
import type { CastToday } from '../../core/island/castToday';
import { castToday } from '../../core/island/castToday';
import { withCastDefaults } from '../../core/island/cast';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import type { WorldState } from '../../core/island/worldState';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { endingOn, modesOn, steadyOn, transposeOn } from '../../core/learn/progress';
import { pieceLearned } from '../../core/learn/route';
import type { PracticeLog } from '../../core/progression/practiceLog';
import { dayString } from '../../io/teacher/teacherDesk';
import { CHARACTERS, WANDERER_RULES } from '../adventure/scenesData';
import { MOVE_MINUTES, type Outing } from '../../core/island/habits';
import { Outings } from '../../core/island/outings';
import { practiceMinutes } from '../../core/progression/practiceTime';
import { contextOf } from '../context';
import { currentLook } from '../ui/pixel/sky/skyLooks';
import { tunePieces } from '../pieceList';
import { openHaunts } from './islandVisit';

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

/** The student is in the room: their next outing is settled by the next read (ft_1_25.AC8). */
export function startOuting(): void {
  outings.start();
}

/** What the outing is settled by, as it stands now. */
function outingNow(scene: Phaser.Scene, { day, log, world }: CastHereInput, learned: number): Outing {
  const { sky } = contextOf(scene).flags, { phase, wind } = currentLook(sky.now ?? Date.now(), sky.phase, sky.wind);
  const played = practiceMinutes(log, day, (iso) => dayString(new Date(iso)));
  return { moment: { move: Math.floor(played.today / MOVE_MINUTES), phase, wind }, world, minutes: played.total, learned };
}

/** The needs the player can answer (ft_1_73): with a tune learned, and the teacher's switch for its rounds on. */
export function needsAnswered(scene: Phaser.Scene): Set<AilmentNeed> {
  const { profiles, pieces } = contextOf(scene), settings = profiles.learnSettings, can = new Set<AilmentNeed>();
  if (!tunePieces(pieces.list()).some(({ chart }) => pieceLearned(chart, profiles.learnProgressOf(chart.id), settings))) return can;
  if (transposeOn(settings)) can.add('reach');
  if (endingOn(settings)) can.add('home');
  if (modesOn(settings)) can.add('colour');
  if (steadyOn(settings)) can.add('pulse');
  return can;
}

/**
 * Who stands where today for the player, as the scenes and the room show it (ft_1_37, ft_1_66): the curriculum with the
 * admin's cast defaults under it, the pieces learned, the scenes open to the player. Played, never saved.
 */
export async function castHere(scene: Phaser.Scene, input: CastHereInput): Promise<{ readonly cast: CastToday; readonly curriculum: Curriculum }> {
  const settled = outings.read();
  const { profiles, pieces, castDefaults } = contextOf(scene);
  const defaults = await castDefaults.read();
  const curriculum = withCastDefaults(input.curriculum, defaults.cast);
  const barCount = (piece: string) => pieces.find(piece)?.chart.bars.length;
  const learned = tunePieces(pieces.list()).map((p) => p.chart).filter((chart) => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings)).map((c) => c.id);
  const outing = settled(input.player, input.day, () => outingNow(scene, input, learned.length));
  const cast = castToday({
    day: input.day, log: input.log, dayOf: (iso) => dayString(new Date(iso)), barCount, characters: [...CHARACTERS.values()], world: input.world,
    curriculum, openScenes: openHaunts(scene), learned, minute: input.minute, outing, player: input.player, answers: needsAnswered(scene),
  }, { presence: DEFAULT_PRESENCE_RULES, wanderers: WANDERER_RULES });
  return { cast, curriculum };
}
