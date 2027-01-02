import type Phaser from 'phaser';
import type { Touch } from '../../core/band/playing';
import { breathsOf } from '../../core/band/playing';
import { chordText } from '../../core/backing/chordNames';
import type { PhraseContent } from '../../core/backing/phrase';
import { TRADE_BARS } from '../../core/backing/phrase';
import { roundOf, type Lead } from '../../core/backing/round';
import { emptyTurn, Trade, type TradeTurn } from '../../core/backing/trade';
import { guitarOf, type PlayedBar } from '../../core/backing/track';
import type { Chart } from '../../core/chart';
import { MS_PER_SECOND } from '../../core/chart';
import { beatQuarters, PPQ, pulseTicks, pulsesPerBar, ticksPerBar } from '../../core/chart/time';
import { chordInKey } from '../../core/backing/degree';
import type { TakeGrid } from '../../core/editor/recordTake';
import { placeChords } from '../../core/layout/chordLine';
import { playheadAt } from '../../core/layout/playhead';
import type { Rect } from '../../core/layout/rect';
import type { StaffLayout } from '../../core/layout/staffTypes';
import type { Ring } from '../../core/layout/lastWordPlan';
import { tradePlan, type TradePlan } from '../../core/layout/tradePlan';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import { canSolo } from '../../core/solo/saxLead';
import { answerLine, answersOver, TRADING, TRADING_BARS, type AnswerLine, type TradeSong } from '../../core/trading';
import { endKey, FORM_RULES, formHeld, formOf, formSong, landsAfter, writtenEnd, type FormKey, type FormSlip, type FormSong, type FormState } from '../../core/trading/form';
import type { GameAudio } from '../../io/audio';
import { BackingPlayer } from '../backing/BackingPlayer';
import { BandPlayer } from '../band/BandPlayer';
import { C, PALETTE } from '../ui/pixel/palette';
import type { StaffView } from '../ui/staff/StaffView';
import { STUDENT_INK, VISITOR_INK } from './exchangeView';
import { AHEAD_MS, LEAD_MS, SheetGame, TICK_MS, type SheetInput } from './sheetGame';

/** The notes of the chords the student may play over: there to be read, faint beside what is played. */
const HINT_INK = 0x9c8660;
/** What stands in the ring of an answer that did not keep the form. */
const LACK_INK = 0xf6e7bd;
/** The last note of an answer that is none of the chord's: a colour neither side writes in, and never red. */
const OFF_INK = PALETTE[C.orange]!;
/** The chords' notes in the last bar where the form is asked: an answer ends on one of them, and its ring turns gold. */
const HOME_INK = PALETTE[C.goldDark]!;
const COUNT_INK = `#${STUDENT_INK.toString(16).padStart(6, '0')}`;
/** The count before the student's bars, in staff spaces: it is read while the eye is on the line above. */
const COUNT_SIZE = 3;
/** Where the student is in their bars: a line over the staff, light enough to read the notes through. */
const NOW = { width: 6, alpha: 0.35 } as const;
/** The last chord is held so many beats, then the page lies there to be read; a press goes on, or a key after the student has played nothing for a while. */
const CLOSE_BEATS = 4;
const END_MS = 12_000;
const QUIET_MS = 1000;
/** How loud the last chord and its bass are, and the character's last note (0 to 1). */
const CLOSE = { chord: 60, level: 0.6 } as const;

export interface TradeInput extends SheetInput {
  readonly song: TradeSong;
  /** What the character's bars are made of when it answers, and the shortest note the student's are written in. */
  readonly phrases: { readonly content: PhraseContent; readonly grid: TakeGrid };
  readonly seed: string;
  readonly instrument: VoiceInstrument;
  readonly touch: Touch | undefined;
  /** The student is asked to keep the form (ft_1_83 rule 1): each ring says whether an answer did. */
  readonly form?: true;
  readonly audio: Pick<GameAudio, 'band' | 'musicians'>;
  /** One line of four bars in its rectangle, with room for the chords' names over it. */
  readonly line: (chart: Chart, rect: Rect) => { view: StaffView; layout: StaffLayout };
}

export interface TradeHandlers {
  /** The character plays (true) or listens (false). */
  playing(on: boolean): void;
  /** It is over, or was left (`over` false): whether the form was held to the end; null where it was not asked, or the trade was left before that. */
  ended(held: boolean | null, over: boolean): void;
}

type Phase = 'ready' | 'trade' | 'over';
interface Line { readonly view: StaffView; readonly layout: StaffLayout; readonly chart: Chart; readonly key: string }

/**
 * Bars traded with a character over the scene (ft_1_93): its four bars on the upper line, the student's on the lower one,
 * written as they are played. The chords go on under both; in the bars ahead of the student stand the notes of each chord.
 * Nothing is judged and nobody waits. The rules are in `core/trading` and `core/backing/trade.ts`; this plays, listens and draws.
 */
export class TradeView extends SheetGame {
  private phase: Phase = 'ready';
  private readonly trade: Trade;
  private readonly player: BackingPlayer;
  /** The character's bars, breath by breath a little ahead of their time, so that they stay with the band when the game is held up. */
  private readonly voice: BandPlayer;
  private readonly plan: TradePlan;
  /** Every key of the student since it began, where the form is asked, and how each answer kept it. */
  private readonly keys: FormKey[] = [];
  private readonly played: boolean[] = Array.from({ length: TRADING.answers }, () => false);
  private lines: { game: Line | null; answer: Line | null } = { game: null, answer: null };
  private at = -1;
  private bars = TRADING_BARS;
  private count: number | null = null;
  private sounds: boolean | null = null;
  private stopKeys: (() => void) | null = null;
  /** Over, and the last chord too: from now on a press or a key goes on. */
  private closed = false;
  /** The beat after the end is over, on which the last answer may still land where the form is asked. */
  private landed = false;
  private lastKeyMs = -Infinity;
  private nowMark: Phaser.GameObjects.Graphics | null = null;
  private ringsKey = '';
  private rings: Phaser.GameObjects.Graphics | null = null;
  private pennant: Phaser.GameObjects.Graphics | null = null;

  private constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly input: TradeInput, private readonly handlers: TradeHandlers) {
    super(scene, layer, input);
    const { audio: { band }, devices: { clock } } = input;
    this.trade = this.newTrade();
    this.trade.alternates = true;
    // the student's own keys may sound on the piano itself; the band stays on the computer, where the character is heard
    this.player = new BackingPlayer({ ...band.guitars, piano: band.piano, bass: band.bass, sax: band.sax, taps: band.taps }, clock);
    const { musicians } = input.audio;
    this.voice = new BandPlayer({
      give: (what, startMs) => { if ('notes' in what) musicians.play(what.instrument, what.notes, startMs); },
      silence: () => musicians.stop(),
    }, clock);
    this.plan = tradePlan(input.area, TRADING.answers);
  }

  /** A saxophone speaks in riffs where the song swings. */
  private newTrade(): Trade {
    const { song, phrases, seed, instrument } = this.input;
    return new Trade(phrases.content, seed, phrases.grid, song.tune, instrument === 'saxophone' && canSolo(song.track));
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: TradeInput, handlers: TradeHandlers): TradeView {
    const view = new TradeView(scene, layer, input, handlers);
    const { musicians, band } = input.audio;
    void Promise.all([musicians.load(input.instrument), band.load(guitarOf(input.song.track))]);
    view.getReady();
    return view;
  }

  /** What it shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; bar: number; turn: TradeTurn['who'] | null; answers: readonly boolean[]; hints: number; written: number; chords: readonly string[]; endMs: number; form: readonly FormState[] | null } {
    const { answer } = this.lines;
    const hints = this.shown?.hints.length ?? 0;
    return {
      phase: this.phase, bar: this.at, turn: this.phase === 'trade' && this.at >= 0 ? this.trade.now(this.at).turn : null, answers: [...this.played],
      hints, written: (answer?.chart.notes.length ?? 0) - hints, chords: answer?.view.chordLineShown ?? [], endMs: this.player.endMs, form: this.input.form ? this.form : null,
    };
  }
  private shown: AnswerLine | null = null;

  /** Nothing is asked of the student key by key. */
  get studentPhrase(): Chart | null {
    return null;
  }

  press(): void {
    if (this.phase === 'ready') this.begin();
    else if (this.closed) this.finish();
  }

  /** The page lies there to be read, and a key goes on. */
  get atEnd(): boolean {
    return this.closed;
  }

  /** The tests: the student's turn that comes is the last. */
  override endPhrase(): void {
    this.bars = (Math.floor(Math.max(0, this.at) / (2 * TRADE_BARS)) + 1) * 2 * TRADE_BARS;
    this.player.endAt(this.bars);
  }

  leave(): void {
    this.finish();
  }

  // free playing is never taken for bashing, so nothing holds a trade
  hold(): void {}
  goOn(): void {}

  protected override halt(): void {
    super.halt();
    this.stopKeys?.();
    this.stopKeys = null;
    this.voice?.stop();
    this.player?.stop();
    this.input?.audio.musicians.stop();
  }

  override clear(): void {
    super.clear();
    for (const line of [this.lines.game, this.lines.answer]) line?.view.destroy();
    this.lines = { game: null, answer: null };
    this.rings = this.nowMark = this.pennant = null;
    this.ringsKey = '';
    // a scene drawn anew has its people idle
    this.sounds = null;
  }

  /** The chords are there to be read for as long as the student likes; any key, or a press, begins. */
  private getReady(): void {
    this.stopKeys = this.keyboard.onNote((event) => {
      const on = event.kind === 'on' && event.velocity > 0;
      const quiet = event.timeMs - this.lastKeyMs;
      if (on) this.lastKeyMs = event.timeMs;
      const after = this.bars + (event.timeMs - this.player.endMs) / this.barMs;
      if (on && this.phase === 'over' && landsAfter(after, this.bars, this.song.beats)) this.keys.push({ midi: event.midi, at: after });
      // who plays on past the end keeps the page
      if (this.phase !== 'trade') return on && (this.phase === 'ready' || quiet >= QUIET_MS) ? this.press() : undefined;
      const at = this.player.barOf(event.timeMs);
      if (at === null) return;
      if (!on) return this.trade.release(event.midi, at);
      this.trade.press(event.midi, at);
      if (landsAfter(at, this.bars, this.song.beats)) this.keys.push({ midi: event.midi, at });
    });
    this.draw();
  }

  private get barMs(): number {
    return this.player.msOf(1) - this.player.msOf(0);
  }

  private begin(): void {
    const { song: { track }, devices: { clock, metronome } } = this.input;
    this.phase = 'trade';
    const round = roundOf(track, null, this.lead);
    const beats = pulsesPerBar(track.meter), startAtMs = clock.nowMs() + LEAD_MS;
    metronome.start({ bpm: track.bpm, beatsPerBar: beats, beatQuarters: beatQuarters(track.meter, PPQ), startAtMs, beats, onComputer: true });
    this.player.start(round, startAtMs + round.barMs, 0, this.bars);
    this.draw();
    this.ticker = this.scene.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.goOnPlaying() });
  }

  /** Asked bar by bar by the band; the character plays a whole turn of its own at once, for its breaths lie over the bar lines. */
  private readonly lead: Lead = {
    notesAt: (bar, place, round) => {
      this.trade.notesAt(bar, place, round);
      if (bar % (2 * TRADE_BARS) === 0) this.say(this.trade.now(bar).game!);
      return [];
    },
  };

  private say(turn: TradeTurn): void {
    const { instrument, touch } = this.input, { player } = this, chart = this.trade.written(turn), full = ticksPerBar(turn.track.meter, PPQ);
    const breaths = breathsOf(turn.track.swing ? { ...chart, swing: true } : chart, instrument, (100 * turn.track.bpm) / chart.tempoMap[0]!.bpm, undefined, touch);
    this.voice.play(breaths, { evenTimeOfTick: (tick) => player.msOf(turn.from + tick / full), get endMs() { return player.msOf(turn.from + TRADE_BARS); } }, false);
  }

  private goOnPlaying(): void {
    if (this.phase !== 'trade' || this.done) return;
    const now = this.input.devices.clock.nowMs();
    const at = this.player.barOf(now);
    if (at === null) return;
    // a moment ahead, so that the last chord is on the beat
    if (this.player.endMs - now <= AHEAD_MS) return this.close(this.player.endMs);
    this.at = at;
    this.show();
  }

  /** The last chord, home, with the character on its note; the page stays to be read. */
  private close(atMs: number): void {
    const { song: { track }, audio: { band, musicians }, instrument } = this.input;
    const { tones } = chordInKey(track, this.trade.now(this.bars - 1).player!.then), beatMs = (60_000 / track.bpm) * beatQuarters(track.meter, PPQ), endMs = atMs + CLOSE_BEATS * beatMs;
    const chord = tones.map((pc) => 48 + pc);
    for (const [instrumentOf, midi] of [[band.bass, 36 + tones[0]!], ...chord.map((m) => [band.piano, m] as const)] as const) {
      instrumentOf.noteOn(midi, CLOSE.chord, atMs);
      instrumentOf.noteOff(midi, endMs);
    }
    const root = 72 + tones[0]!;
    musicians.play(instrument, [{ at: 0, length: (CLOSE_BEATS * beatMs) / MS_PER_SECOND, midi: root > 79 ? root - 12 : root, level: CLOSE.level, slur: false, slide: 0 }], atMs);
    this.ticker?.remove();
    this.ticker = null;
    this.at = this.bars;
    this.phase = 'over';
    this.show();
    // the ring of the last answer fills once the beat it may land on is over
    const landMs = FORM_RULES.lands * beatMs;
    this.after(atMs - this.input.devices.clock.nowMs() + landMs, () => {
      this.landed = true;
      this.show();
      this.after(CLOSE_BEATS * beatMs - landMs, () => {
        this.tell(false);
        this.closed = true;
        this.showGoOn();
        this.after(END_MS, () => this.finish());
      });
    });
  }

  private tell(on: boolean): void {
    if (on === this.sounds) return;
    this.sounds = on;
    this.handlers.playing(on);
  }

  private finish(): void {
    if (this.done) return;
    this.done = this.landed = true;
    this.halt();
    this.clear();
    this.tell(false);
    const over = this.phase === 'over';
    this.handlers.ended(this.input.form && over ? formHeld(this.form.slice(0, this.bars / (2 * TRADE_BARS))) : null, over);
  }

  protected draw(): void {
    this.clear();
    if (this.done) return;
    this.catchPresses();
    this.show();
    // the rings stand from the start where they say how it goes
    if (this.phase === 'ready') this.art.goSign('tradeReady', this.input.form ? this.besideRings : this.plan.sheet.x + this.plan.sheet.w / 2, this.plan.rings[0]!);
    this.showGoOn();
  }

  /** The page may go: the sign beside the rings, once the last chord is over. */
  private showGoOn(): void {
    if (this.closed) this.art.goSign('tradeGoOn', this.besideRings, this.plan.rings.at(-1)!);
  }

  private get besideRings(): number {
    const last = this.plan.rings.at(-1)!;
    return last.x + 6 * last.r;
  }

  /** The two lines, the place in the one that sounds, and the count before the student's bars. */
  private show(): void {
    const { trade, at, phase, input: { song: { track } } } = this;
    const now = trade.now(at), mine = phase === 'trade' && now.turn === 'player';
    if (phase === 'trade') this.tell(at >= 0 && now.turn === 'game');
    this.drawGame(now.game, mine);
    this.shown = answerLine(trade, track, phase === 'ready' ? 0 : at, this.bars);
    this.drawAnswer(this.shown, mine);
    if (this.shown.chart.notes.length > this.shown.hints.length) this.played[Math.floor(this.shown.turn.from / (2 * TRADE_BARS))] = true;
    this.markNow(mine ? trade.tickOf(this.shown.turn, at) : null);
    // the character's line greys as it is passed; the student's keeps the ink of what was just played, and the chords' notes begin where they are
    const { game } = this.lines;
    if (game) game.view.setPlayhead(phase === 'trade' && at >= 0 && !mine && now.game ? playheadAt(game.layout, game.chart, Math.max(0, trade.tickOf(now.game, at))) : null);
    const beats = pulsesPerBar(track.meter);
    // counted up to the first beat: the character's own in the bar of clicks, then the student's in the bar before theirs
    const first = at < 0 && phase === 'trade' ? beats - Math.ceil(-at * beats) + 1 : null, next = now.countIn && phase === 'trade' ? beats - now.countIn.left + 1 : null;
    this.showCount(first, next);
    if (phase !== 'ready' || this.input.form) this.drawRings();
  }

  /** Where the student is in their bars, and so which chord sounds; what they played keeps its ink. */
  private markNow(tick: number | null): void {
    const line = this.lines.answer;
    this.nowMark ??= this.art.sharp('tradeNow');
    this.nowMark.clear();
    if (tick === null || !line) return;
    const { x, y1, y2 } = playheadAt(line.layout, line.chart, Math.max(0, tick)), { answer } = this.plan;
    this.nowMark.fillStyle(STUDENT_INK, NOW.alpha).fillRect(answer.x + x - NOW.width / 2, answer.y + y1, NOW.width, y2 - y1);
  }

  private showCount(first: number | null, next: number | null): void {
    const key = first ?? (next === null ? null : 10 + next);
    if (key === this.count) return;
    this.count = key;
    const blank = first === null || first < 1 ? null : first;
    this.lines.game?.view.setCountIn(blank, undefined, COUNT_SIZE);
    this.lines.answer?.view.setCountIn(next, COUNT_INK, COUNT_SIZE);
  }

  private drawGame(turn: TradeTurn | null, faint: boolean): void {
    // before the first note its line shows the tune it begins with
    const chart = turn ? this.trade.written(turn) : this.opening;
    this.lines.game = this.line(this.lines.game, chart, this.plan.game, faint, turn?.bars ?? emptyTurn(this.input.song.track, 0, 0).bars, () => new Map(chart.notes.map((_, i) => [i, VISITOR_INK])));
  }
  private openingChart: Chart | null = null;
  /** The tune's first four bars, as the trade will play them. */
  private get opening(): Chart {
    if (!this.openingChart) {
      const { song } = this.input, first = this.newTrade();
      first.notesAt(0, 0, roundOf(song.track));
      this.openingChart = first.written(first.now(0).game!);
    }
    return this.openingChart;
  }

  private drawAnswer({ turn, chart, hints }: AnswerLine, mine: boolean): void {
    const own = new Set(hints), last = this.input.form ? this.offNote(turn, chart, hints.length) : -1;
    this.lines.answer = this.line(this.lines.answer, chart, this.plan.answer, !mine && hints.length === 0 && this.phase === 'trade', turn.bars, () => new Map(chart.notes.map((_, i) => [i, own.has(i) ? (this.input.form && chart.notes[i]!.bar === TRADE_BARS - 1 ? HOME_INK : HINT_INK) : i === last ? OFF_INK : STUDENT_INK])), last);
  }

  /** The written note an answer ended on that is none of the chord's; none (-1) where it ended on a key this line does not hold. */
  private offNote(turn: TradeTurn, chart: Chart, hints: number): number {
    const answer = Math.floor(turn.from / (2 * TRADE_BARS));
    if (hints > 0 || this.form[answer] !== 'off') return -1;
    const end = endKey(this.keys, answer, this.song);
    return end ? writtenEnd(chart.notes, end, this.trade.tickOf(turn, end.at), this.trade.gridTicksAt(turn, end.at)) : -1;
  }

  /** A line drawn anew when what stands on it changes. */
  private line(before: Line | null, chart: Chart, room: Rect, faint: boolean, bars: readonly PlayedBar[], inks: () => ReadonlyMap<number, number>, marked = -1): Line {
    const key = `${chart.notes.map((n) => `${n.midi}.${n.tick}.${n.dur}`).join()}|${faint}|${marked}|${bars.map((b) => `${b.turn}.${b.bar}`).join()}`;
    if (before?.key === key) return before;
    before?.view.destroy();
    this.count = null;
    const { view, layout } = this.input.line(chart, room);
    view.setInks(inks());
    view.setChordLine(placeChords(layout, chart, this.names(bars)));
    // a note that is marked stays to be read
    const read = chart.notes[marked]?.bar ?? TRADE_BARS;
    if (faint) view.veil([{ from: 0, to: read - 1 }, { from: read + 1, to: TRADE_BARS - 1 }].filter(({ from, to }) => to >= from), 'dim');
    return { view, layout, chart, key };
  }

  /** What an answer lacked, in its ring: the rest of a whole bar for a first bar left empty, the note itself in its ink for an end off the chord, two bars to pause for playing on. */
  private lacks(g: Phaser.GameObjects.Graphics, { x, y, r }: Ring, slip: FormSlip): void {
    const s = r * 0.65;
    if (slip === 'late') g.fillStyle(LACK_INK, 1).fillRect(x - s * 1.2, y - s * 0.5, 2.4 * s, 2).fillRect(x - s * 0.8, y - s * 0.5, 1.6 * s, s);
    else if (slip === 'off') g.fillStyle(OFF_INK, 1).fillEllipse(x - s * 0.2, y + s * 0.6, 1.4 * s, s).fillRect(x + s * 0.3, y - s * 1.1, 3, 1.7 * s);
    else g.fillStyle(LACK_INK, 1).fillRect(x - s * 0.7, y - s * 0.8, s * 0.5, 1.6 * s).fillRect(x + s * 0.2, y - s * 0.8, s * 0.5, 1.6 * s);
  }

  private names(bars: readonly PlayedBar[]): { tick: number; name: string }[] {
    const { song: { track }, devices: { naming } } = this.input, full = ticksPerBar(track.meter, PPQ), pulse = pulseTicks(track.meter);
    return bars.flatMap(({ chords }, bar) => {
      let tick = bar * full;
      return chords.map(({ chord, beats }) => {
        const named = { tick, name: chordText(track, chord, naming ?? 'B') };
        tick += beats * pulse;
        return named;
      });
    });
  }

  /** How each answer stands to the form by now. */
  private get form(): FormState[] {
    const now = this.phase === 'over' && this.landed ? Infinity : this.at;
    return this.played.map((_, i) => formOf(this.keys, i, now, this.song));
  }
  private get song(): FormSong {
    return (this.formOfSong ??= formSong(this.input.song.track));
  }
  private formOfSong: FormSong | null = null;

  /** A ring for each of the student's turns: filled once something was played in it, for there is nothing else to count; where the form is asked, a coin for an answer that kept it, and in the ring of another what it lacked. */
  private drawRings(): void {
    const over = answersOver(this.at), playing = this.trade.now(this.at).turn === 'player' && this.phase === 'trade', form = this.input.form ? this.form : null, key = [...(form ?? this.played), over, playing, this.phase].join();
    if (key === this.ringsKey) return;
    this.ringsKey = key;
    this.rings?.destroy();
    this.rings = this.art.rings('tradeRings', this.plan.rings, (i) => {
      const is = !form ? (this.played[i] ? 'done' : i < over ? 'spent' : 'open') : form[i] === 'kept' ? 'coin' : form[i] === 'open' ? 'open' : 'spent';
      return { ink: STUDENT_INK, is, now: playing && i === over };
    });
    if (!form) return;
    form.forEach((state, i) => { if (state !== 'open' && state !== 'kept') this.lacks(this.rings!, this.plan.rings[i]!, state); });
    this.pennant ??= this.art.pennant('tradePennant', this.plan.rings[FORM_RULES.need - 1]!);
  }
}
