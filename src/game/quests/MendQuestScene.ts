import type { Chart } from '../../core/chart';
import { sliceChart } from '../../core/chart/section';
import { slipLines } from '../../core/learn/accuracy';
import { afterMendRound, isMix, isSign, mendCounts, type MendStep } from '../../core/learn/mendProgress';
import { mendSteps } from '../../core/learn/mendQuest';
import { afterMiss, type RowProgress } from '../../core/learn/rowQuest';
import { SIDE_QUEST_RULES } from '../../core/learn/sideQuests';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { exampleRate } from '../exampleSpeed';
import { startScene } from '../scenes';
import { SharpImage } from '../ui/sharp/SharpImage';
import { slipMark } from '../ui/sharp/slipShapes';
import { FourBarsScene, LISTEN_AFTER_MS, MARK, NO_KEYS, type FourBarsRound, type QuestKind } from './FourBarsScene';

/** With no key for so long what is asked sounds again by itself, so the hands stay on the piano; this often, then it is quiet (ms, times). */
const REMIND = { afterMs: 5000, times: 3 } as const;
/** A key this long after a note has stopped sounding is still played along with it (ms). */
const LATE_MS = 200;

const sceneOf = (step: MendStep) => (isMix(step) ? 'mixedBars' : isSign(step) ? 'wrongSignature' : 'mend');

/**
 * What the three scenes of the Mend quest share (ft_1_68 rule 6): the bars sound whole, the keys count once what is asked was heard,
 * what is asked sounds again after a wrong key or after none, and all keep one progress. Each step opens in the scene of its kind.
 */
export abstract class MendQuestScene<S extends MendStep, R extends FourBarsRound<S> & { readonly gap: string }> extends FourBarsScene<MendStep, R, S> {
  protected readonly quest: QuestKind = { id: 'mend', pay: 'mend', listen: 'mend.listen', need: () => SIDE_QUEST_RULES.mendRow };
  /** The keys count: from the first thing asked heard, so nothing is guessed before there was something to hear. */
  protected open = false;
  private heardFirst: Phaser.Time.TimerEvent | null = null;
  /** The bars asked now sound again after a wrong key, or after no key, unless the next key comes first; how often since the last key. */
  private hearAgain: Phaser.Time.TimerEvent | null = null;
  private reminded = 0;
  /** Where what sounds now starts in the round, in ticks. */
  private soundsFrom = 0;
  /** The keys sounding now, and those before them: one played along is no wrong answer. */
  private sounding: readonly number[] = [];
  private sounded: { readonly keys: readonly number[]; readonly untilMs: number } = { keys: [], untilMs: 0 };

  /** When what is asked first has sounded, in ms from the round's start at the written tempo. */
  protected abstract firstHeardMs(): number;
  /** The staff as it stands now, with the keys that count (`open`) or none. */
  protected abstract showStaff(): void;
  /** The keys that are right now, for `heardKeys`. */
  protected abstract rightKeys(): readonly number[];
  /** The bars of `written` that hold what is asked now; null once nothing is. */
  protected abstract askedBars(): { readonly from: number; readonly to: number } | null;
  /** The tick of `written` where what is asked now ends: what sounds again stops there. */
  protected abstract askedUntil(): number;
  /** Something is about to sound: what is asked is played from its start after it. */
  protected beforeSound(): void {}
  /** What is asked sounded again to its end. */
  protected askedHeard(): void {}
  /** How many choices the round asks. */
  protected abstract get choices(): number;
  /** How many of them are answered. */
  protected abstract get answeredNow(): number;
  /** Those answered wrong first, and the wrong answers in all. */
  protected missed = new Set<number>();
  private wrong = 0;

  protected stepsOf(piece: Chart): MendStep[] {
    return mendSteps(piece);
  }

  protected override playsStep(step: MendStep): step is S {
    return sceneOf(step) === this.scene.key;
  }

  protected override openStep(step: MendStep): void {
    startScene(this, sceneOf(step), this.startData);
  }

  protected startFind(): void {
    this.missed = new Set();
    this.wrong = 0;
    this.open = false;
    this.reminded = 0;
    this.sounding = [];
    this.sounded = { keys: [], untilMs: 0 };
    this.showStaff();
  }

  /** The keyboard as the staff's judge hears it once the keys count: a wrong key played along with what sounds is left out, and the tune goes on. */
  protected heardKeys(): KeyboardInput {
    return { ...NO_KEYS, onNote: (listener) => contextOf(this).keyboard.onNote((event) => {
      if (event.kind === 'on' && !this.rightKeys().includes(event.midi) && this.playedAlong(event.midi)) {
        this.leftOut?.(event.midi);
        return;
      }
      listener(event);
    }) };
  }

  /** The wrong key `midi` was played along and does not count. */
  protected leftOut?(midi: number): void;

  /** Whether `midi` sounds now or has just sounded. */
  protected playedAlong(midi: number): boolean {
    return this.sounding.includes(midi) || (performance.now() < this.sounded.untilMs && this.sounded.keys.includes(midi));
  }

  private soundsNow(keys: readonly number[]): void {
    this.sounded = { keys: this.sounding, untilMs: performance.now() + LATE_MS };
    this.sounding = keys;
  }

  protected listen(): void {
    this.beforeSound();
    this.soundsFrom = 0;
    // a hidden tab stops the timer below, not the sound
    this.playOut(this.round.written, () => { this.openKeys(); this.remind(); });
    this.openAfterFirst();
  }

  /** The keys count once what is asked first was heard, at the speed it sounds. */
  private openAfterFirst(): void {
    this.heardFirst?.remove();
    this.heardFirst = this.open ? null : this.time.delayedCall(this.firstHeardMs() / exampleRate(this) + LISTEN_AFTER_MS, () => this.openKeys());
  }

  protected override playAnew(): void {
    super.playAnew();
    if (this.phase === 'find') this.openAfterFirst();
  }

  protected override stopListening(keep?: number): void {
    this.heardFirst?.remove();
    this.heardFirst = null;
    this.hearAgain?.remove();
    this.hearAgain = null;
    this.soundsNow([]);
    super.stopListening(keep);
  }

  private openKeys(): void {
    if (this.open || this.phase !== 'find') return;
    this.open = true;
    this.showStaff();
    this.redraw();
  }

  /** The student played a right key, `midi`: heard alone, not the round over it; what comes next sounds if no key does. */
  protected goOn(midi: number): void {
    this.reminded = 0;
    this.stopListening(midi);
    this.remind();
  }

  /** What is asked now, `n`, was answered wrong with the key `midi`: when too many were the row starts again, kept at once. */
  protected miss(n: number, midi: number): void {
    const before = mendCounts(this.choices, this.missed.size);
    this.missed.add(n);
    this.wrong += 1;
    if (before && !mendCounts(this.choices, this.missed.size)) this.keep(afterMiss(this.progress));
    this.soundAgain(midi);
  }

  /** The key `midi` was not the one: what is asked sounds again after a moment. */
  protected soundAgain(midi: number): void {
    this.reminded = 0;
    this.stopListening(midi);
    this.hearAgain = this.listenSoon(LISTEN_AFTER_MS * 2, () => this.hearAsked());
  }

  /** The bars asked now, with the one before them for the ear to start from. */
  private hearAsked(): void {
    const asked = this.askedBars();
    if (!asked) return;
    this.beforeSound();
    const { written } = this.round, from = Math.max(0, asked.from - 1);
    this.soundsFrom = written.bars[from]!.startTick;
    const bars = sliceChart(written, from, asked.to), until = this.askedUntil() - this.soundsFrom;
    this.playOut({ ...bars, notes: bars.notes.filter((n) => n.tick < until) }, () => { this.askedHeard(); this.remind(); });
  }

  /** With no key for so long what is asked sounds again (ms). */
  protected get remindAfterMs(): number {
    return REMIND.afterMs;
  }

  /** What is asked now sounds again if no key comes, a few times. */
  private remind(): void {
    if (this.reminded >= REMIND.times || !this.askedBars()) return;
    this.hearAgain?.remove();
    this.hearAgain = this.listenSoon(this.remindAfterMs, () => { this.reminded += 1; this.hearAsked(); });
  }

  /** The notes of `written` sounding now when that changed: what sounds may be some of the bars only. Asked every frame, whatever the scene shows of it. */
  protected soundingNow(): number[] | undefined {
    const { written } = this.round;
    const lit = this.phase === 'find' ? this.listenAlong?.changed() : undefined;
    const now = lit?.map((i) => i + written.notes.findIndex((n) => n.tick >= this.soundsFrom));
    if (now) this.soundsNow(now.map((i) => written.notes[i]!.midi));
    return now;
  }

  /** Everything is put right: the bars are played, at once so a quick student's next key is judged; not inside the judge's own call. */
  protected putRight(): void {
    this.time.delayedCall(0, () => { if (this.phase === 'find' && !this.askedBars()) this.startBars(); });
  }

  protected outcome(): { counted: boolean; asked: string } {
    return { counted: mendCounts(this.choices, this.missed.size), asked: this.round.gap };
  }

  protected answers(): { of: number; right: number; wrong: number } {
    const { answeredNow, missed, wrong } = this, of = answeredNow + (missed.has(answeredNow) ? 1 : 0);
    return { of, right: of - missed.size, wrong };
  }

  protected afterRound(progress: RowProgress<MendStep>, counted: boolean, asked: string): RowProgress<MendStep> {
    return afterMendRound(progress, this.round.step, counted, asked);
  }

  /** Whether a phrase longer than a bar, played with `wrong` wrong keys, ends the round: it may slip as a joined run in learning may. */
  protected phraseEnds(wrong: number): boolean {
    const { from, to } = this.playBars;
    const moments = new Set(this.round.written.notes.filter((n) => n.bar >= from && n.bar <= to).map((n) => n.tick)).size;
    return wrong <= slipLines(moments).silver;
  }

  /** The loop over the bars that are played again. */
  protected drawAgain(layer: Phaser.GameObjects.Container): void {
    const box = this.again ? this.placeBox(this.playBars) : null;
    if (box) layer.add(new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, slipMark('again', MARK), new Map(), this.root.scaleX).setName('mendMark:again'));
  }
}
