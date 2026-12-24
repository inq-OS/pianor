import type Phaser from 'phaser';
import sightJson from '../../../content/trainer/sight.json';
import type { Chart } from '../../core/chart';
import { notesStatus, pieceGates, pieceQuests, sideQuestFits, type Gate, type LayerId, type LayerStatus, type QuestStatus, type SideQuest } from '../../core/learn/pieceMap';
import { mendQuestStatus } from '../../core/learn/mendQuest';
import { firstSightStatus } from '../../core/learn/sideQuests';
import { slipQuestStatus } from '../../core/learn/slipQuest';
import { touchQuestStatus } from '../../core/learn/touchQuest';
import type { LearnProgress, LearnSettings } from '../../core/learn/progress';
import type { BarPlay } from '../../core/progression/practiceLog';
import type { SightLog } from '../../core/sight/log';
import { parseSightRules } from '../../core/sight/rules';
import { pulseStatus, START_PULSE } from '../../core/learn/pulse';
import { pulseDue } from '../../core/learn/stageOrder';
import { tempoStatus } from '../../core/autotrain/director';
import { performanceStatus } from '../../core/learn/performance';
import { spotCounts, spotStageOf, type SpotStage } from '../../core/learn/spots';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import { openOverlay, startScene } from '../scenes';
import type { StringKey } from '../../core/text/strings';

/** Each layer's name under its gate and in its tooltip. */
export const LAYER_NAME: Readonly<Record<LayerId, StringKey>> = {
  notes: 'pieceMap.layer.notes', pulse: 'pieceMap.layer.pulse', tempo: 'pieceMap.layer.tempo', performance: 'pieceMap.layer.performance',
  firstSight: 'pieceMap.layer.firstSight', touch: 'pieceMap.layer.touch', ear: 'pieceMap.layer.ear', mend: 'pieceMap.layer.mend', home: 'pieceMap.layer.home',
};

const NOT_BEGUN: LayerStatus = { medal: null, started: false, numbers: [] };

/** A player's records of one piece, all that its map shows: the active player's, or another's read from their save (ft_1_62 rule 9). */
export interface PieceRecords {
  readonly kept: LearnProgress;
  readonly settings: LearnSettings;
  readonly practice: readonly BarPlay[];
  readonly sight: SightLog;
}

const recordsHere = ({ profiles }: Pick<GameContext, 'profiles'>, chart: Chart): PieceRecords => ({ kept: profiles.learnProgressOf(chart.id), settings: profiles.learnSettings, practice: profiles.practiceFor(chart.id), sight: profiles.sightLog });

/** The gates of `chart` for the active player (ft_1_62 rules 2 to 4). */
export const gatesOf = (context: Pick<GameContext, 'profiles'>, chart: Chart): Gate[] => gatesFrom(recordsHere(context, chart), chart);

/** The gates of `chart` from a player's records: each built layer's status. */
export function gatesFrom({ kept, settings, practice }: PieceRecords, chart: Chart): Gate[] {
  // the mistakes counted under each stage, the number on its gate's pin (ft_1_67 rule 10)
  const mistakes = spotCounts(kept.spots);
  const status = (layer: LayerId): LayerStatus => {
    if (layer === 'notes') return { ...notesStatus(chart, kept, settings, practice), mistakes: mistakes.notes };
    if (layer === 'pulse') return { ...pulseStatus(chart, kept.pulse ?? START_PULSE), mistakes: mistakes.pulse, due: pulseDue(chart, kept, settings, dayString(new Date())) };
    if (layer === 'tempo') return { ...tempoStatus(chart, kept.tempo), mistakes: mistakes.tempo };
    if (layer === 'performance') return performanceStatus(kept.performance);
    return NOT_BEGUN;
  };
  return pieceGates(status);
}

/** First sight's rules (content/trainer/sight.json): the quest's reference falls back on its step-up share. */
const SIGHT_RULES = parseSightRules(sightJson);
const NOT_PLAYED: QuestStatus = { won: false, numbers: [] };

/** The side quests of `chart` for the active player (ft_1_68 rule 1). */
export const questsOf = (context: Pick<GameContext, 'profiles'>, chart: Chart): SideQuest[] => questsFrom(recordsHere(context, chart), chart);

/** The side quests of `chart` from a player's records: each that fits the piece, with its count and whether won. */
export function questsFrom({ kept, sight }: PieceRecords, chart: Chart): SideQuest[] {
  const status = (layer: LayerId): QuestStatus =>
    layer === 'firstSight' ? firstSightStatus(sight, chart.id, SIGHT_RULES, kept) : layer === 'touch' ? touchQuestStatus(kept) : layer === 'ear' ? slipQuestStatus(chart, kept) : layer === 'mend' ? mendQuestStatus(chart, kept) : NOT_PLAYED;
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
