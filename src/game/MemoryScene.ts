import type { Chart } from '../core/chart';
import { diatonicIndex, midiToSpelling } from '../core/chart/pitch';
import { heldFrom } from '../core/learn/gaps';
import { pageNeeds } from '../core/band/evening';
import { memoryRound, type MemoryRound } from '../core/band/memoryRound';
import { PERSUADE_RULES } from '../core/band/persuade';
import { partPieceId } from '../core/band/tune';
import type { NoteJudged } from '../core/judge';
import type { StepRow } from '../core/learn/rowQuest';
import type { VoiceInstrument } from '../core/sound/sceneVoices';
import { MUSICIANS } from './adventure/scenesData';
import { contextOf } from './context';
import { PlaySession } from './practice/PlaySession';
import { TuneRoundsScene, type AskData, type TrainerKind } from './quests/TuneRoundsScene';
import type { MissMark } from './ui/sharp/transposeShapes';

const STEPS = [{ id: 'first' }, { id: 'second' }, { id: 'third' }] as const;
type MemoryStepId = (typeof STEPS)[number]['id'];

/** The line read to its end stands so long before its notes go. */
const GONE_AFTER_MS = 900;

/**
 * The oak spirit's old tune (ft_1_83 rule 1), opened only when it asks: the student reads a line from the staff and plays it, at
 * their own pace; then its notes are gone and they play it again from memory, each found note coming back to its place. A wrong
 * key says up or down, near or far. The rules are `core/band/memoryRound.ts`.
 */
export class MemoryScene extends TuneRoundsScene<MemoryStepId, (typeof STEPS)[number], MemoryRound> {
  protected readonly kind: TrainerKind<(typeof STEPS)[number]> = { pay: 'memory', steps: STEPS, row: () => 1, asked: 'memory.listen', whole: 'memory.whole' };
  /** The line is read; else it is played from memory. */
  private reading = true;
  /** The notes that are gone, not found again yet. */
  private gone = new Set<number>();
  private who: VoiceInstrument | null = null;

  constructor() {
    super('memory');
  }

  override init(data?: Partial<AskData>): void {
    super.init(data);
    this.who = MUSICIANS.get(data?.ask?.character ?? '')?.instrument ?? null;
  }

  protected override get voice(): VoiceInstrument | null {
    return this.who;
  }

  /** Where the student stands is the asking's own count. */
  protected get progress(): StepRow<MemoryStepId> {
    const counted = Math.min(this.askedBand?.rounds ?? 0, PERSUADE_RULES.rounds);
    return { cleared: STEPS.slice(0, counted).map((s) => s.id), row: 0, rounds: counted };
  }

  protected keep(): Promise<boolean> {
    return Promise.resolve(true);
  }

  protected makeRound(): MemoryRound | null {
    const asked = this.askedBand, tune = asked && contextOf(this).pieces.find(partPieceId(asked.tune, 'tune'))?.chart;
    return asked && tune ? memoryRound(tune, asked.rounds) : null;
  }

  protected showRound(): void {
    this.reading = true;
    this.gone = new Set();
    this.open(() => {
      const { round } = this;
      this.time.delayedCall(GONE_AFTER_MS, () => { if (this.round === round && this.phase === 'play') this.fromMemory(); });
    });
  }

  /** The line was read: its notes go, and nothing sounds that would tell them. */
  private fromMemory(): void {
    this.reading = false;
    this.gone = new Set(this.round.missing);
    this.put = 0;
    this.missed = new Set();
    this.slipped = new Set();
    this.hush(-1);
    this.open(() => this.finish());
    this.redraw();
  }

  /** The staff and its judge, for the line as it is read or as it is played from memory. */
  private open(played: () => void): void {
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true, gaps: !this.reading,
      chart: this.round.written,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: played },
    });
  }

  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') this.gone.delete(event.noteIndex);
    super.answered(event);
  }

  /** As many of the gone notes found at the first key as a page read at sight needs right. */
  protected counts(): boolean {
    const { of, right } = this.tally;
    return right >= pageNeeds(of);
  }

  /** No tick stands at the end of a round that does not count. */
  protected override get allCame(): boolean {
    return this.counts();
  }

  protected override get tally(): { of: number; right: number } {
    const { missing } = this.round;
    return { of: missing.length, right: missing.filter((i) => !this.missed.has(i)).length };
  }

  protected override answers(): { of: number; right: number } {
    const { missing } = this.round;
    return { of: missing.length, right: this.reading ? 0 : missing.filter((i) => !this.gone.has(i) && !this.missed.has(i)).length };
  }

  /** A line of the staff is a line of the tune, its pick-up with it. */
  protected override get lineBars(): number {
    const [line] = this.round.written.phrases;
    return line ? line.endBar - line.startBar + 1 : super.lineBars;
  }

  protected chartOf(): Chart {
    return this.round.written;
  }

  protected placeOf(_sounds: 'asked' | 'whole', index: number): number {
    return index;
  }

  protected override get silent(): boolean {
    return !this.reading;
  }

  protected override get emptyPlaces(): boolean {
    return !this.reading;
  }

  protected get missing(): number[] {
    return this.round.missing.filter((i) => this.gone.has(i));
  }

  protected override get unseen(): number[] {
    return [...this.missing, ...heldFrom(this.round.written, this.missing)];
  }

  protected override get askedNow(): number[] {
    return this.phase === 'play' ? [...(this.session?.controller.getState().awaiting ?? [])] : [];
  }

  protected get lastPlace(): number {
    return this.round.written.notes.length - 1;
  }

  protected isRight(midi: number): boolean {
    return this.askedNow.some((i) => this.round.written.notes[i]!.midi === midi);
  }

  protected override meantFor(): number {
    return this.askedNow[0]!;
  }

  /** A note that stands is read; one that is gone is found by which way it lies, and whether far. */
  protected missOf(midi: number, note: number): MissMark | null {
    const due = this.round.written.notes[note];
    if (!due || !this.gone.has(note) || due.midi === midi) return null;
    return { miss: 'direction', up: due.midi > midi, far: Math.abs(diatonicIndex(due.spelling) - diatonicIndex(midiToSpelling(midi))) > 1 };
  }
}
