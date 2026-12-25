import { kiurAdvice, kiurOffers, kiurSays, parseKiurRules, type KiurLine } from '../../core/island/kiur';
import { passedPieces } from '../../core/island/teacher';
import type { WorldState } from '../../core/island/worldState';
import type { DayString } from '../../core/contracts';
import type { Rect } from '../../core/layout/rect';
import { ART_DETAIL } from '../../core/layout/frame';
import kiurRulesJson from '../../../content/world/kiur.json';
import { dayString } from '../../io/teacher/teacherDesk';
import { contextOf } from '../context';
import { askedToday } from '../room/kiurDay';
import { teacherStatuses } from '../teacher/teacherStatuses';
import { KIUR_SIZE } from '../ui/pixel/kiur/kiurModel';

/**
 * Kiur's offer of the piano from the shoulder, in a scene (ft_1_27.AC4): what is offered, and his flight in. The scene draws it
 * and carries it out; the rules are `core/island/kiur.ts`.
 */
const KIUR_RULES = parseKiurRules(kiurRulesJson);

/** What Kiur says and the piece one press opens at the piano. */
export interface ShoulderOffer {
  readonly line: KiurLine;
  readonly piece: string;
}

/** The offer due to the player in a scene today; null when there is none or it was made today already. */
export async function offerDue(scene: Phaser.Scene, player: string, day: DayString, world: WorldState): Promise<ShoulderOffer | null> {
  if (askedToday(player, 'offer', day)) return null;
  const { profiles, pieces } = contextOf(scene), dayOf = (iso: string): DayString => dayString(new Date(iso));
  const [curriculum, log] = await Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.practiceLogOf(player).catch(() => null)]);
  if (!curriculum || !log) return null;
  // a piece this build does not have cannot be opened, so it is not offered
  const statuses = teacherStatuses(curriculum, log, (id) => pieces.find(id)?.chart.bars.length, day, dayOf).filter((s) => pieces.find(s.piece));
  const advice = kiurAdvice(statuses, KIUR_RULES, passedPieces(world, curriculum));
  const playedToday = new Set(log.bars.filter((bar) => dayOf(bar.at) === day).map((bar) => bar.pieceId));
  if (!kiurOffers({ advice, offeredToday: false, playedToday, busy: false })) return null;
  const line = kiurSays({ occasion: 'scene', advice, remindedToday: false, headsUps: [], minPlays: 0 })[0];
  return line?.offerPiano === undefined ? null : { line, piece: line.offerPiano };
}

/** His flight in from the upper right (ms), and how long each beat of his wings shows. AX-3 provisional. */
export const SHOULDER_FLIGHT = { ms: 1100, beat: 70 } as const;
/** How far he sits from the corner of the picture, in layout cells. */
const CORNER = 6;

/** Where he sits, over the student's shoulder in the lower left corner of the picture `at`, in layout cells. */
export function shoulderPerch(at: Rect): Rect {
  const w = Math.ceil(KIUR_SIZE.w / ART_DETAIL), h = Math.ceil(KIUR_SIZE.h / ART_DETAIL);
  return { x: at.x + CORNER, y: at.y + at.h - h - 2, w, h };
}

/** His place `part` (0 to 1) of the flight to `perch`: down in a swoop that flattens as he lands. */
export function shoulderFlight(at: Rect, perch: Rect, part: number): { readonly x: number; readonly y: number } {
  const t = 1 - (1 - Math.min(1, Math.max(0, part))) ** 1.6, from = { x: at.x + at.w, y: at.y + at.h * 0.12 };
  return { x: from.x + (perch.x - from.x) * t, y: from.y + (perch.y - from.y) * t + Math.sin(Math.PI * t) * at.h * 0.1 };
}
