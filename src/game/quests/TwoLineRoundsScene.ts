import type { Chart } from '../../core/chart';
import type { NoteJudged, WrongNoteJudged } from '../../core/judge';
import { gapCharts, heldFrom } from '../../core/learn/gaps';
import { contextOf } from '../context';
import { PlaySession } from '../practice/PlaySession';
import { TuneRoundsScene, type TuneRound } from './TuneRoundsScene';

/** What stands on the staff: the written line and then the one with the missing notes, whose first note is note `movedFrom`; the notes asked, by their index in it. */
export interface LinesPage {
  readonly chart: Chart;
  readonly asked: readonly number[];
  readonly movedFrom: number;
}

/**
 * Rounds in which a known tune stands over the same bars made into something else, with notes missing there: in another key
 * (transposing, ft_1_72) or in the other colour (major and minor, ft_1_76). Which note is asked, by which hand, and where each
 * stands is the same in both.
 */
export abstract class TwoLineRoundsScene<S extends string, Step extends { readonly id: S }, Round extends TuneRound & { readonly asked: readonly number[] }> extends TuneRoundsScene<S, Step, Round> {
  protected page!: LinesPage;
  /** Where each note of the page stands in the staff's own order, the missing ones first (`gapCharts`). */
  protected place: readonly number[] = [];
  /** The missing notes that are back, by their place among the asked. */
  protected returned = new Set<number>();

  /** The page of the round as it stands, and the bars the student plays. */
  protected abstract makePage(): LinesPage;
  protected abstract get played(): Chart;

  /** The staff of the round as it stands; `widest`: the chart that sets its size, where that is not the page itself. */
  protected showStaff(widest?: Chart): void {
    this.page = this.makePage();
    const { judged, shown, place } = gapCharts(this.page.chart, this.page.asked);
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      chart: judged, section: { whole: widest ?? shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: this.judgeKeys,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => { this.session?.feedback(event, state); this.answered(event); }, onCompleted: () => this.finish() },
    });
  }

  /** One key may stand for a note of each hand. */
  protected override answered(event: NoteJudged): void {
    if (event.verdict === 'correct') for (const i of this.askedNow) if (this.keyOf(i) === event.midi) this.returned.add(i);
    super.answered(event);
  }

  /** The key of the missing note `i`. */
  protected keyOf(i: number): number {
    return this.played.notes[this.round.asked[i]!]!.midi;
  }

  protected get missing(): number[] {
    return this.round.asked.map((_, i) => i).filter((i) => !this.returned.has(i));
  }

  protected override get askedNow(): number[] {
    const { missing } = this, { asked } = this.round, at = (i: number) => this.played.notes[asked[i]!]!.tick;
    return missing.filter((i) => at(i) === at(missing[0]!));
  }

  /** Of two hands' notes the one nearest the key. */
  protected override meantFor(event: WrongNoteJudged): number {
    const far = (i: number) => Math.abs(this.keyOf(i) - event.midi);
    return this.askedNow.reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  protected override get unseen(): number[] {
    const { missing } = this;
    return [...missing, ...heldFrom(this.page.chart, missing.map((i) => this.page.asked[i]!)).map((i) => this.place[i]!)];
  }

  protected get lastPlace(): number {
    return this.round.asked.length - 1;
  }

  /** The notes asked that had a wrong key first, by their index in the bars played. */
  protected get missedNotes(): Set<number> {
    return new Set([...this.missed].map((i) => this.round.asked[i]!));
  }
}
