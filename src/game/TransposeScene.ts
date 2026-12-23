import type { Chart } from '../core/chart';
import { reachBands } from '../core/layout/reachBand';
import { gapCharts } from '../core/learn/gaps';
import type { StepRow } from '../core/learn/rowQuest';
import { movedBy, moveMiss, nextTransposeRound, outOfReach, transposeCounts, transposePage, TRANSPOSE_OPEN, TRANSPOSE_RULES, type ChosenRound, type RoundFor, type TransposeStep, type TransposeStepId, type TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { PlaySession } from './practice/PlaySession';
import { STAFF_TOP } from './quests/FourBarsScene';
import { TuneRoundsScene, type TrainerKind } from './quests/TuneRoundsScene';
import { C, PALETTE } from './ui/pixel/palette';
import type { SharpIcon } from './ui/sharp/shapes';
import { movedMark, type MissMark } from './ui/sharp/transposeShapes';

/** How far the tune was moved, over the clef of its line, and the mark's gap over the clef, in art pixels. */
const MOVED = 13;
const MOVED_GAP = 2;
/** How far the clef reaches over its staff, in staff spaces: the mark stands over it, clear of the notes. */
const CLEF_TOP = 1.7;
const PURPLE = PALETTE[C.purple]!;
const BAND = { fill: 0.22, edge: 0.8 } as const;
/** A written note out of reach. */
const OUT_OF_REACH = 0x9a9aa6;
/** The widest step of a scale, in semitones: a key farther off gets the long arrow. */
const A_STEP = 2;

/**
 * Transposing (ft_1_72): four bars of a tune the student knows stand over the same bars moved to another key, with notes missing
 * there. A violet band over both lines shows the keys the tune may use now. The student plays the missing notes; at the end the
 * moved line sounds whole. The rules are in `core/transpose/`.
 */
export class TransposeScene extends TuneRoundsScene<TransposeStepId, TransposeStep, ChosenRound> {
  protected readonly kind: TrainerKind<TransposeStep> = { pay: 'transpose', steps: TRANSPOSE_OPEN, row: () => TRANSPOSE_RULES.row, asked: 'transpose.listen', whole: 'transpose.moved' };
  private page!: ReturnType<typeof transposePage>;
  /** Where each note of the page stands in the staff's own order, the missing ones first (`gapCharts`). */
  private place: readonly number[] = [];

  constructor() {
    super('transpose');
  }

  protected get progress(): StepRow<TransposeStepId> {
    return contextOf(this).profiles.transposeProgress;
  }

  protected keep(progress: StepRow<TransposeStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveTranspose(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: TransposeStep, seed: string): ChosenRound | null {
    return nextTransposeRound(tunes, who, step, seed);
  }

  protected showRound(): void {
    this.page = transposePage(this.round);
    const { judged, shown, place } = gapCharts(this.page.chart, this.page.asked);
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  protected counts(): boolean {
    const { asked } = this.round;
    return transposeCounts(asked, new Set([...this.missed].map((i) => asked[i]!)));
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.written : this.round.moved;
  }

  protected placeOf(sounds: 'asked' | 'whole', index: number): number {
    return this.place[(sounds === 'asked' ? 0 : this.page.movedFrom) + index]!;
  }

  protected get missing(): number[] {
    return this.round.asked.map((_, i) => i).slice(this.put);
  }

  protected get lastPlace(): number {
    return this.round.asked.length - 1;
  }

  protected isRight(midi: number): boolean {
    const { moved, asked } = this.round;
    return moved.notes[asked[this.put]!]!.midi === midi;
  }

  protected missOf(played: number): MissMark | null {
    const { written, moved, home, asked } = this.round, index = asked[this.put]!;
    const miss = moveMiss(written, moved, index, played), note = moved.notes[index]!;
    if (miss === null) return null;
    if (miss === 'sign') return { miss, alter: note.spelling.alter };
    return { miss, up: miss === 'old-place' ? home.semitones > 0 : note.midi > played, far: Math.abs(note.midi - played) > A_STEP };
  }

  /** The band of the keys within reach on both lines, the written notes outside it grey, and how far the tune was moved. */
  protected override drawUnder(layer: Phaser.GameObjects.Container, image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout, staffView } = this.session!, { scale } = this.px, { round } = this;
    if (!layout) return;
    staffView?.setInks(new Map(outOfReach(round.written.notes, round.reach).map((i) => [this.place[i]!, OUT_OF_REACH])));
    const bands = this.add.graphics();
    layer.add(bands);
    for (const band of reachBands(layout, this.page.chart, round.reach)) {
      const x = band.x / scale, y = STAFF_TOP + band.y / scale, w = band.w / scale, h = band.h / scale;
      bands.fillStyle(PURPLE, BAND.fill).fillRect(x, y, w, h);
      bands.lineStyle(0.5, PURPLE, BAND.edge).lineBetween(x, y, x + w, y).lineBetween(x, y + h, x + w, y + h);
    }
    const line = layout.systems[1];
    if (line) image(Math.min(...layout.staffLines.map((l) => l.x1)) / scale, STAFF_TOP + (line.topLineY - CLEF_TOP * layout.staffSpace) / scale - MOVED - MOVED_GAP, movedMark(movedBy(round), MOVED), 'movedBy');
  }
}
