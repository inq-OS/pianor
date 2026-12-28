import chordsJson from '../../../content/trainer/chords.json';
import earLevelsJson from '../../../content/trainer/ear-levels.json';
import type { Chart } from '../../core/chart';
import { suggestOn } from '../../core/learn/progress';
import { nextRoad } from '../../core/plans/playerRoad';
import { chordStepOf, exerciseToday, pieceAsks, type SuggestedTrainer } from '../../core/suggest';
import type { ExerciseWorth } from '../../core/progression/exercisePay';
import { keyName } from '../../core/editor/key';
import type { NoteNaming } from '../../core/text/noteName';
import { t } from '../../core/text/strings';
import { chordWorth, loadChordContent } from '../../core/trainer/chordTrainer';
import { loadEarLevels } from '../../core/trainer/earLevels';
import { earLevelOf, earRowFor, earWorth, rowQuestions } from '../../core/trainer/earTrainer';
import { noteWorth } from '../../core/trainer/noteTrainer';
import { readingRange } from '../../core/trainer/readingRound';
import { sessionStart } from '../../core/trainer/session';
import { shapeWorth } from '../../core/trainer/shapeTrainer';
import { shapeOfItem } from '../../core/trainer/trainerItems';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import type { Bitmap } from '../ui/pixel/bitmap';
import { chordCard, earCard, noteCard, scaleCard } from '../ui/pixel/exerciseArt';
import { EAR_LADDER, READING_LADDERS } from '../profile/ladders';
import { loadRoad } from '../road/roadData';
import { startScene } from '../scenes';
import { demandOn } from './demand';
import { knownTo } from './suggestion';

type Context = Pick<GameContext, 'profiles' | 'pieces' | 'teacher'>;

const earRows = loadEarLevels(earLevelsJson).levels;
const chords = loadChordContent(chordsJson);
const topOf = (ladder: (typeof READING_LADDERS)[number]) => ({ id: ladder.id, top: ladder.levels.length });

/** An exercise as the room's map shows it: its name, the stand's for its trainer or the very scale's, its card, and what a press opens. */
export interface RoomExercise {
  readonly name: (naming: NoteNaming) => string;
  readonly picture: () => Bitmap;
  readonly open: (from: Phaser.Scene) => void;
}

/**
 * The exercise suggested to the active player today beside the piece they work on (core_26 rule 9), kept in their save; null
 * when no skill lags, when today's is done, when the teacher switched suggestions off, while a teacher's plan has a next step
 * and when the road cannot be read, as a plan may be on it.
 */
export async function readExercise(context: Context, inHand: Chart, now: Date = new Date()): Promise<RoomExercise | null> {
  const { profiles, pieces } = context;
  const player = profiles.profile.id;
  if (!suggestOn(profiles.learnSettings)) return null;
  const roads = await loadRoad(context).then((r) => (r.unread ? null : r.roads)).catch(() => null);
  if (roads === null || nextRoad(roads) !== null || profiles.profile.id !== player) return null;
  const today = dayString(now), levels = profiles.ladderLevels;
  const played = pieces.all().map((p) => p.chart).filter((chart) => chart.id === inHand.id || knownTo(context, chart));
  // what the trainer holds where it opens for the student: the next reading level, the row of the ear level
  const worth = { note: () => noteWorth(readingRange(READING_LADDERS, levels)), ear: () => earWorth(rowQuestions(earRowFor(earRows, earLevelOf(profiles.earPoints).level))) };
  // the scales and chords of the piece in hand the student has not shown yet: each still holds XP
  const open = (worthOf: (item: string) => ExerciseWorth) => (item: string) => {
    const { paid, full } = profiles.exercisePot(worthOf(item));
    return paid < full;
  };
  const asks = pieceAsks(inHand, chords);
  // the scale played longest ago first, so the hands take turns
  const lastDay = (item: string) => profiles.trainerItemSeen(item)?.day ?? '';
  const scales = asks.shape.filter(open((item) => shapeWorth(shapeOfItem(item)!))).sort((a, b) => lastDay(a).localeCompare(lastDay(b)));
  const triads = asks.chord.filter(open((item) => ({ [item]: chordWorth(chords, chordStepOf(chords, item))[item]! })));
  const found = exerciseToday({
    played: played.map(demandOn), levels, reading: READING_LADDERS.map(topOf), ear: topOf(EAR_LADDER), open: { shape: scales.length, chord: triads.length },
    left: (trainer) => {
      const { paid, full } = profiles.exercisePot(worth[trainer]());
      return paid < full;
    },
    doneToday: (trainer) => profiles.trainerSessions.some((s) => s.trainer === trainer && dayString(sessionStart(s)) === today),
    log: profiles.exerciseSuggestions, today,
  });
  if (found === null) return null;
  // a save that fails costs only the record: the same exercise is chosen again on the next visit
  void profiles.keepExerciseSuggestions(found.log);
  const scale = () => shapeOfItem(scales[0]!)!;
  const exercises: Readonly<Record<SuggestedTrainer, RoomExercise>> = {
    note: { name: () => t('room.theory'), picture: noteCard, open: (from) => startScene(from, 'noteTrainer') },
    ear: { name: () => t('room.ear'), picture: earCard, open: (from) => startScene(from, 'earTrainer') },
    // at the very scale, and at the step that asks the chord, the piece's chords every other time
    shape: { name: (naming) => t('room.scaleOf', { key: keyName(scale().fifths, scale().mode, naming) }), picture: scaleCard, open: (from) => startScene(from, 'shapeTrainer', { choice: scale() }) },
    chord: { name: () => t('room.chords'), picture: chordCard, open: (from) => startScene(from, 'chordTrainer', { step: chordStepOf(chords, triads[0]!), wanted: triads }) },
  };
  return exercises[found.shown.trainer];
}
