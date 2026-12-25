import type { Chart } from '../../core/chart';
import { spellingToMidi, type Spelling } from '../../core/chart/pitch';
import { endedTune, endingAnswer, openSpellings, tuneSoFar, type ChosenEnding } from '../../core/ending';
import type { NoteEvent, NoteJudged } from '../../core/judge';
import { gapCharts } from '../../core/learn/gaps';
import { contextOf } from '../context';
import { PlaySession } from '../practice/PlaySession';
import type { MissMark } from '../ui/sharp/transposeShapes';
import { TuneRoundsScene } from './TuneRoundsScene';

/**
 * Rounds whose missing notes are the student's own (an ending, ft_1_75; an answer, ft_1_83): more than one key may be right, and
 * each stands where it was played; at the end the tune sounds whole with their notes. The rules are in `core/ending/`.
 */
export abstract class OwnNotesScene<S extends string, Step extends { readonly id: S }> extends TuneRoundsScene<S, Step, ChosenEnding> {
  /** The student's notes so far. */
  private placed: Spelling[] = [];
  /** The notes of the missing places as the staff's judge has them: the student's own, and for those still to come stand-ins that are right too. */
  private stand: Spelling[] = [];
  private place: readonly number[] = [];

  protected showRound(): void {
    const { written, missing } = this.round;
    this.placed = [];
    this.stand = missing.map((i) => written.notes[i]!.spelling);
    this.showStaff();
  }

  /** The staff with the student's notes, its judge awaiting the stand-ins of those still missing. */
  private showStaff(): void {
    const { missing } = this.round, { length: from } = this.placed;
    const { judged, shown, place } = gapCharts(endedTune(this.round, this.stand), missing.slice(from));
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      asWritten: true,
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      done: missing.slice(0, from).map((i) => place[i]!),
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step && { ...step, others: this.rightMidis() }),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  /** The judge awaits one note at a time and any of several may be right: a right key becomes the one awaited. */
  protected override beforeJudged(event: NoteEvent): void {
    const answer = event.kind === 'on' && event.velocity > 0 ? endingAnswer(this.round, this.placed, event.midi) : null;
    if (answer?.right) this.await(answer.spelling);
  }

  /** Every note that ends the tune right from here, for the keys of a short piano. */
  private rightMidis(): number[] {
    return this.placed.length < this.stand.length ? openSpellings(this.round, this.placed).map(spellingToMidi) : [];
  }

  /** A note stands once the judge took it. */
  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') this.placed = [...this.placed, this.stand[this.placed.length]!];
    super.answered(event);
  }

  /** The next note awaited is always a right one after the student's own. */
  protected override afterJudged(): void {
    const { placed } = this;
    if (placed.length === this.stand.length) return;
    const open = openSpellings(this.round, placed);
    if (!open.some((s) => same(s, this.stand[placed.length]!))) this.await(open[0]!);
  }

  /** The note asked now is `spelling` for the judge; the staff is made again only when it was another. */
  private await(spelling: Spelling): void {
    const now = this.placed.length;
    if (same(this.stand[now]!, spelling)) return;
    this.stand = this.stand.map((s, i) => (i === now ? spelling : s));
    this.showStaff();
    this.redraw();
  }

  /** Every missing note right at the first key. */
  protected counts(): boolean {
    return this.missed.size === 0;
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? tuneSoFar(this.round, this.placed) : endedTune(this.round, this.placed);
  }

  protected placeOf(_sounds: 'asked' | 'whole', index: number): number {
    return this.place[index]!;
  }

  protected get missing(): number[] {
    return this.round.missing.slice(this.placed.length).map((i) => this.place[i]!);
  }

  protected override placeInRound(note: number): number {
    return this.placed.length + this.missing.indexOf(note);
  }

  protected get lastPlace(): number {
    return this.place[this.round.missing.at(-1)!]!;
  }

  protected isRight(midi: number): boolean {
    return endingAnswer(this.round, this.placed, midi).right;
  }

  protected missOf(played: number): MissMark | null {
    const answer = endingAnswer(this.round, this.placed, played);
    if (answer.right) return null;
    if (answer.miss === 'again') return { miss: 'again' };
    return answer.miss === 'outside' ? { miss: 'sign', alter: answer.alter } : { miss: 'direction', up: answer.up, far: answer.letters > 1 };
  }
}

/** In one key a piano key has one name. */
const same = (a: Spelling, b: Spelling): boolean => spellingToMidi(a) === spellingToMidi(b);
