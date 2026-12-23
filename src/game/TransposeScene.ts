import type { Chart } from '../core/chart';
import type { NoteEvent, NoteJudged, WrongNoteJudged } from '../core/judge';
import { reachBands } from '../core/layout/reachBand';
import { gapCharts, heldFrom } from '../core/learn/gaps';
import type { StepRow } from '../core/learn/rowQuest';
import { melodyOf } from '../core/phrases';
import { meantNote, missedIn, movedBy, nextTransposeRound, outOfReach, startedAt, transposeCounts, transposePage, TRANSPOSE_OPEN, TRANSPOSE_RULES, type ChosenRound, type RoundFor, type TransposeStep, type TransposeStepId, type TransposeTune } from '../core/transpose';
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
 * there. A violet band over both lines shows the keys the tune may use now. The student plays the missing notes, from a start
 * that is given or that they find; at the end the moved line sounds whole. The rules are in `core/transpose/`.
 */
export class TransposeScene extends TuneRoundsScene<TransposeStepId, TransposeStep, ChosenRound> {
  protected readonly kind: TrainerKind<TransposeStep> = { pay: 'transpose', steps: TRANSPOSE_OPEN, row: () => TRANSPOSE_RULES.row, asked: 'transpose.listen', whole: 'transpose.moved' };
  private page!: ReturnType<typeof transposePage>;
  /** Where each note of the page stands in the staff's own order, the missing ones first (`gapCharts`). */
  private place: readonly number[] = [];
  /** The round with the longest signature it may come to: it sets the staff's size, so finding the start does not resize it. */
  private widest!: Chart;
  /** The missing notes that are back, by their place among the asked. */
  private returned = new Set<number>();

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
    this.returned = new Set();
    const { round } = this, places = [round, ...round.starts].map((s) => s.moved), signs = (c: Chart) => Math.abs(c.keyMap[0]!.fifths);
    this.widest = transposePage({ ...round, moved: places.reduce((a, b) => (signs(b) > signs(a) ? b : a)), starts: [] }).chart;
    this.showStaff();
  }

  private showStaff(): void {
    this.page = transposePage(this.round);
    const { judged, shown, place } = gapCharts(this.page.chart, this.page.asked);
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      chart: judged, section: { whole: this.widest, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  /** A key that starts the tune where all of it is within reach makes that place the round's. */
  protected override beforeJudged(event: NoteEvent): void {
    const started = event.kind === 'on' && event.velocity > 0 ? startedAt(this.round, event.midi) : null;
    if (!started) return;
    this.round = started;
    this.showStaff();
    this.redraw();
  }

  /** One key may stand for a note of each hand. */
  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') for (const i of this.askedNow) if (this.keyOf(i) === event.midi) this.returned.add(i);
    super.answered(event);
  }

  protected counts(): boolean {
    const { asked } = this.round;
    return transposeCounts(asked, new Set([...this.missed].map((i) => asked[i]!)));
  }

  /** The key of the missing note `i`. */
  private keyOf(i: number): number {
    return this.round.moved.notes[this.round.asked[i]!]!.midi;
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.written : this.round.moved;
  }

  protected placeOf(sounds: 'asked' | 'whole', index: number): number {
    return this.place[(sounds === 'asked' ? 0 : this.page.movedFrom) + index]!;
  }

  protected get missing(): number[] {
    return this.round.asked.map((_, i) => i).filter((i) => !this.returned.has(i));
  }

  protected override get askedNow(): number[] {
    const { missing } = this, { moved, asked } = this.round, at = (i: number) => moved.notes[asked[i]!]!.tick;
    return missing.filter((i) => at(i) === at(missing[0]!));
  }

  /** Of two hands' notes the one nearest the key. */
  protected override meantFor(event: WrongNoteJudged): number {
    const { asked } = this.round;
    return asked.indexOf(meantNote(this.round, this.askedNow.map((i) => asked[i]!), event.midi));
  }

  protected override get unseen(): number[] {
    const { missing } = this;
    return [...missing, ...heldFrom(this.page.chart, missing.map((i) => this.page.asked[i]!)).map((i) => this.place[i]!)];
  }

  protected get lastPlace(): number {
    return this.round.asked.length - 1;
  }

  protected isRight(midi: number): boolean {
    return startedAt(this.round, midi) !== null || (this.round.starts.length === 0 && this.askedNow.some((i) => this.keyOf(i) === midi));
  }

  protected missOf(played: number, note: number): MissMark | null {
    const { moved, home, asked } = this.round, index = asked[note]!, missed = missedIn(this.round, index, played);
    if (missed === null) return null;
    const { miss, right } = missed;
    if (miss === 'sign') return { miss, alter: moved.notes[index]!.spelling.alter };
    return { miss, up: miss === 'old-place' ? home.semitones > 0 : right > played, far: Math.abs(right - played) > A_STEP };
  }

  /** The band of the keys within reach on both lines, the written notes outside it grey, and how far the tune was moved, once its start stands. */
  protected override drawUnder(layer: Phaser.GameObjects.Container, image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout, staffView } = this.session!, { scale } = this.px, { round } = this;
    if (!layout) return;
    const melody = melodyOf(round.written);
    // only the melody is held within reach: the left hand lies under it anywhere
    const out = outOfReach(round.written.notes, round.reach).filter((i) => round.written.notes[i]!.track === melody);
    staffView?.setInks(new Map(out.map((i) => [this.place[i]!, OUT_OF_REACH])));
    const bands = this.add.graphics();
    layer.add(bands);
    for (const band of reachBands(layout, this.page.chart, round.reach)) {
      const x = band.x / scale, y = STAFF_TOP + band.y / scale, w = band.w / scale, h = band.h / scale;
      bands.fillStyle(PURPLE, BAND.fill).fillRect(x, y, w, h);
      bands.lineStyle(0.5, PURPLE, BAND.edge).lineBetween(x, y, x + w, y).lineBetween(x, y + h, x + w, y + h);
    }
    const line = layout.systems[1];
    if (line) image(Math.min(...layout.staffLines.map((l) => l.x1)) / scale, STAFF_TOP + (line.topLineY - CLEF_TOP * layout.staffSpace) / scale - MOVED - MOVED_GAP, movedMark({ ...movedBy(round), found: round.starts.length === 0 }, MOVED), 'movedBy');
  }
}
