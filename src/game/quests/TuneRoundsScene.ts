import { AILMENT_RULES, helpRound } from '../../core/ailment/ailment';
import { shareMark } from '../../core/band/evening';
import { askedRound, PERSUADE_RULES } from '../../core/band/persuade';
import type { Chart } from '../../core/chart';
import type { CharacterId, DayString } from '../../core/contracts';
import type { KeyboardInput } from '../../io/keyboard';
import { SentTwice, type NoteEvent, type NoteJudged, type WrongNoteJudged } from '../../core/judge';
import { DEFAULT_DURATION_HELP } from '../../core/layout/durationHelp';
import { gapSlots } from '../../core/layout/gapSlots';
import { afterStepMiss, afterStepRound, rowToward, stepNow, stepsToTry, type StepRow } from '../../core/learn/rowQuest';
import type { BarSpan } from '../../core/phrases';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import { roundAnswers, type Round as KeptRound } from '../../core/progression/roundLog';
import { displayText } from '../../core/text/language';
import { t, type StringKey } from '../../core/text/strings';
import { stepAnswer, stepWorth, type ExercisePay } from '../../core/progression/exercisePay';
import { roundKey, transposeTunes, type RoundFor, type TransposeTune } from '../../core/transpose';
import { goOnByKey } from '../adventure/goOnByKey';
import { contextOf } from '../context';
import { exampleSpeedItem } from '../exampleSpeed';
import { tunePieces } from '../pieceList';
import { watchKeyBash } from '../practice/bashDoor';
import { ListenAlong } from '../practice/ListenAlong';
import { musicianKeys } from '../band/musicianKeys';
import type { PlaySession } from '../practice/PlaySession';
import { isLeaving, startScene } from '../scenes';
import { ailmentPicture, isBandPicture, type AskPicture } from '../ui/pixel/ailmentArt';
import type { Bitmap } from '../ui/pixel/bitmap';
import { ICONS } from '../ui/pixel/iconArt';
import { C } from '../ui/pixel/palette';
import { PixelScene, type MarkPart, type ToolbarItem } from '../ui/pixel/PixelScene';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { gapSlot } from '../ui/sharp/gapShapes';
import type { SharpIcon } from '../ui/sharp/shapes';
import { SharpImage } from '../ui/sharp/SharpImage';
import { slipMark, slipRow } from '../ui/sharp/slipShapes';
import { missMark, type MissMark } from '../ui/sharp/transposeShapes';
import type { KeriScreen } from '../visit/islandVisit';
import { LISTEN_AFTER_MS, MARK, NO_KEYS, STAFF_TOP } from './FourBarsScene';

/** The count's line, and a tick of its row, in art pixels. */
const COUNT_Y = 4;
const TICK = 7;
/** The whole tune sounds once the last note was heard (ms). */
const WHOLE_AFTER_MS = 900;
/** With no key for so long what is asked sounds again by itself, so the hands stay on the piano; this often, then it is quiet (ms, times). */
const REMIND = { afterMs: 8000, times: 2 } as const;
const STEP_CELL = { w: 16, h: 16 };

/**
 * A character asks for the rounds: one who is unwell (ft_1_73), or with `band`, a tune's id, a musician who asks for its own rounds,
 * a beat under that tune, a call to find by ear or the tune played softly (ft_1_83). Who, its own picture of it, how many counted rounds helped so far, on which day, and the place to go back to;
 * `wish`, the colour it asks a tune in, where its need leaves that open; `pleasure`, it is well and asks for the pleasure of it (ft_1_73.AC11).
 */
export interface AskData {
  readonly ask: { readonly character: CharacterId; readonly picture: AskPicture; readonly helped: number; readonly day: DayString; readonly scene: KeriScreen; readonly wish?: number; readonly pleasure?: boolean; readonly band?: string };
}

/** The counted rounds that are enough for who asks. */
const roundsAsked = (ask: Pick<AskData['ask'], 'band'>): number => (ask.band === undefined ? AILMENT_RULES : PERSUADE_RULES).rounds;

/** What a round is about: the piece, and its bars. */
export interface TuneRound {
  readonly piece: string;
  readonly bars: BarSpan;
}

/** What tells one trainer from another: its pay's name, its steps in order, the counted rounds in a row that clear one, and the names of what sounds before a round is over and after it. */
export interface TrainerKind<Step> {
  readonly pay: string;
  readonly steps: readonly Step[];
  readonly row: () => number;
  readonly asked: StringKey;
  readonly whole: StringKey;
}

/**
 * Rounds on tunes the student knows, with notes missing that they play (transposing, ft_1_72; endings, ft_1_75; major and minor, ft_1_76), and the one shape
 * every ailment shares (ft_1_73 rule 2). What is asked sounds; each right key writes its note; at the end the tune sounds whole.
 * Opened from the stand it is a plain exercise with its steps on the strip; opened by a character it shows that character's ailment
 * and how far the help has come, and goes back to it. The rules are in `core/`; this scene draws and forwards.
 */
export abstract class TuneRoundsScene<S extends string, Step extends { readonly id: S }, Round extends TuneRound> extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override autoPlayHere = true;

  /** The character who asks, its counted rounds so far and whether it is well now; null from the stand. */
  private ask: (AskData['ask'] & { rounds: number; well: boolean }) | null = null;
  /** The help being kept, so leaving waits for it. */
  private keeping: Promise<unknown> = Promise.resolve();
  protected round!: Round;
  protected step!: Step;
  /** The step the student picked on the strip, until its row clears it; null: the first not cleared. */
  private picked: Step | null = null;
  /** The round asks a cleared step again and leaves the row of the step now alone: the visit's first (ft_0_10.AC18), or a character's whose need the step now does not fit. */
  private again = false;
  private askedAgain = false;
  protected session: PlaySession | null = null;
  protected listenAlong: ListenAlong | null = null;
  /** The musician's instrument `listenAlong` sounds on; null: the piano. */
  private playedOn: VoiceInstrument | null = null;
  protected phase: 'play' | 'over' = 'play';
  /** How many of the missing notes are back, which had a wrong key first, and what the last wrong key missed at which note; notes by their index on the staff. */
  protected put = 0;
  protected missed = new Set<number>();
  private miss: { readonly mark: MissMark; readonly note: number } | null = null;
  /** The wrong keys of the round, for its pay and the round log. */
  protected wrongKeys = 0;
  /** What sounds now: what is asked, or the whole tune at the end. */
  private sounds: 'asked' | 'whole' = 'asked';
  private pay!: ExercisePay;
  private ended: { row: number; xp: number; rose: readonly MarkPart[] } | null = null;
  /** For the round log (core_24 rule 6): when the round began, its missing notes, those that had a wrong key by their place in the round, and how often what is asked sounded. */
  private startedMs = 0;
  private total = 0;
  protected slipped = new Set<number>();
  private heardTimes = 0;
  /** What sounds first in the round's phase was heard, or stopped: what is asked while the student plays, the whole tune at the end. */
  private heard = false;
  /** The staff's judge: it hears a key only once `heardKey` lets it through. */
  private toJudge: ((event: NoteEvent) => void) | null = null;
  private rounds = 0;
  /** What is asked sounds again unless a key comes first, and how often it has since the last one. */
  private hearAgain: Phaser.Time.TimerEvent | null = null;
  private reminded = 0;
  private tunes: TransposeTune[] = [];

  protected abstract readonly kind: TrainerKind<Step>;
  /** Where the student stands, and keeping it. */
  protected abstract get progress(): StepRow<S>;
  protected abstract keep(progress: StepRow<S>): Promise<boolean>;
  /** A round of `step`; null when no tune serves it. */
  protected abstract makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: Step, seed: string): Round | null;
  /** The round is new: the staff and its judge (`session`). */
  protected abstract showRound(): void;
  /** Whether the round counts as it stands. */
  protected abstract counts(): boolean;
  /** What sounds while notes are missing, and at the end. */
  protected abstract chartOf(sounds: 'asked' | 'whole'): Chart;
  /** Where note `index` of what sounds stands in the staff's own order. */
  protected abstract placeOf(sounds: 'asked' | 'whole', index: number): number;
  /** The missing notes still to play, by their index on the staff, the one asked now first. */
  protected abstract get missing(): number[];
  /** The last of the missing notes, by its index on the staff. */
  protected abstract get lastPlace(): number;
  /** What the wrong key `midi` missed for `note` of those asked now. */
  protected abstract missOf(midi: number, note: number): MissMark | null;
  /** Whether `midi` is right for a note asked now. */
  protected abstract isRight(midi: number): boolean;
  /** The missing notes asked now: the first, unless several sound at once. */
  protected get askedNow(): number[] {
    return this.missing.slice(0, 1);
  }
  /** Which of those a wrong key was meant for; the first where not told. */
  protected meantFor?(event: WrongNoteJudged): number;
  /** What the round tells of a missing note, over its empty place. */
  protected told?(note: number): SharpIcon | null;
  /** Whether the notes asked are missing on the staff, each an empty place; else they stand there to be read. */
  protected get emptyPlaces(): boolean {
    return true;
  }
  /** The musician's instrument that plays what sounds, once whoever opens the scene has fetched it; null: the piano. */
  protected get voice(): VoiceInstrument | null {
    return null;
  }
  /** What sounds has a pace that belongs to the task: the speed of examples leaves it alone (ft_1_20.AC34). */
  protected get ownTempo(): boolean {
    return false;
  }
  /** What sounds is played at so many percent of the tune's own pace. */
  protected get percent(): number {
    return this.ownTempo ? 100 : contextOf(this).profiles.exampleSpeed;
  }
  /** What is asked sounds again this long after a wrong key, unless another comes (ms). */
  protected get againAfterMissMs(): number {
    return REMIND.afterMs;
  }
  protected get lineBars(): number {
    return 4;
  }
  /** What the step asks beside its number: the clock. */
  protected get stepSign(): Bitmap | null {
    return null;
  }
  /** Every note asked was played at last. */
  protected get allCame(): boolean {
    return true;
  }
  /** A round that counts by a share of its notes: how many came right, told at the end, with how many it takes where that is not a page's share; null where it is all or nothing. */
  protected get tally(): { readonly of: number; readonly right: number; readonly need?: number } | null {
    return null;
  }
  /** Where the foot of the end's tick stands, in the staff's own pixels; over the last note's place where not told. */
  protected tickFoot?(): number;
  /** The round runs on the clock: nothing else sounds, and a wrong key shows no sign before the end. */
  protected get inTime(): boolean {
    return false;
  }
  /** What the staff leaves out: the missing notes, and what would tell them. */
  protected get unseen(): number[] {
    return this.missing;
  }
  /** Nothing may sound that would tell the notes asked now, as those played from memory. */
  protected get silent(): boolean {
    return false;
  }
  /** While nothing may sound, the ear's button begins the round again from what is read, for one who forgot it. */
  protected readAgain?(): void;
  /** Whether even a right key played along with what sounds first only ends the listening: where most keys are right it would answer by chance. */
  protected get listensFirst(): boolean {
    return false;
  }
  /** A key that is no answer now, as a note given: it sounds, and no judge hears of it. */
  protected isGiven?(midi: number): boolean;
  /** A key about to be judged, and one that was. */
  protected beforeJudged?(event: NoteEvent): void;
  protected afterJudged?(event: NoteEvent): void;
  /** The notes `lit` of what sounds began or ended just now, by their index in it. */
  protected sounded?(sounds: 'asked' | 'whole', lit: readonly number[]): void;
  /** What stands under the empty places, and what else the staff shows. */
  protected drawUnder?(layer: Phaser.GameObjects.Container, image: (x: number, y: number, icon: SharpIcon, name: string) => void): void;

  init(data?: Partial<AskData>): void {
    this.ask = data?.ask ? { ...data.ask, rounds: data.ask.helped, well: data.ask.helped >= roundsAsked(data.ask) } : null;
    this.keeping = Promise.resolve();
  }

  override create(): void {
    const { keyboard, pieces, profiles } = contextOf(this);
    this.picked = null;
    this.askedAgain = false;
    this.pay = this.exercisePay();
    this.tunes = transposeTunes(tunePieces(pieces.all()), profiles.learningRecords, profiles.learnSettings);
    // back from Settings with the character already well, or no tune to play: nothing more to ask here
    if (this.ask?.well || !this.newRound()) {
      this.leave();
      return;
    }
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave());
    const twice = new SentTwice();
    const unsubscribe = keyboard.onNote((event) => {
      // told here, before a judge: a judge made again within a round, or a press none hears, would not remember it
      if (!this.scene.isActive() || twice.again(event)) return;
      if (this.phase === 'play') this.playKey(event);
    });
    // after `playKey`, so the key that goes on is none of the next round's; the last answer's own key cuts nothing off
    goOnByKey(this, () => (this.phase === 'over' ? { atEnd: true, press: () => this.next() } : null));
    this.events.once('shutdown', () => {
      unsubscribe();
      this.logLeft();
      this.listenAlong?.stop();
      this.listenAlong = null;
      this.session?.destroy();
      this.session = null;
    });
    super.create();
  }

  /** The keys as the staff's judge hears them. */
  protected readonly judgeKeys: KeyboardInput = { ...NO_KEYS, onNote: (listener) => { this.toJudge = listener; return () => { if (this.toJudge === listener) this.toJudge = null; }; } };

  /** A key while notes are missing. One played along with what sounds first is no wrong answer: it only ends the listening. */
  private playKey(event: NoteEvent): void {
    if (event.kind === 'on' && event.velocity > 0 && !this.heard) {
      this.heard = true;
      if (this.listensFirst || !this.isRight(event.midi)) {
        this.stopSound(event.midi);
        this.remind();
        return;
      }
    }
    if (this.isGiven?.(event.midi)) {
      if (event.kind === 'on' && event.velocity > 0) this.keyHeard(event.midi);
      return;
    }
    this.beforeJudged?.(event);
    this.toJudge?.(event);
    this.afterJudged?.(event);
  }

  /** The colour the character who asks wants the tune in; undefined from the stand. */
  protected get wish(): number | undefined {
    return this.ask?.wish;
  }

  /** The band's tune of the musician who asks, and how many of its rounds were counted; null for any other rounds. */
  protected get askedBand(): { readonly tune: string; readonly rounds: number } | null {
    return this.ask?.band === undefined ? null : { tune: this.ask.band, rounds: this.ask.rounds };
  }

  /** Back from Settings the character's help stands where it stood. */
  protected override settingsReturnData(): object | undefined {
    const { ask } = this;
    return ask ? { ask: { ...ask, helped: ask.rounds } } : super.settingsReturnData();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  /** The next round of the step now; false when no tune serves any step (a build with no pieces). */
  private newRound(): boolean {
    const { profiles } = contextOf(this), { progress } = this, { steps } = this.kind;
    this.logLeft();
    this.rounds += 1;
    // from the stand a step known on an earlier day comes back for the visit's first round, if it still holds XP
    const due = this.ask || this.picked || this.askedAgain ? null : profiles.stepToAskAgain(this.kind.pay, progress.cleared);
    this.askedAgain = true;
    const ids = steps.map((s) => s.id), now = this.picked?.id ?? stepNow(ids, progress);
    const who = { level: profiles.progress.level.level, inHand: profiles.chosenInHand ?? null, last: progress.last };
    for (const { step: id, again } of stepsToTry(ids, now, { due, asked: this.ask !== null })) {
      const step = steps.find((s) => s.id === id)!;
      const round = this.makeRound(this.tunes, who, step, `${Date.now().toString(36)}-${this.rounds}`);
      if (!round) continue;
      this.step = step;
      this.again = again;
      this.start(round);
      return true;
    }
    return false;
  }

  private start(round: Round): void {
    this.listenAlong?.stop();
    this.round = round;
    this.phase = 'play';
    this.heard = false;
    this.put = 0;
    this.missed = new Set();
    this.miss = null;
    this.wrongKeys = 0;
    this.ended = null;
    this.startedMs = this.playNow();
    this.heardTimes = 0;
    this.slipped = new Set();
    this.showRound();
    this.total = this.missing.length;
    this.reminded = 0;
    // what is asked sounds first, so it is a tune and not keys; a key ends it
    this.hearSoon(LISTEN_AFTER_MS);
  }

  /** What is asked sounds after a moment, unless a key comes first. */
  private hearSoon(afterMs: number): void {
    this.hearAgain?.remove();
    this.hearAgain = this.time.delayedCall(afterMs, () => { if (this.phase === 'play' && !this.listenAlong?.isPlaying) this.playLine('asked'); });
  }

  /** Nothing sounds and no key comes: what is asked again, a few times. */
  private remind(afterMs: number = REMIND.afterMs): void {
    if (this.phase !== 'play' || this.silent || this.reminded >= REMIND.times) return;
    this.reminded += 1;
    this.hearSoon(afterMs);
  }

  /** A key for the note asked now: the right one writes it; a wrong one stands in its place with the sign of what it missed. */
  protected answered(event: NoteJudged): void {
    if (event.verdict === 'correct') {
      this.put += 1;
      this.miss = null;
    } else {
      const before = this.counts(), note = this.meantFor?.(event) ?? this.missing[0]!, mark = this.missOf(event.midi, note);
      this.missed.add(note);
      this.slipped.add(this.placeInRound(note));
      this.wrongKeys += 1;
      this.miss = this.inTime ? null : mark && { mark, note };
      this.keepMiss(before);
    }
    if (!this.inTime) this.keyHeard(event.midi, event.verdict === 'correct' ? undefined : this.againAfterMissMs);
  }

  /** A key ends what sounds, and what is asked sounds again after a while. */
  private keyHeard(midi: number, againAfterMs?: number): void {
    this.stopSound(midi);
    this.reminded = 0;
    this.remind(againAfterMs);
  }

  /** A note went wrong in a round that counted `before`: if it does not now, leaving the round does not save the row. */
  protected keepMiss(before: boolean): void {
    if (before && !this.counts() && !this.again) void this.keep(afterStepMiss(this.progress));
  }

  /** Nothing sounds or will sound by itself while the round runs on the clock, but the key `keep`. */
  protected hush(keep: number): void {
    this.hearAgain?.remove();
    this.miss = null;
    this.stopSound(keep);
  }

  /** Every note is there: the round is counted, kept and paid, and the whole tune sounds. */
  protected finish(): void {
    const { round, step, progress } = this, counted = this.counts();
    // a step asked again leaves the row of the step now as it is
    const next = this.again ? { ...progress, rounds: progress.rounds + 1, last: roundKey(round) } : afterStepRound(progress, step.id, counted, roundKey(round), this.kind.row());
    // a step picked by hand is played until its row is whole, then the next one not cleared comes
    if (counted && next.row === 0) this.picked = null;
    void this.keep(next);
    const { profiles } = contextOf(this), before = profiles.progress;
    // the step is what pays, and its record tells on which days it was known (ft_0_10.AC17)
    const item = this.stepItem;
    const xp = this.pay(item, stepAnswer(counted, this.wrongKeys, this.again));
    void profiles.keepAnswers([{ item, firstTry: counted }], false);
    this.ended = { row: !counted ? 0 : this.again ? 1 : rowToward(progress, step.id) + 1, xp, rose: this.risen(before) ?? [] };
    this.logRound({ counted, xp: this.ended.xp });
    this.keepHelp(counted);
    this.phase = 'over';
    this.heard = false;
    this.session?.stop();
    this.redraw();
    this.time.delayedCall(WHOLE_AFTER_MS, () => { if (this.phase === 'over' && this.round === round) this.playLine('whole'); });
  }

  /** What the round's step is paid and recorded by: `steady:halves`. */
  private get stepItem(): string {
    return `${this.kind.pay}:${this.step.id}`;
  }

  /** What the round asked, beside its piece and step: its first bar; a trainer that moves the tune says how far. */
  protected get what(): string {
    return String(this.round.bars.from);
  }

  /** The place of the missing note `note` among the round's, the same all through it; a staff made again with fewer missing numbers its notes anew. */
  protected placeInRound(note: number): number {
    return note;
  }

  /** What was answered so far, for the round log. */
  protected answers(): Pick<KeptRound, 'of' | 'right' | 'spread'> {
    return roundAnswers(this.total, this.missing.map((note) => this.placeInRound(note)), this.slipped);
  }

  /** A round left with something answered already is kept as left; one only looked at is none. */
  private logLeft(): void {
    if (this.phase !== 'play' || this.put + this.slipped.size === 0) return;
    this.logRound({ counted: false, left: true });
    // told once: the scene is one object for every visit
    this.phase = 'over';
  }

  /** Keep the round for real play to be held against the trainer's numbers (core_24 rule 6). */
  private logRound(end: { readonly counted: boolean; readonly xp?: number; readonly left?: true }): void {
    void contextOf(this).profiles.logRound({
      kind: this.kind.pay, step: this.step.id, piece: this.round.piece, asked: this.what, ...this.answers(), wrong: this.wrongKeys,
      ms: Math.round(this.playNow() - this.startedMs), ...(this.heardTimes > 1 ? { heard: this.heardTimes - 1 } : {}), ...(this.ask ? { by: this.ask.character } : {}), ...end,
    });
  }

  /** A counted round helps the character who asked; the last one makes it well. Kept in the player's world at once. */
  private keepHelp(counted: boolean): void {
    const { ask } = this;
    if (!ask || !counted || ask.well) return;
    ask.rounds += 1;
    ask.well = ask.rounds >= roundsAsked(ask);
    const { profiles } = contextOf(this), player = profiles.profile.id;
    const keep = async (): Promise<void> => {
      const world = await profiles.worldOf(player);
      // a save that cannot be read is never written over
      if (!world) return;
      const next = isBandPicture(ask.picture) ? askedRound(world, ask.character, ask.day) : helpRound(world, ask.character, counted, ask.day, ask.picture);
      await this.watchSave(`world:${player}`, profiles.saveWorld(player, next));
    };
    this.keeping = this.keeping.then(keep);
  }

  private next(): void {
    if (this.ask?.well) this.leave();
    else if (this.newRound()) this.redraw();
    else this.leave();
  }

  /** What is asked, or the whole tune, from its first bar. */
  private playLine(which: 'asked' | 'whole', anew = false): void {
    const { piano, musicians, clock } = contextOf(this).audio;
    this.sounds = which;
    this.hearAgain?.remove();
    // the piano speaks for an instrument whose recordings have not come yet
    const on = this.voice !== null && musicians.has(this.voice) ? this.voice : null;
    if (which === 'asked' && !anew) this.heardTimes += 1;
    if (this.playedOn !== on) this.listenAlong = null;
    this.playedOn = on;
    this.listenAlong ??= new ListenAlong(on === null ? piano : musicianKeys(musicians, on), clock);
    this.listenAlong.start(this.chartOf(which), this.percent, () => { this.heard = true; this.stopSound(); this.remind(); });
    this.redraw();
  }

  /** Silence what sounds, but for the key `keep` the student has just struck. */
  private stopSound(keep?: number): void {
    if (this.listenAlong?.isPlaying) this.heard = true;
    this.listenAlong?.stop(keep);
    this.redraw();
  }

  /** The notes light up where they stand as they sound. */
  override update(): void {
    const lit = this.listenAlong?.changed();
    if (!lit) return;
    this.session?.staffView?.setCursor(lit.length > 0 ? lit.map((i) => this.placeOf(this.sounds, i)) : null);
    this.sounded?.(this.sounds, lit);
  }

  protected draw(): void {
    this.sky();
    const { session, missing } = this;
    if (!session) return;
    this.drawCount();
    const { scale } = this.px;
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels } = contextOf(this).profiles;
    // as many bars to every line, so lines stand one over the other, bar under bar
    session.drawStaff({ top: this.mainTop + STAFF_TOP * scale, width: this.scale.width, height: Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale) }, {
      staffSettings: { lines: 'all', barsPerLine: this.lineBars }, staffGap, noteNaming, barNumberSettings, chordLabels, aligned: true,
      // a helper drawn where a note is missing would tell it
      durationHelp: missing.length > 0 && this.emptyPlaces ? DEFAULT_DURATION_HELP : durationHelp,
    });
    const view = session.staffView;
    const { unseen } = this, read = this.askedNow.filter((i) => !unseen.includes(i));
    view?.setHidden(unseen);
    // an empty place has its own mark
    view?.setCursor(read.length === 0 || this.listening ? null : read);
    this.listenAlong?.relight();
    this.drawMarks(this.overStaff().setName('roundMarks'));
  }

  /** The step and the row toward clearing it, or for a character what ails it and the rounds that helped; after a round its XP. */
  private drawCount(): void {
    const { width } = this.px, { ask } = this, { steps, row: need } = this.kind;
    // a character's ailment shows its own picture and count, not the exercise's pot
    this.drawPot(ask ? null : stepWorth(this.stepItem));
    const sign = this.stepSign ? ['  ', this.stepSign] : [];
    // a step that comes back says so, or it would look like steps lost
    const back = this.again ? [TOOL_ICONS.repeat, ' '] : [];
    const step = ask
      ? this.markLine(width / 2 - 24, COUNT_Y, [{ fine: ailmentPicture(ask.picture, ask.well || ask.pleasure) }, ...sign])
      : this.markLine(width / 2 - 24, COUNT_Y, [...back, TOOL_ICONS.steps, displayText(t('sight.count', { n: steps.indexOf(this.step) + 1, of: steps.length })), ...sign], C.white);
    const row = ask ? slipRow(ask.rounds, roundsAsked(ask), TICK) : slipRow(this.ended?.row ?? (this.again ? 0 : rowToward(this.progress, this.step.id)), this.again ? 1 : need(), TICK);
    const x = step.x + step.width + 6;
    this.root.add(new SharpImage(this, x, COUNT_Y, row, new Map(), this.root.scaleX).setName('questRow'));
    this.takeTop(x, row.width);
    const { ended, tally } = this;
    if (ended && (ended.xp > 0 || tally)) {
      const came = tally ? [displayText(shareMark(tally.right, tally.of, this.counts(), tally.need)), ...(ended.xp > 0 ? ['  '] : [])] : [];
      const paid = [...came, ...(ended.xp > 0 ? [displayText(t('sight.xp', { xp: ended.xp }))] : []), ...ended.rose];
      this.markLine(x + row.width + 10 + this.markWidth(paid) / 2, COUNT_Y, paid, C.white);
    }
  }

  /** What is asked sounds, or is about to. */
  protected get listening(): boolean {
    return !this.heard || this.listenAlong?.isPlaying === true;
  }

  /** The empty places; once it is the student's turn, those asked now in blue, the first with its `?`, or with what the last key missed over its own; and at the end a tick where every note came, counted or not. */
  private drawMarks(layer: Phaser.GameObjects.Container): void {
    const { layout } = this.session!, { scale } = this.px, { missing } = this;
    if (!layout) return;
    const image = (x: number, y: number, icon: SharpIcon, name: string) => { layer.add(new SharpImage(this, x, y, icon, new Map(), this.root.scaleX).setName(name)); };
    this.drawUnder?.(layer, image);
    const { listening } = this;
    if (this.phase === 'over' && this.allCame) for (const slot of gapSlots(layout, [this.lastPlace])) image((slot.x + slot.w / 2) / scale - MARK / 2, STAFF_TOP + (this.tickFoot?.() ?? slot.y) / scale - MARK - 1, slipMark('tick', MARK), 'roundMark:tick');
    const now = this.askedNow, marked = this.miss?.note ?? now[0];
    // on the clock the staff's own playhead shows where the tune is
    if (!this.inTime) gapSlots(layout, missing).forEach((slot, i) => {
      const next = now.includes(slot.note) && !listening;
      // a note that stands is read: its mark is clear of it
      const top = this.emptyPlaces ? slot.y : Math.min(slot.y, ...layout.notes.filter((n) => n.index === slot.note).flatMap((n) => [n.y - layout.staffSpace, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]));
      const x = slot.x / scale, y = STAFF_TOP + top / scale, w = slot.w / scale, h = slot.h / scale;
      if (this.emptyPlaces) image(x, y, gapSlot(w, h, { next, lit: false }), `gap:${this.put + i}${next ? ':next' : ''}`);
      const told = this.told?.(slot.note), over = (icon: SharpIcon, name: string) => { image(x + (w - MARK) / 2, y - MARK - 1, icon, name); };
      if (slot.note === marked && this.miss) over(missMark(this.miss.mark, MARK), `roundMark:${this.miss.mark.miss}`);
      else if (told) over(told, 'sign');
      else if (slot.note === marked && next) over(slipMark('ask', MARK), 'roundMark:ask');
    });
  }

  protected override stripActions(): ToolbarItem[] {
    const listening = this.listenAlong?.isPlaying === true, over = this.phase === 'over', { steps: all } = this.kind;
    const now = all.indexOf(this.step) + 1;
    const pick = (step: Step) => {
      // the step already open: a stray click keeps the round begun
      if (step === this.step && !over) return;
      this.picked = step;
      this.next();
    };
    const steps: ToolbarItem = {
      label: displayText(t('transpose.stepTip')), value: String(now), icon: TOOL_ICONS.steps, tooltip: t('transpose.stepTip'), onClick: () => undefined, wheel: false,
      menu: { items: () => all.map((step, i) => ({ label: String(i + 1), active: step === this.step, tooltip: t('transpose.stepTip'), onPick: () => pick(step) })), cell: STEP_CELL, columns: all.length },
    };
    const label = t(listening ? 'slip.stop' : over ? this.kind.whole : this.kind.asked);
    const listen: ToolbarItem = { label: displayText(label), icon: listening ? TOOL_ICONS.stop : ICONS.ear, iconOnly: true, tooltip: label, disabled: this.inTime || (this.silent && !over && !this.readAgain), onClick: () => this.listenPressed(over) };
    const next: ToolbarItem = { label: displayText(t('slip.next')), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('slip.next'), disabled: !over, main: true, goesOn: true, onClick: () => this.next() };
    // a character asks at the student's own step
    const speed = exampleSpeedItem(this, () => {
      // what sounds begins again at the new speed
      if (this.listenAlong?.isPlaying) this.playLine(this.sounds, true);
      else this.redraw();
    }, this.ownTempo);
    return this.ask ? [listen, speed, next] : [steps, listen, speed, next];
  }

  private listenPressed(over: boolean): void {
    if (this.listenAlong?.isPlaying) return this.stopSound();
    if (this.silent && !over) this.readAgain?.();
    this.playLine(over ? 'whole' : 'asked');
  }

  /** Back to the stand; or, once the help is kept, to the character who asked. */
  private leave(): void {
    const { ask } = this;
    if (!ask) {
      startScene(this, 'profile');
      return;
    }
    void this.keeping.then(() => {
      if (!isLeaving(this)) startScene(this, ask.scene, !ask.well ? undefined : ask.band === undefined ? { helped: ask.character } : { band: { character: ask.character } });
    });
  }
}
