import type { Step } from '../core/chart/pitch';
import type { Bars } from '../core/learn/fourBars';
import { isSign, type SignStep } from '../core/learn/mendProgress';
import { SIDE_QUEST_RULES } from '../core/learn/sideQuests';
import { octaveUp, signAnswer, signHeardMs, signHelp, signLit, signPage, signRound, type SignRound } from '../core/learn/signQuest';
import { SentTwice } from '../core/judge/sentTwice';
import { contextOf } from './context';
import { MARK, NO_KEYS, type PlaceBox, type QuestKind } from './quests/FourBarsScene';
import { MendQuestScene } from './quests/MendQuestScene';
import { SharpImage } from './ui/sharp/SharpImage';
import type { SharpIcon } from './ui/sharp/shapes';
import { slipFrame, slipMark } from './ui/sharp/slipShapes';
import { missMark, signMark } from './ui/sharp/transposeShapes';

/** The signature's marks blink at the right letter in another octave (ms). */
const BLINK_MS = 130;
/** A key played along with the tune a little late is still no answer (ms). */
const LATE_MS = 200;
/** From this many keys in a wrong octave in a row an arrow shows the way. */
const OCTAVE_HELP = 2;
/** The frame round the signature, in staff spaces past its signs, and its least width: a page may have none. */
const FRAME = { past: 0.35, least: 1.9 } as const;

/**
 * The Mend quest's third damage, "the wrong signature" (ft_1_68 rule 6): four bars sound as written over a page with another key
 * signature. The student plays a note the page has wrong as it sounded; its letter is mended everywhere, with the last one the
 * signature is right, and then the bars are played under it. The rules are in `core/learn/signQuest.ts`; this scene draws and forwards.
 */
export class WrongSignatureScene extends MendQuestScene<SignStep, SignRound> {
  protected override readonly quest: QuestKind = { id: 'mend', pay: 'mend', listen: 'mend.signListen', need: () => SIDE_QUEST_RULES.mendRow };
  /** The letters found, and the wrong keys for the one asked now. */
  private mended = new Set<Step>();
  private misses = 0;
  /** The right letter in a wrong octave: how often in a row, and the way to the right one. */
  private octaves = { keys: 0, up: false };
  /** The latest key was wrong, until what is asked was heard again. */
  private crossed = false;
  /** The keys sounding now: one played along with them is no wrong answer. */
  private sounding: readonly number[] = [];
  private sounded: { readonly keys: readonly number[]; readonly untilMs: number } = { keys: [], untilMs: 0 };
  /** What stands at the signature. */
  private asks: SharpImage[] = [];

  constructor() {
    super('wrongSignature');
  }

  override create(): void {
    const twice = new SentTwice();
    const unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive() || twice.again(event) || event.kind !== 'on' || event.velocity === 0) return;
      if (this.phase === 'find' && this.open && this.asked) this.answered(event.midi);
    });
    this.events.once('shutdown', () => {
      unsubscribe();
      contextOf(this).awaited?.(null);
    });
    super.create();
  }

  protected makeRound(step: SignStep, seed: string, last: string | undefined): SignRound {
    return signRound(this.piece, step, seed, last)!;
  }

  protected override startFind(): void {
    this.mended = new Set();
    this.misses = 0;
    this.octaves = { keys: 0, up: false };
    this.crossed = false;
    this.soundsNow([]);
    this.lit = signLit(this.steps.filter(isSign), this.round.step);
    super.startFind();
  }

  /** The first letter still wrong on the page, and the note that shows it. */
  private get asked(): SignRound['wrong'][number] | undefined {
    return this.round.wrong.find((w) => !this.mended.has(w.letter));
  }

  /** The page as it stands now; no judge hears the keys, for any wrong letter may come first (`signAnswer`). */
  protected showStaff(): void {
    const { asked, round } = this;
    this.show({ chart: signPage(round, this.mended), noCursor: true, keyboard: NO_KEYS, callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
    contextOf(this).awaited?.(this.open && asked ? { keys: [round.written.notes[asked.note]!.midi], id: `${round.gap}:${this.progress.rounds}:${this.mended.size}` } : null);
  }

  protected firstHeardMs(): number {
    return signHeardMs(this.round);
  }

  protected askedBars(): Bars | null {
    const { asked } = this;
    if (!asked) return null;
    const { bar } = this.round.written.notes[asked.note]!;
    return { from: bar, to: bar };
  }

  protected askedUntil(): number {
    return this.round.written.bars[this.askedBars()!.to]!.endTick;
  }

  protected override askedHeard(): void {
    this.crossed = false;
    this.redraw();
  }

  protected get choices(): number {
    return this.round.wrong.length;
  }

  /** For the round log (core_24 rule 6). */
  protected get answeredNow(): number {
    return this.mended.size;
  }

  protected override listen(): void {
    this.crossed = false;
    super.listen();
  }

  protected override stopListening(keep?: number): void {
    this.soundsNow([]);
    super.stopListening(keep);
  }

  private soundsNow(keys: readonly number[]): void {
    this.sounded = { keys: this.sounding, untilMs: performance.now() + LATE_MS };
    this.sounding = keys;
  }

  private answered(midi: number): void {
    const { round, mended } = this, answer = signAnswer(round, mended, midi);
    if (answer === null) {
      // played along with the tune, which goes on
      if (this.sounding.includes(midi) || (performance.now() < this.sounded.untilMs && this.sounded.keys.includes(midi))) return;
      this.misses += 1;
      this.crossed = true;
      this.octaves = { keys: 0, up: false };
      this.miss(mended.size, midi);
      return;
    }
    this.crossed = false;
    if (answer === 'octave') {
      this.octaves = { keys: this.octaves.keys + 1, up: octaveUp(round, mended, midi) };
      this.goOn(midi);
      this.redraw();
      this.tweens.add({ targets: this.asks, alpha: 0.2, duration: BLINK_MS, yoyo: true, repeat: 1 });
      return;
    }
    // the help stays with the letter it was given for
    if (answer === this.asked?.letter) this.misses = 0;
    this.octaves = { keys: 0, up: false };
    mended.add(answer);
    this.showStaff();
    this.goOn(midi);
    this.putRight();
  }

  override update(): void {
    const now = this.soundingNow();
    if (!now) return;
    this.soundsNow(now.map((i) => this.round.written.notes[i]!.midi));
    if (this.lit) this.session?.staffView?.setCursor(now.length > 0 ? now : null);
  }

  protected get playBars(): Bars {
    return this.round.play;
  }

  protected override barsEnd(wrong: number): boolean {
    return this.phraseEnds(wrong);
  }

  protected drawMarks(layer: Phaser.GameObjects.Container): void {
    this.asks = [];
    this.drawSignature(layer);
    if (this.phase === 'find') this.drawNotes(layer);
    this.drawAgain(layer);
  }

  /** The frame round the signature with its `?` under it, a cross after a wrong key, an arrow after keys in a wrong octave; green with a tick once it is right. */
  private drawSignature(layer: Phaser.GameObjects.Container): void {
    const box = this.signatureBox();
    if (!box) return;
    const image = (x: number, y: number, icon: SharpIcon, name: string) => {
      const sharp = new SharpImage(this, x, y, icon, new Map(), this.root.scaleX).setName(name);
      layer.add(sharp);
      return sharp;
    };
    const right = this.phase !== 'find';
    this.asks.push(image(box.x, box.y, slipFrame(box.w, box.h, right), 'signFrame'));
    const [icon, name] = right ? [slipMark('tick', MARK), 'tick'] as const
      : this.crossed ? [slipMark('cross', MARK), 'cross'] as const
        : this.octaves.keys >= OCTAVE_HELP ? [missMark({ miss: 'too-near', up: this.octaves.up, far: true }, MARK), 'octave'] as const : [slipMark('ask', MARK), 'ask'] as const;
    if (this.open) this.asks.push(image(box.x + (box.w - MARK) / 2, box.y + box.h - MARK - 1, icon, `signMark:${name}`));
  }

  /** Over the notes: a tick where a letter was found; where the place is told a `?`, and after more wrong keys the sign it has. */
  private drawNotes(layer: Phaser.GameObjects.Container): void {
    const { layout } = this.session!, { round, asked } = this;
    if (!layout) return;
    const help = signHelp(round.step, this.misses);
    for (const { letter, note } of round.wrong) {
      const glyph = layout.notes.find((n) => n.index === note), { bar, spelling } = round.written.notes[note]!;
      const box = glyph && this.placeBox({ from: bar, to: bar }, { left: glyph.x - layout.staffSpace, right: glyph.x + layout.staffSpace });
      if (!box) continue;
      const now = letter === asked?.letter, told = this.open && help !== 'none' && (now || round.step === 'flagged');
      const [icon, name] = this.mended.has(letter) ? [slipMark('tick', MARK), 'tick'] as const
        : !told ? [null, ''] as const : now && help === 'sign' ? [signMark(spelling.alter, MARK), 'sign'] as const : [slipMark('ask', MARK), 'ask'] as const;
      if (icon) layer.add(new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, icon, new Map(), this.root.scaleX).setName(`noteMark:${letter}:${name}`));
    }
  }

  /** The room of the signature on the first line, also when the page has none: after the clef, before the time signature. */
  private signatureBox(): PlaceBox | null {
    const layout = this.session?.layout;
    if (!layout) return null;
    const S = layout.staffSpace, clef = layout.clefs[0]!;
    const signs = layout.keySignature.filter((k) => k.system === 0 && k.bar === undefined).map((k) => k.x);
    const middle = signs.length > 0 ? (Math.min(...signs) + Math.max(...signs)) / 2 : (clef.x + clef.w + layout.timeSignature.x) / 2;
    const half = Math.max(FRAME.least * S, signs.length > 0 ? Math.max(...signs) - Math.min(...signs) + (1 + 2 * FRAME.past) * S : 0) / 2;
    return this.placeBox({ from: 0, to: 0 }, { left: middle - half, right: middle + half });
  }
}
