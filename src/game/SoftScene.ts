import type { Chart } from '../core/chart';
import { PERSUADE_RULES } from '../core/band/persuade';
import { softness, softRound, type Softness, type SoftRound, type Struck } from '../core/band/softRound';
import { partPieceId } from '../core/band/tune';
import type { NoteEvent, NoteJudged } from '../core/judge';
import type { StepRow } from '../core/learn/rowQuest';
import type { VoiceInstrument } from '../core/sound/sceneVoices';
import { MUSICIANS } from './adventure/scenesData';
import { contextOf } from './context';
import { PlaySession } from './practice/PlaySession';
import { STAFF_TOP } from './quests/FourBarsScene';
import { TuneRoundsScene, type AskData, type TrainerKind } from './quests/TuneRoundsScene';
import { loudBar, loudLimit, loudShare } from './ui/sharp/loudShapes';
import type { SharpIcon } from './ui/sharp/shapes';

const STEPS = [{ id: 'first' }, { id: 'second' }, { id: 'third' }] as const;
type SoftStepId = (typeof STEPS)[number]['id'];

/** A loudness bar over its line of the staff, in staff spaces: its width, the height of the loudest press, and how far over the line's highest ink it stands. */
const BAR = { width: 0.9, height: 2.6, over: 0.7 } as const;
/** The torn edge of the sheet, in cells. */
const EDGE = 3;

/**
 * The lamp technician's lullaby (ft_1_83 rule 1), opened only when they ask: the student plays a line as they always do and then
 * softly, at their own pace; over each note a bar tells how loud it was, and a line across how loud a soft one may be. The rules
 * are `core/band/softRound.ts`.
 */
export class SoftScene extends TuneRoundsScene<SoftStepId, (typeof STEPS)[number], SoftRound> {
  protected readonly kind: TrainerKind<(typeof STEPS)[number]> = { pay: 'soft', steps: STEPS, row: () => 1, asked: 'soft.listen', whole: 'soft.whole' };
  private struck = new Map<number, Struck>();
  private softness!: Softness;
  /** How loud the key now judged was struck; null for keys that have no touch. */
  private loudness: number | null = null;
  private who: VoiceInstrument | null = null;

  constructor() {
    super('soft');
  }

  override init(data?: Partial<AskData>): void {
    super.init(data);
    this.who = MUSICIANS.get(data?.ask?.character ?? '')?.instrument ?? null;
  }

  protected override get voice(): VoiceInstrument | null {
    return this.who;
  }

  /** Where the student stands is the asking's own count. */
  protected get progress(): StepRow<SoftStepId> {
    const counted = Math.min(this.askedBand?.rounds ?? 0, PERSUADE_RULES.rounds);
    return { cleared: STEPS.slice(0, counted).map((s) => s.id), row: 0, rounds: counted };
  }

  protected keep(): Promise<boolean> {
    return Promise.resolve(true);
  }

  protected makeRound(): SoftRound | null {
    const asked = this.askedBand, tune = asked && contextOf(this).pieces.find(partPieceId(asked.tune, 'tune'))?.chart;
    return asked && tune ? softRound(tune, asked.rounds) : null;
  }

  protected showRound(): void {
    this.struck = new Map();
    this.softness = softness(this.round, this.struck);
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      chart: this.round.tune,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  protected override beforeJudged(event: NoteEvent): void {
    if (event.kind === 'on') this.loudness = event.loudness ?? null;
  }

  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') {
      this.struck.set(event.noteIndex, { loudness: this.loudness, first: !this.missed.has(event.noteIndex) });
      this.softness = softness(this.round, this.struck);
    }
    super.answered(event);
  }

  protected counts(): boolean {
    return this.softness.counts;
  }

  /** No tick stands at the end of a round that does not count. */
  protected override get allCame(): boolean {
    return this.counts();
  }

  protected override get tally(): { of: number; right: number } {
    return this.answers();
  }

  protected chartOf(): Chart {
    return this.round.tune;
  }

  protected placeOf(_sounds: 'asked' | 'whole', index: number): number {
    return index;
  }

  /** Every note stands on the staff, and none is an empty place. */
  protected override get emptyPlaces(): boolean {
    return false;
  }

  protected get missing(): number[] {
    return [];
  }

  protected override get askedNow(): number[] {
    return this.phase === 'play' ? [...(this.session?.controller.getState().awaiting ?? [])] : [];
  }

  protected get lastPlace(): number {
    return this.round.tune.notes.length - 1;
  }

  /** The soft notes: how many came right and softly. */
  protected override answers(): { of: number; right: number } {
    const { of, right } = this.softness;
    return { of, right };
  }

  protected isRight(midi: number): boolean {
    return this.askedNow.some((i) => this.round.tune.notes[i]!.midi === midi);
  }

  /** A wrong key shows on the staff as anywhere; there is nothing else it missed. */
  protected missOf(): null {
    return null;
  }

  protected override meantFor(event: NoteJudged): number {
    return event.verdict === 'wrong' ? this.askedNow[0]! : event.noteIndex;
  }

  /** Over each note struck its loudness, and over the soft notes the line they stay under. */
  protected override drawUnder(_layer: Phaser.GameObjects.Container, image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const layout = this.session?.layout, { scale } = this.px, { softFrom } = this.round, { usual, limit, late, loud } = this.softness;
    // keys that have no touch have no bars
    if (!layout || usual === null) return;
    const S = layout.staffSpace, wide = (BAR.width * S) / scale;
    const lines = layout.systems.map((system) => {
      const notes = layout.notes.filter((n) => n.system === system.index);
      const top = Math.min(system.staves[0]!.topLineY, ...notes.flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]));
      return { index: system.index, notes, soft: notes.filter((n) => n.index >= softFrom), foot: STAFF_TOP + (top - BAR.over * S) / scale };
    });
    // the first line's bars stay on the sheet, and every line's are as high
    const high = Math.min((BAR.height * S) / scale, lines[0]!.foot - STAFF_TOP - EDGE);
    for (const { index: system, notes, soft, foot } of lines) {
      for (const { index, column } of notes) {
        const loudness = this.struck.get(index)?.loudness;
        if (loudness !== undefined && loudness !== null) image(column / scale - wide / 2, foot - high, loudBar(wide, high, loudShare(loudness, usual), index < softFrom ? 'own' : loud.has(index) ? 'loud' : late.has(index) ? 'late' : 'soft'), `loud:${index}`);
      }
      if (limit !== null && soft.length > 0) {
        const from = Math.min(...soft.map((n) => n.column)) / scale - wide, to = Math.max(...soft.map((n) => n.column)) / scale + wide;
        image(from, foot - high * loudShare(limit, usual), loudLimit(to - from), `loudLimit:${system}`);
      }
    }
  }
}
