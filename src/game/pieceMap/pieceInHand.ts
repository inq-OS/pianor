import type Phaser from 'phaser';
import sightJson from '../../../content/trainer/sight.json';
import type { Chart } from '../../core/chart';
import { pieceDues, weekPiece } from '../../core/exchange/picker';
import { notesStatus, pieceGates, pieceInHand, pieceQuests, sideQuestFits, type Gate, type LayerId, type LayerStatus, type QuestStatus, type SideQuest } from '../../core/learn/pieceMap';
import { mendQuestStatus } from '../../core/learn/mendQuest';
import { firstSightStatus } from '../../core/learn/sideQuests';
import { slipQuestStatus } from '../../core/learn/slipQuest';
import { touchQuestStatus } from '../../core/learn/touchQuest';
import { parseSightRules } from '../../core/sight/rules';
import { pulseStatus, START_PULSE } from '../../core/learn/pulse';
import { pulseDue } from '../../core/learn/stageOrder';
import { tempoStatus } from '../../core/autotrain/director';
import { performanceStatus } from '../../core/learn/performance';
import { spotCounts, spotStageOf, type SpotStage } from '../../core/learn/spots';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import { loadRoad } from '../road/roadData';
import { openOverlay, startScene } from '../scenes';
import type { StringKey } from '../../core/text/strings';

/** The piece in hand as the room and the map show it (ft_1_62 rule 1): its chart and where it came from. */
export interface HeldPiece {
  readonly chart: Chart;
  readonly from: 'chosen' | 'week';
}

/** The teacher's week piece (the assigned piece due soonest, not past) read from the player's road; undefined with none, or when the road cannot be read. */
async function readWeekPiece(context: Pick<GameContext, 'profiles' | 'pieces' | 'teacher'>, now: Date): Promise<string | undefined> {
  return loadRoad(context).then((road) => weekPiece({ due: pieceDues(dayString(now), road.roads), today: dayString(now) })).catch(() => undefined);
}

/** The week piece when the student holds another by their own choice (ft_1_62 rule 1): the swap is marked with it; null when there is nothing to swap to. */
export async function readOtherWeekPiece(context: Pick<GameContext, 'profiles' | 'pieces' | 'teacher'>, held: HeldPiece, now: Date = new Date()): Promise<Chart | null> {
  if (held.from === 'week') return null;
  const week = await readWeekPiece(context, now);
  return week === undefined || week === held.chart.id ? null : context.pieces.find(week)?.chart ?? null;
}

/**
 * The active player's piece in hand (ft_1_62 rule 1): the one last chosen, else the teacher's week piece read from the
 * player's road (the assigned piece due soonest, not past), else null. A road that cannot be read gives no week piece.
 */
export async function readPieceInHand(context: Pick<GameContext, 'profiles' | 'pieces' | 'teacher'>, now: Date = new Date()): Promise<HeldPiece | null> {
  const { profiles, pieces } = context;
  const chosen = profiles.chosenInHand;
  const has = (id: string) => pieces.find(id) !== undefined;
  // the road is read only when the student has not chosen a piece that is still there
  const week = chosen !== undefined && has(chosen) ? undefined : await readWeekPiece(context, now);
  const held = pieceInHand({ chosen, week, has });
  const chart = held ? pieces.find(held.piece)?.chart : undefined;
  return held && chart ? { chart, from: held.from } : null;
}

/** Each layer's name under its gate and in its tooltip. */
export const LAYER_NAME: Readonly<Record<LayerId, StringKey>> = {
  notes: 'pieceMap.layer.notes', pulse: 'pieceMap.layer.pulse', tempo: 'pieceMap.layer.tempo', performance: 'pieceMap.layer.performance',
  firstSight: 'pieceMap.layer.firstSight', touch: 'pieceMap.layer.touch', ear: 'pieceMap.layer.ear', mend: 'pieceMap.layer.mend', home: 'pieceMap.layer.home',
};

const NOT_BEGUN: LayerStatus = { medal: null, started: false, numbers: [] };

/** The gates of `chart` for the active player (ft_1_62 rules 2 to 4): each built layer's status from the player's records. */
export function gatesOf(context: Pick<GameContext, 'profiles'>, chart: Chart): Gate[] {
  const { profiles } = context;
  const kept = profiles.learnProgressOf(chart.id);
  // the mistakes counted under each stage, the number on its gate's pin (ft_1_67 rule 10)
  const mistakes = spotCounts(kept.spots);
  const status = (layer: LayerId): LayerStatus => {
    if (layer === 'notes') return { ...notesStatus(chart, kept, profiles.learnSettings, profiles.practiceFor(chart.id)), mistakes: mistakes.notes };
    if (layer === 'pulse') return { ...pulseStatus(chart, kept.pulse ?? START_PULSE), mistakes: mistakes.pulse, due: pulseDue(chart, kept, profiles.learnSettings, dayString(new Date())) };
    if (layer === 'tempo') return { ...tempoStatus(chart, kept.tempo), mistakes: mistakes.tempo };
    if (layer === 'performance') return performanceStatus(kept.performance);
    return NOT_BEGUN;
  };
  return pieceGates(status);
}

/** First sight's rules (content/trainer/sight.json): the quest's reference falls back on its step-up share. */
const SIGHT_RULES = parseSightRules(sightJson);
const NOT_PLAYED: QuestStatus = { won: false, numbers: [] };

/** The side quests of `chart` for the active player (ft_1_68 rule 1): each that fits the piece, with its count and whether won. */
export function questsOf(context: Pick<GameContext, 'profiles'>, chart: Chart): SideQuest[] {
  const { profiles } = context;
  const kept = profiles.learnProgressOf(chart.id);
  const status = (layer: LayerId): QuestStatus =>
    layer === 'firstSight' ? firstSightStatus(profiles.sightLog, chart.id, SIGHT_RULES, kept) : layer === 'touch' ? touchQuestStatus(kept) : layer === 'ear' ? slipQuestStatus(chart, kept) : layer === 'mend' ? mendQuestStatus(chart, kept) : NOT_PLAYED;
  return pieceQuests(status, (layer) => sideQuestFits(layer, chart, kept));
}

/**
 * Open `layer` of the piece `chartId` (ft_1_62 rules 3 and 7): Notes is Kiur's learning bar by bar, Pulse its runs on the Pulse
 * clock (ft_1_64), Tempo the Autotrainer's runs up to the written tempo (ft_1_35), Performance the whole piece on the strict
 * clock (ft_1_67), the First sight quest First sight with its focus on the piece (ft_1_68 rule 2), the Touch quest its runs of the
 * piece (rule 3), the Ear and Mend quests their rounds (rules 4 and 6); Back and the layer won return to `from`.
 */
export function openLayer(scene: Phaser.Scene, layer: LayerId, chartId: string, from: 'pieceMap' | 'profile'): void {
  // only built layers give gates or side quests (`LEARN_LAYERS`); each new layer adds its screen here
  if (layer === 'notes') startScene(scene, 'practice', { chartId, learn: true, learnFrom: from });
  else if (layer === 'pulse' || layer === 'tempo' || layer === 'performance' || layer === 'touch') startScene(scene, 'practice', { chartId, learn: true, layer, learnFrom: from });
  else if (layer === 'firstSight') startScene(scene, 'firstSight', { piece: chartId, from });
  else if (layer === 'ear') startScene(scene, 'spotTheSlip', { piece: chartId, from });
  else if (layer === 'mend') startScene(scene, 'mend', { piece: chartId, from });
}

/** Grind the mistakes of the piece `chartId` (ft_1_67 rule 11), first those of `stage`'s gate; Back, and the last one cleared, return to `from`. */
export function openGrindScreen(scene: Phaser.Scene, stage: SpotStage, chartId: string, from: 'pieceMap' | 'profile'): void {
  startScene(scene, 'practice', { chartId, learn: true, layer: 'grind', grindFrom: stage, learnFrom: from });
}

/**
 * A press on `gate` (ft_1_67 rule 10), its middle at `at` on the screen (art pixels): with mistakes counted under its stage the
 * choice to play it again or grind them (`GateChoiceScene`); with none its layer opens at once. Nothing starts by itself.
 */
export function pressGate(scene: Phaser.Scene, gate: Gate, chartId: string, from: 'pieceMap' | 'profile', at: { x: number; y: number }): void {
  const stage = spotStageOf(gate.layer);
  if (stage === null || gate.mistakes <= 0) {
    openLayer(scene, gate.layer, chartId, from);
    return;
  }
  void openOverlay(scene, 'gateChoice', { stage, count: gate.mistakes, at }).then((choice) => {
    if (choice === 'play') openLayer(scene, gate.layer, chartId, from);
    else if (choice === 'grind') openGrindScreen(scene, stage, chartId, from);
  });
}
