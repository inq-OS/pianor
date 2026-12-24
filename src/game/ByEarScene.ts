import type { Chart } from '../core/chart';
import { BY_EAR_RULES, BY_EAR_STEPS, nextByEarRound, wayFrom, wayTo, type ByEarRound, type ByEarStep, type ByEarStepId } from '../core/byear';
import type { NoteJudged } from '../core/judge';
import { gapSlots } from '../core/layout/gapSlots';
import { gapCharts } from '../core/learn/gaps';
import type { StepRow } from '../core/learn/rowQuest';
import { transposeCounts, type RoundFor, type TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { PlaySession } from './practice/PlaySession';
import { MARK, STAFF_TOP } from './quests/FourBarsScene';
import { TuneRoundsScene, type TrainerKind } from './quests/TuneRoundsScene';
import { gapSlot } from './ui/sharp/gapShapes';
import type { SharpIcon } from './ui/sharp/shapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { wayMark, type MissMark } from './ui/sharp/transposeShapes';

/** With no key for so long after a wrong one the tune sounds again (ms). `AX-3 provisional.` */
const AGAIN_MS = 3500;

/**
 * Notes by ear (ft_1_92): four bars of a tune the student knows sound whole while notes are missing on the staff, each place an
 * empty box that lights up as its note sounds; the student finds the notes and plays them, and a right key writes its note back.
 * The rules are in `core/byear/`.
 */
export class ByEarScene extends TuneRoundsScene<ByEarStepId, ByEarStep, ByEarRound> {
  protected readonly kind: TrainerKind<ByEarStep> = { pay: 'byear', steps: BY_EAR_STEPS, row: () => BY_EAR_RULES.row, asked: 'byEar.listen', whole: 'byEar.whole' };
  /** Where each note of the tune stands on the staff, the missing ones first in the order they are asked (`gapCharts`). */
  private place: readonly number[] = [];
  /** The wrong keys for the note asked now. */
  private tried = 0;
  /** The light in each empty place, and the missing notes sounding now. */
  private slotLights = new Map<number, SharpImage>();
  private gapsLit: ReadonlySet<number> = new Set();

  constructor() {
    super('byEar');
  }

  protected get progress(): StepRow<ByEarStepId> {
    return contextOf(this).profiles.byEarProgress;
  }

  protected keep(progress: StepRow<ByEarStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveByEar(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: ByEarStep, seed: string): ByEarRound | null {
    return nextByEarRound(tunes, who, step, seed);
  }

  protected showRound(): void {
    const { judged, shown, place } = gapCharts(this.round.written, this.round.missing);
    this.place = place;
    this.tried = 0;
    this.gapsLit = new Set();
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  protected override answered(event: NoteJudged): void {
    this.tried = event.verdict === 'correct' ? 0 : this.tried + 1;
    super.answered(event);
  }

  protected counts(): boolean {
    return transposeCounts(this.round.missing.map((_, i) => i), this.missed, BY_EAR_RULES);
  }

  /** What a wrong key was wrong against is heard again soon, with the hands still on the keys. */
  protected override get againAfterMissMs(): number {
    return AGAIN_MS;
  }

  /** The tune sounds whole, before and after. */
  protected chartOf(): Chart {
    return this.round.written;
  }

  protected placeOf(_sounds: 'asked' | 'whole', index: number): number {
    return this.place[index]!;
  }

  protected get missing(): number[] {
    return this.round.missing.map((_, i) => i).slice(this.put);
  }

  protected get lastPlace(): number {
    return this.round.missing.length - 1;
  }

  protected isRight(midi: number): boolean {
    return this.round.written.notes[this.round.missing[this.put]!]!.midi === midi;
  }

  /** The ear has the first tries to itself; then an arrow shows the way from the last key. */
  protected missOf(played: number, note: number): MissMark | null {
    const way = this.tried < BY_EAR_RULES.help ? null : wayFrom(this.round, this.round.missing[note]!, played);
    return way && { miss: 'direction', ...way };
  }

  /** In the first step an arrow over the empty place tells which way the tune goes there. */
  protected override told(note: number): SharpIcon | null {
    return this.step.told ? wayMark(wayTo(this.round, this.round.missing[note]!), MARK) : null;
  }

  /** The light of each empty place, under its frame. */
  protected override drawUnder(layer: Phaser.GameObjects.Container): void {
    const { scale } = this.px;
    this.slotLights = new Map(gapSlots(this.session!.layout!, this.missing).map((slot) => {
      const light = new SharpImage(this, slot.x / scale, STAFF_TOP + slot.y / scale, gapSlot(slot.w / scale, slot.h / scale, { next: false, lit: true }), new Map(), this.root.scaleX);
      layer.add(light.setAlpha(0.5).setName(`light:${slot.note}`));
      return [slot.note, light];
    }));
    this.light();
  }

  protected override sounded(_sounds: 'asked' | 'whole', lit: readonly number[]): void {
    this.gapsLit = new Set(lit.map((i) => this.place[i]!));
    this.light();
  }

  private light(): void {
    for (const [note, light] of this.slotLights) light.setVisible(this.listening && this.gapsLit.has(note));
  }
}
