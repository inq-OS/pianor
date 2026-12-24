import type { Chart } from '../core/chart';
import { diatonicIndex, midiToSpelling } from '../core/chart/pitch';
import { callRound, type CallRound } from '../core/band/birdCall';
import { pageNeeds } from '../core/band/evening';
import { PERSUADE_RULES } from '../core/band/persuade';
import type { NoteJudged } from '../core/judge';
import { gapCharts } from '../core/learn/gaps';
import type { StepRow } from '../core/learn/rowQuest';
import type { VoiceInstrument } from '../core/sound/sceneVoices';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { BIRD_CALLS, MUSICIANS } from './adventure/scenesData';
import { contextOf } from './context';
import { PlaySession } from './practice/PlaySession';
import { TuneRoundsScene, type AskData, type TrainerKind } from './quests/TuneRoundsScene';
import type { MissMark } from './ui/sharp/transposeShapes';

const STEPS = [{ id: 'first' }, { id: 'second' }, { id: 'third' }] as const;
type CallStepId = (typeof STEPS)[number]['id'];

/**
 * The birdwatcher's calls (ft_1_83 rule 1), opened only when they ask: a call sounds on their flute, its first note stands on the
 * staff, and the student finds the others on the keys by ear; each found note is written where it belongs. A wrong key says up or
 * down, near or far. The calls and their order are `core/band/birdCall.ts`.
 */
export class BirdCallScene extends TuneRoundsScene<CallStepId, (typeof STEPS)[number], CallRound> {
  protected readonly kind: TrainerKind<(typeof STEPS)[number]> = { pay: 'call', steps: STEPS, row: () => 1, asked: 'birdCall.listen', whole: 'birdCall.whole' };
  private place: readonly number[] = [];
  /** The missing notes found so far. */
  private found = 0;
  /** The call asked last, so another comes next; the rest of where the student stands is the asking's own count. */
  private last: string | undefined;
  private who: VoiceInstrument | null = null;

  constructor() {
    super('birdCall');
  }

  override init(data?: Partial<AskData>): void {
    super.init(data);
    this.who = MUSICIANS.get(data?.ask?.character ?? '')?.instrument ?? null;
  }

  protected override get voice(): VoiceInstrument | null {
    return this.who;
  }

  protected get progress(): StepRow<CallStepId> {
    const counted = Math.min(this.askedBand?.rounds ?? 0, PERSUADE_RULES.rounds);
    return { cleared: STEPS.slice(0, counted).map((s) => s.id), row: 0, rounds: counted, ...(this.last === undefined ? {} : { last: this.last }) };
  }

  protected keep({ last }: StepRow<CallStepId>): Promise<boolean> {
    this.last = last;
    return Promise.resolve(true);
  }

  protected makeRound(_tunes: readonly TransposeTune[], { last }: RoundFor, _step: unknown, seed: string): CallRound | null {
    return callRound(BIRD_CALLS, this.askedBand?.rounds ?? 0, seed, last?.split(':')[0]);
  }

  protected showRound(): void {
    const { written, missing } = this.round, { judged, shown, place } = gapCharts(written, missing);
    this.place = place;
    this.found = 0;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') this.found += 1;
    super.answered(event);
  }

  /** As many notes found at the first key as a page read at sight needs right. */
  protected counts(): boolean {
    const { of, right } = this.tally;
    return right >= pageNeeds(of);
  }

  /** No tick stands at the end of a call that does not count. */
  protected override get allCame(): boolean {
    return this.counts();
  }

  protected override get tally(): { of: number; right: number } {
    const { length } = this.round.missing;
    return { of: length, right: length - this.missed.size };
  }

  protected chartOf(): Chart {
    return this.round.written;
  }

  protected placeOf(_sounds: 'asked' | 'whole', index: number): number {
    return this.place[index]!;
  }

  protected get missing(): number[] {
    return this.round.missing.slice(this.found).map((i) => this.place[i]!);
  }

  protected get lastPlace(): number {
    return this.place[this.round.missing.at(-1)!]!;
  }

  /** The note asked now. */
  private get due() {
    return this.round.written.notes[this.round.missing[this.found] ?? -1];
  }

  /** The note that stands from the start, played to begin from it. */
  protected override isGiven(midi: number): boolean {
    return this.found === 0 && midi === this.round.written.notes[0]!.midi && !this.isRight(midi);
  }

  protected isRight(midi: number): boolean {
    return this.due?.midi === midi;
  }

  protected missOf(midi: number): MissMark | null {
    const { due } = this;
    if (!due || due.midi === midi) return null;
    return { miss: 'direction', up: due.midi > midi, far: Math.abs(diatonicIndex(due.spelling) - diatonicIndex(midiToSpelling(midi))) > 1 };
  }
}
