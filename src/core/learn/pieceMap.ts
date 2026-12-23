import type { Chart } from '../chart';
import type { BarPlay } from '../progression/practiceLog';
import { mendQuestFits } from './mendQuest';
import { learnPlan, learnUnits } from './plan';
import { goldenBars, learnedSince, learnHands, learnRewards, learnStepBars, type LearnProgress, type LearnSettings, type Medal } from './progress';
import { pieceClef } from './route';
import { slipQuestFits } from './slipQuest';
import { baselineBpm } from './tempo';
import { touchQuestFits } from './touchQuest';

/**
 * The piece map (ft_1_62): the Learn layers of one piece as gates, and which piece is in hand. Pure: the room's strip and
 * the map screen only draw what this gives.
 */

/**
 * A Learn layer: one skill of the piece trained on its own, with its prize (ft_1_32's TODO on layers, ft_1_62 rule 2). A stage
 * puts a new measured demand on every piece and is a gate on the map's path; a side quest (ft_1_68 rule 1) trains one skill
 * around the piece, drawn off the path beside its stage, only on a piece it fits, never a gate and never needed to win.
 */
export interface LearnLayer {
  readonly id: LayerId;
  readonly kind: 'stage' | 'sideQuest';
  /** A side quest's stage, which it is drawn beside. */
  readonly beside?: LayerId;
  /**
   * What winning the layer gives the piece: the clef for Notes, the piece's own time signature for Pulse (d369), its metronome
   * mark for Tempo (ft_1_35 rule 13), its final double barline for Performance (ft_1_67 rule 8), an eye sign for the First
   * sight quest (ft_1_68 rule 2), the touch mark for the Touch quest (rule 3), a fox for the Ear
   * quest (rule 4), a note put back for the Mend quest (rule 6); the later one is to come.
   */
  readonly prize: 'clef' | 'timeSignature' | 'metronomeMark' | 'finalBarline' | 'eye' | 'touch' | 'ear' | 'mend' | null;
  /** Whether the game has the layer yet: only a built layer gives a gate, so the map never shows a dead gate. */
  readonly built: boolean;
}

export type LayerId = 'notes' | 'pulse' | 'tempo' | 'performance' | 'firstSight' | 'touch' | 'ear' | 'mend' | 'home';

/**
 * The stages in the order a piece is mastered (ft_1_62 rule 2, d373), then the side quests beside them (ft_1_68). Built now:
 * Notes, Pulse (ft_1_64), Tempo (ft_1_35) and Performance (ft_1_67), and the First sight, Touch, Ear and Mend quests.
 */
export const LEARN_LAYERS: readonly LearnLayer[] = [
  { id: 'notes', kind: 'stage', prize: 'clef', built: true },
  { id: 'pulse', kind: 'stage', prize: 'timeSignature', built: true },
  { id: 'tempo', kind: 'stage', prize: 'metronomeMark', built: true },
  { id: 'performance', kind: 'stage', prize: 'finalBarline', built: true },
  { id: 'firstSight', kind: 'sideQuest', beside: 'notes', prize: 'eye', built: true },
  { id: 'touch', kind: 'sideQuest', beside: 'pulse', prize: 'touch', built: true },
  { id: 'ear', kind: 'sideQuest', beside: 'tempo', prize: 'ear', built: true },
  { id: 'mend', kind: 'sideQuest', beside: 'performance', prize: 'mend', built: true },
  { id: 'home', kind: 'sideQuest', beside: 'tempo', prize: null, built: false },
];

/** The stages, built or not: the places the map's path has. */
export function stageLayers(layers: readonly LearnLayer[] = LEARN_LAYERS): LearnLayer[] {
  return layers.filter((l) => l.kind === 'stage');
}

/** The stages that give gates, in order. */
export function builtLayers(layers: readonly LearnLayer[] = LEARN_LAYERS): LearnLayer[] {
  return stageLayers(layers).filter((l) => l.built);
}

/** One of a layer's own measured numbers (rule 4): bars secured of the piece's bars, the student's own tempo, or the spread. */
export type GateNumber =
  | { readonly kind: 'bars'; readonly done: number; readonly of: number }
  | { readonly kind: 'tempo'; readonly bpm: number }
  /** Pulse (ft_1_64 rule 14): the spread of the latest counted run, percent of a beat. */
  | { readonly kind: 'spread'; readonly percent: number }
  /** Tempo (ft_1_35 rule 15): the pass tempo, quarter notes a minute at the piece's first tempo mark. */
  | { readonly kind: 'passTempo'; readonly bpm: number }
  /** Performance (ft_1_67 rule 8): the days with a clean run, of the days that win gold. */
  | { readonly kind: 'days'; readonly done: number; readonly of: number }
  /** A side quest's count (ft_1_68): First sight's counted passages of the piece, of those that can win it. */
  | { readonly kind: 'count'; readonly done: number; readonly of: number };

/** Where a piece stands in one layer: its medal once won, whether it was begun, its numbers. */
export interface LayerStatus {
  readonly medal: Medal | null;
  readonly started: boolean;
  readonly numbers: readonly GateNumber[];
  /** The piece's mistakes counted under this stage (ft_1_67 rule 10, `spotCounts`): the gate's pin. Absent: none. */
  readonly mistakes?: number;
  /** A step of the layer comes before the stages ahead of it go on (Pulse, `pulseDue`): its gate is lit first. Absent: no. */
  readonly due?: boolean;
}

export type GateState = 'won' | 'started' | 'ahead';

/** A gate of the map (rule 3): its layer, its number among the built ones, its state, and whether it is the next one. */
export interface Gate {
  readonly layer: LayerId;
  readonly prize: LearnLayer['prize'];
  /** 1 for the first built layer, and on. */
  readonly n: number;
  readonly state: GateState;
  readonly medal: Medal | null;
  /** The suggested gate: one with a step due now (ft_1_64 rule 17), else the first in order not won (`AX-3 provisional`, ft_1_62 rule 3); none once all are won. */
  readonly next: boolean;
  readonly numbers: readonly GateNumber[];
  /** The mistakes counted under the stage (ft_1_67 rule 10): a pin with the count on the gate when above 0. */
  readonly mistakes: number;
}

/** The gates of a piece from each layer's status (rule 3): never a lock, only a state and the next one lit. */
export function pieceGates(status: (layer: LayerId) => LayerStatus, layers: readonly LearnLayer[] = LEARN_LAYERS): Gate[] {
  const built = builtLayers(layers).map((layer) => ({ layer, s: status(layer.id) }));
  const due = built.findIndex(({ s }) => s.due === true && s.medal === null);
  const next = due >= 0 ? due : built.findIndex(({ s }) => s.medal === null);
  return built.map(({ layer, s }, i) => ({
    layer: layer.id, prize: layer.prize, n: i + 1, medal: s.medal, numbers: s.numbers, next: i === next, mistakes: s.mistakes ?? 0,
    state: s.medal !== null ? 'won' : s.started ? 'started' : 'ahead',
  }));
}

/** Where a piece stands in a side quest: won (kept once won), and its count. */
export interface QuestStatus {
  readonly won: boolean;
  readonly numbers: readonly GateNumber[];
}

/** A side quest on the map (ft_1_68 rule 1): its layer, the stage it is drawn beside, its prize, whether won, its count. */
export interface SideQuest extends QuestStatus {
  readonly layer: LayerId;
  readonly beside: LayerId;
  readonly prize: LearnLayer['prize'];
}

/**
 * Whether the side quest `layer` fits `piece` (ft_1_68 rules 1 to 4, and 6): First sight every piece with notes to read; Touch a piece
 * with enough marked notes or a touch chosen for it (`kept`, the piece's learning progress); Ear and Mend a piece
 * that serves two of their steps.
 */
export function sideQuestFits(layer: LayerId, piece: Chart, kept?: Pick<LearnProgress, 'touch'>): boolean {
  if (layer === 'touch') return touchQuestFits(piece, kept?.touch);
  if (layer === 'ear') return slipQuestFits(piece);
  if (layer === 'mend') return mendQuestFits(piece);
  return layer === 'firstSight' && piece.notes.length > 0;
}

/**
 * The side quests of a piece (ft_1_68 rule 1): each built one that `fits` the piece and whose stage has a gate, in order. They
 * stand apart from `pieceGates`, so a side quest is never the lit next gate and never counts toward the piece's medals.
 */
export function pieceQuests(status: (layer: LayerId) => QuestStatus, fits: (layer: LayerId) => boolean, layers: readonly LearnLayer[] = LEARN_LAYERS): SideQuest[] {
  const gates = new Set(builtLayers(layers).map((l) => l.id));
  return layers
    .filter((l) => l.kind === 'sideQuest' && l.built && l.beside !== undefined && gates.has(l.beside) && fits(l.id))
    .map((l) => ({ layer: l.id, beside: l.beside!, prize: l.prize, ...status(l.id) }));
}

/**
 * The Notes layer of a piece (ft_1_32, ft_1_62 rule 4): won with the clef's medal; its numbers the bars secured (units with
 * their quarter in the prize column, or merged into their chunk's note) of the piece's bars, and the piece's own tempo
 * once a measured run counted.
 */
export function notesStatus(piece: Chart, kept: LearnProgress, settings: LearnSettings, practice: readonly BarPlay[]): LayerStatus {
  const plan = learnPlan(piece, learnStepBars(kept, settings), learnHands(kept, settings));
  const rewards = learnRewards(plan, kept, piece, goldenBars(practice, piece.id, learnedSince(plan, kept)));
  const done = rewards.chunks.reduce((sum, c) => sum + (c.merged ? c.units : c.quarters.length), 0);
  const bpm = baselineBpm(kept.bpm ?? []);
  const numbers: GateNumber[] = [{ kind: 'bars', done, of: learnUnits(piece).length }, ...(bpm === null ? [] : [{ kind: 'tempo' as const, bpm }])];
  return { medal: pieceClef(piece, kept, settings, practice), started: kept.lastDay !== null, numbers };
}

/** Where the piece in hand came from, the first that has one: the student's last chosen piece, the teacher's week piece, a plan's next step, the suggestion (core_26). */
export const IN_HAND_FROM = ['chosen', 'week', 'plan', 'suggested'] as const;
export type InHandFrom = (typeof IN_HAND_FROM)[number];

/**
 * The piece in hand (ft_1_62 rule 1), by the order of `IN_HAND_FROM`; a piece the library no longer has is as none. `AX-3
 * provisional:` the student's own choice wins over a newer week piece.
 */
export function pieceInHand(input: Partial<Record<InHandFrom, string | undefined>> & { has: (id: string) => boolean }): { piece: string; from: InHandFrom } | null {
  for (const from of IN_HAND_FROM) {
    const piece = input[from];
    if (piece !== undefined && input.has(piece)) return { piece, from };
  }
  return null;
}

/**
 * How a piece was opened in learning (ft_1_62 rule 1): as a one-off from Kiur's board (`oneOff`), for the piece in hand or to
 * become it (`inHand`: the strip's gate, the map, its swap, the room's empty sheet, the teacher's call), or by a character on
 * Keri (`character`), who keeps the piece it teaches.
 */
export type LearnOpened = 'oneOff' | 'inHand' | 'character';

/** Whether the piece opened in learning becomes the piece in hand: only when opened for it, never a one-off or a character's. */
export function takesInHand(opened: LearnOpened): boolean {
  return opened === 'inHand';
}
