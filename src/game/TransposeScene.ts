import type { Chart } from '../core/chart';
import type { NoteEvent, WrongNoteJudged } from '../core/judge';
import { reachBands } from '../core/layout/reachBand';
import type { StepRow } from '../core/learn/rowQuest';
import { melodyOf } from '../core/phrases';
import { firstAsked, meantNote, missedIn, movedBy, nextTransposeRound, outOfReach, startedAt, transposeCounts, transposePage, TRANSPOSE_STEPS, TRANSPOSE_RULES, type ChosenRound, type RoundFor, type TransposeStep, type TransposeStepId, type TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { STAFF_TOP } from './quests/FourBarsScene';
import type { TrainerKind } from './quests/TuneRoundsScene';
import { TwoLineRoundsScene, type LinesPage } from './quests/TwoLineRoundsScene';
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
export class TransposeScene extends TwoLineRoundsScene<TransposeStepId, TransposeStep, ChosenRound> {
  protected readonly kind: TrainerKind<TransposeStep> = { pay: 'transpose', steps: TRANSPOSE_STEPS, row: () => TRANSPOSE_RULES.row, asked: 'transpose.listen', whole: 'transpose.moved' };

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
    this.clearRound();
    const { round } = this, places = [round, ...round.starts].map((s) => s.moved), signs = (c: Chart) => Math.abs(c.keyMap[0]!.fifths);
    // the longest signature it may come to sets the staff's size, so finding the start does not resize it
    const widest = transposePage({ ...round, moved: places.reduce((a, b) => (signs(b) > signs(a) ? b : a)), starts: [] }).chart;
    this.showStaff(widest);
  }

  protected override get what(): string {
    return `${super.what}:${this.round.home.semitones}`;
  }

  protected makePage(): LinesPage {
    return transposePage(this.round);
  }

  protected get written(): Chart {
    return this.round.written;
  }

  protected get played(): Chart {
    return this.round.moved;
  }

  /** A key that starts the tune where all of it is within reach makes that place the round's. */
  protected override beforeJudged(event: NoteEvent): void {
    const started = event.kind === 'on' && event.velocity > 0 ? startedAt(this.round, event.midi) : null;
    if (started) {
      this.round = started;
      if (this.step.pace === 'own') {
        this.showStaff();
        this.redraw();
      }
    }
    super.beforeJudged(event);
  }

  protected override rightStarts(): number[] {
    return this.round.starts.flatMap(({ moved }) => firstAsked(this.round).map((i) => moved.notes[i]!.midi));
  }

  protected counts(): boolean {
    return transposeCounts(this.round.asked, this.missedNotes);
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.written : this.round.moved;
  }

  protected placeOf(sounds: 'asked' | 'whole', index: number): number {
    return this.place[(sounds === 'asked' ? 0 : this.page.movedFrom) + index]!;
  }

  /** Of two hands' notes the one whose right keys lie nearest: while the start is open there are several. */
  protected override meantFor(event: WrongNoteJudged): number {
    if (this.inTime) return super.meantFor(event);
    const { asked } = this.round;
    return asked.indexOf(meantNote(this.round, this.askedNow.map((i) => asked[i]!), event.midi));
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
    // off the page those are the very notes to read: they stay in ink, and the band alone tells which are out
    const out = this.offPage ? [] : outOfReach(round.written.notes, round.reach).filter((i) => round.written.notes[i]!.track === melody);
    staffView?.setInks(new Map([...out.map((i) => [this.place[i]!, OUT_OF_REACH] as const), ...this.lostInks]));
    const bands = this.add.graphics();
    layer.add(bands);
    for (const band of reachBands(layout, this.page.chart, round.reach)) {
      const x = band.x / scale, y = STAFF_TOP + band.y / scale, w = band.w / scale, h = band.h / scale;
      bands.fillStyle(PURPLE, BAND.fill).fillRect(x, y, w, h);
      bands.lineStyle(0.5, PURPLE, BAND.edge).lineBetween(x, y, x + w, y).lineBetween(x, y + h, x + w, y + h);
    }
    const line = layout.systems.at(-1);
    if (line) image(Math.min(...layout.staffLines.map((l) => l.x1)) / scale, STAFF_TOP + (line.topLineY - CLEF_TOP * layout.staffSpace) / scale - MOVED - MOVED_GAP, movedMark({ ...movedBy(round), found: round.starts.length === 0 }, MOVED), 'movedBy');
  }
}
