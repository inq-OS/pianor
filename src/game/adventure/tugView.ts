import type Phaser from 'phaser';
import { playbackLengthMs, playbackNotes, sliceChart, type Chart } from '../../core/chart';
import { playsPlainly, type Plays } from '../../core/voices/playing';
import { advanceTug, leaveTug, startTug, tugPrize, type TugRules, type TugSetup, type TugState } from '../../core/exchange/tug';
import { studentShare, tugFact, tugFactLine, tugNeed, tugSetupOf, tugStaffSpan, tugTurnStaff, turnChartBars, withoutLit, type TugTurnStaff } from '../../core/exchange/tugPlay';
import { TempoMode, WaitMode, type NoteJudged, type NoteProgress, type PieceResult, type PlayState } from '../../core/judge';
import { playedMark } from '../../core/layout/playedMark';
import { awaitedStep, type AwaitedStep } from '../../core/autoplay';
import { clickPlan } from '../../core/transport/practiceSpeed';
import { Transport, clickIntervalMs } from '../../core/transport/transport';
import { BOARD_ROWS } from '../../core/layout/frame';
import { lineSpot } from '../../core/layout/talk';
import type { Rect } from '../../core/layout/rect';
import { ragNudge, ragPlace, risingNotes, TUG, tugBoard, turnNoteBob, turnStrip } from '../../core/layout/tug';
import { taughtMarkOf, type Miss } from '../../core/text/marks';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import { strings, t, type StringKey } from '../../core/text/strings';
import type { MetronomeSound, PianoSound, SongClock } from '../../io/audio';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { markStandIns, phraseMark, tellAwaited } from './awaitedKeys';
import type { ExerciseLight } from '../young/ExerciseLight';
import { awaitedKeys, keyPlanOf, plannedKey, type KeyPlan } from '../../core/piano/standIn';
import { notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { ChartPlayer } from '../preview/ChartPlayer';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { motionAllowed } from '../motion';
import { markChipBitmap, markTipBitmap } from '../ui/pixel/markChip';
import { markTipFor } from '../markTip';
import { spokenLine, spokenPages, talkColour } from '../ui/pixel/talkArt';
import { outlinedNote, RAG_KNOT, TOKEN_SIZE, tugBoardPicture, tugRag, tugStripCell, tugToken } from '../ui/pixel/tugArt';
import type { TalkPlace } from './talkView';
import { NUDGE_MS, overlayCatcher } from './overlayExit';
import { STUDENT_INK, VISITOR_INK, type ExchangeStaff } from './exchangeView';

/** How long the fact after a student's phrase stays before the next turn, and the pause after the character's phrase. */
const FACT_MS = 2500;
/** Half a beat of the student's token pulsing after a wait with no key. */
const PULSE_MS = 400;
const AFTER_PHRASE_MS = 400;
/** The rag's tails lift in the draught every so often, and still when motion is off. */
const RAG_FLAP_MS = 700;
/** How far the character's rising notes drift sideways as they rise, layout cells. */
const RISING_DRIFT = 14;
/** How often the box on the staff follows the character's phrase as it plays. */
const FOLLOW_MS = 40;
/** The box behind the note the character plays: a pale violet, as the exchange's visitor (program-concepts section 3). */
export const CHARACTER_BOX = 0xe8def5;

export interface TugDevices {
  readonly piano: PianoSound;
  readonly clock: SongClock;
  readonly keyboard: KeyboardInput;
  readonly metronome: MetronomeSound;
  /** The player's letter naming, for the notes a wrong key's mark names (d312); B when not given. */
  readonly naming?: NoteNaming;
  /** A young player's key light over the reading turns (ft_1_61 rule 20), `showWait` drawing its ring; made for this tug and stopped with it. Absent: none. */
  readonly light?: (showWait: (fraction: number | null) => void) => ExerciseLight;
}

export interface TugHandlers {
  /** The character plays (true) or listens (false): its figure shows its state. */
  playing(on: boolean): void;
  /** The view is over: the tug won, lost or left (the scene keeps its result), or never started (no outcome). */
  ended(state: TugState): void;
}

/** A key from content, when the catalog has it. */
const knownKey = (key: string): StringKey | null => (key in strings ? (key as StringKey) : null);

/**
 * The tug drawn over a scene (ft_1_21.AC2, AC4 to AC7 on `tug.ts`): the character plays its phrase of the
 * piece (its sound, at the piece's tempo, the figure playing), then the student reads and plays the next on the staff
 * (AC33: the two phrases together, the character's in violet with a box on the note it plays, the student's in blue; level 1
 * Wait mode where the cursor waits on a wrong key, AC34), each note shown right or wrong on the staff as it is played and the
 * rag leaning a little with it (AC35), each student phrase judged by the core, and the fact said over the character's head. The standing stays on screen as one marker. A press during the closing line, or Esc at any time,
 * ends it. The rules are `core/exchange`; this only plays, listens and draws.
 * Levels 2 and 3 (AC6, d100) are Tempo mode at the piece's tempo: a bar is counted in, the character plays its phrase and
 * the student's next phrase starts on the beat after it, with no new count-in; at level 2 the click goes on through both,
 * at level 3 only the count-in is heard. AX-3 provisional: each pair of phrases gets its own count-in after the fact.
 */
export class TugView {
  private state: TugState;
  private readonly player: ChartPlayer;
  private controller: PracticeController | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  /** What the character says now (a fact or its closing line), or nothing. */
  private saying: string | null = null;
  /** The saying is the fact of an exchange (marks on a chip), not the character's closing line. */
  private sayingFact = false;
  /** The one-time tip naming the fact's mark (d312); null with none. */
  private factTip: string | null = null;
  private closing = false;
  /** The page of a long line shown now: a press on the closing line turns to the next before it ends the view. */
  private page = 0;
  /** Who plays now: the character's phrase sounds, or the student's is listened to; null between turns. */
  private playingNow: 'character' | 'student' | null = null;
  /** The student's phrase while it is listened to (the self-playing demo plays it). */
  private listeningTo: Chart | null = null;
  /** The first turn was played (the standing shows from then on). */
  private started = false;
  private done = false;
  private held = false;
  private readonly pickup: boolean;
  private readonly level: 1 | 2 | 3;
  private readonly mode: 'wait' | 'tempo';
  /** The clock of the student's phrase in Tempo mode; null in Wait mode and between phrases. */
  private transport: Transport | null = null;
  /** What moves while the tug plays (the rag, the bobbing note, the rising notes), stepped every frame by `update`. */
  private movers: ((ms: number) => void)[] = [];
  /** The student's turn waits with no note played: the character says once whose turn it is. */
  private nudge: Phaser.Time.TimerEvent | null = null;
  private nudged = false;
  /** The student's turn waited a while with no key: their token pulses until a key (d312: no line). */
  private pulsing = false;
  /** The turns on the staff now and their charts (AC33); null before the first turn or with no staff. */
  private shown: { readonly span: readonly number[]; readonly charts: TugTurnStaff } | null = null;
  private staff: ExchangeStaff | null = null;
  /** The student's phrase as judged so far, drawn on the staff's notes. */
  private judged: Pick<PlayState, 'noteProgress' | 'awaiting' | 'retried'> | null = null;
  /** The turn `judged` belongs to: its notes stay coloured while the fact on it is said. */
  private judgedTurn = -1;
  /** The notes of the student's phrase right first try and the wrong keys so far: the rag leans with them (AC35). */
  private live = { right: 0, wrong: 0, notes: 0 };
  /** The key light of the reading turns, in Wait mode; null without one. */
  private readonly light: ExerciseLight | null;
  /** The notes of the student's phrase played right only once their key was lit: they were not read. */
  private litNotes = 0;
  /** The box following the character's phrase on the staff. */
  private follow: Phaser.Time.TimerEvent | null = null;

  private constructor(
    private readonly scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private readonly chart: Chart,
    /** Who plays against the student: the character, or Kiur in a practice tug (AC14); its id picks its colour and closing lines. */
    private readonly character: { readonly id: string },
    private readonly rules: TugRules,
    private readonly place: TalkPlace,
    private readonly devices: TugDevices,
    private readonly handlers: TugHandlers,
    level: 1 | 2 | 3,
    kind: TugSetup['kind'],
    /** The name of the prize a win gives (its ladder's rung for this level, ft_1_21.AC18), for the closing line's `{prize}`. */
    private readonly prize: string,
    /** The screen's corner Back, left pressable over the tug: it leaves as Esc does. */
    private readonly door: Rect | undefined,
    /** Makes the staff a span of phrases is read from (AC33); none draws no staff (the unit tests of the board). */
    private readonly makeStaff: ((chart: Chart) => ExchangeStaff) | undefined,
    /** How the character plays its phrases (ft_1_82 rule 11), in the time of the piece: the student plays on in it. */
    private readonly plays: Plays,
  ) {
    const setup = tugSetupOf(chart, kind, level);
    this.pickup = setup.pickup;
    this.level = level;
    this.mode = rules.levels[level - 1]!.mode;
    this.state = startTug(setup, rules);
    this.player = new ChartPlayer(devices.piano, devices.clock);
    this.light = this.mode === 'wait' ? devices.light?.((fraction) => this.showWait(fraction)) ?? null : null;
  }

  /**
   * Starts the tug on `chart` at `level` with `character`; its first turn plays at once. With `notYet` the tug does not
   * start: the character says that line (what practice it waits for, ft_1_21.AC19), and a press ends it with nothing played.
   * `kind` is `practiceTug` for Kiur's practice tug in the room (AC14): the same play, kept differently by the caller.
   */
  static open(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    input: { chart: Chart; character: { readonly id: string }; level: 1 | 2 | 3; rules: TugRules; place: TalkPlace; devices: TugDevices; notYet?: string; kind?: TugSetup['kind']; prize?: string; door?: Rect; staff?: (chart: Chart) => ExchangeStaff; plays?: Plays },
    handlers: TugHandlers,
  ): TugView {
    const view = new TugView(scene, layer, input.chart, input.character, input.rules, input.place, input.devices, handlers, input.level, input.kind ?? 'tug', input.prize ?? '', input.door, input.staff, input.plays ?? playsPlainly);
    if (input.notYet === undefined) view.play();
    else view.say(input.notYet);
    return view;
  }

  /** What the tug shows now, for the tests and the self-playing demo. */
  get view(): { who: 'character' | 'student' | null; turn: number; standing: number; outcome: TugState['outcome']; saying: string | null; page: number; closing: boolean; level: 1 | 2 | 3; mode: 'wait' | 'tempo'; nudging: boolean; staff: { turns: readonly number[]; notes: number } | null; live: { right: number; wrong: number } } {
    return {
      who: this.playingNow, turn: this.state.turn, standing: this.state.standing, outcome: this.state.outcome, saying: this.saying, page: this.page, closing: this.closing, level: this.level, mode: this.mode, nudging: this.pulsing,
      staff: this.staff && this.shown ? { turns: this.shown.span, notes: this.shown.charts.staff.notes.length } : null,
      live: { right: this.live.right, wrong: this.live.wrong },
    };
  }

  /** Tempo mode: when the student's phrase plays (song time of its tick), for the tests and the self-playing demo. */
  get studentTransport(): Transport | null {
    return this.transport;
  }

  /** Every frame: Tempo mode's judge follows the clock (a phrase is over once its last window has passed). */
  update(): void {
    this.controller?.advance(this.devices.clock.keysUntilMs());
    const ms = motionAllowed() ? this.scene.time.now : 0;
    for (const move of this.movers) move(ms);
  }

  /** The phrase the student is to play now (in Tempo mode from the count-in on, while the character plays); null otherwise. */
  get studentPhrase(): Chart | null {
    return this.listeningTo;
  }

  /** The finished or running tug, for the scene. */
  get tug(): TugState {
    return this.state;
  }

  /**
   * Keys while the tug is open: Esc leaves; Space or Enter ends the closing line, and with Tab they never reach the buttons
   * under the tug. Every other key is left alone: the computer keys may be the piano (the QWERTY keyboard).
   */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    else if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat && this.closing) this.onwards(); }
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /** A press on the screen: only the closing line takes it (a phrase is never skipped, AX-0). */
  press(): void {
    if (this.closing) this.onwards();
  }

  /** The last line stands and waits for a press (`goOnByKey`). */
  get atEnd(): boolean {
    return this.closing;
  }

  /** The notes of the piano's keys come up (ft_1_90 rule 12): the tug falls silent, the turn begun not counted. */
  hold(): void {
    if (this.done || this.closing || this.saying !== null) return;
    this.held = true;
    this.halt();
    // the turn is played again from its start, so nothing of it stands on the staff
    this.judged = null;
    this.live = { right: 0, wrong: 0, notes: 0 };
    this.handlers.playing(false);
  }

  /** The student goes on: the same turn from its start. */
  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    if (this.state.outcome !== undefined) return this.next(AFTER_PHRASE_MS);
    this.play();
  }

  /** Esc: the tug ends here; nothing is won or lost (`leaveTug`). */
  leave(): void {
    if (this.done) return;
    if (this.state.outcome === undefined) this.state = leaveTug(this.state);
    this.finish();
  }

  /** The tests and the demo: the character's phrase ends now, as if it had been played. */
  endPhrase(): void {
    if (!this.player.isPlaying) return;
    this.player.stop();
    this.afterCharacter();
  }

  /** Remove what the tug drew. */
  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.movers = [];
    this.staff?.view.destroy();
    this.staff = null;
  }

  /** Draw again where the screen now is (after the scene was drawn again on a resize). */
  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  /** The scene closes under the tug: silence it and stop listening, with nothing kept. */
  stop(): void {
    this.done = true;
    this.light?.stop();
    this.halt();
    this.clear();
  }

  private halt(): void {
    this.playingNow = null;
    this.listeningTo = null;
    this.timer?.remove();
    this.timer = null;
    this.follow?.remove();
    this.follow = null;
    this.stopNudge();
    this.player.stop();
    if (this.mode === 'tempo') this.devices.metronome.stop();
    this.controller?.dispose();
    this.controller = null;
    this.transport = null;
    this.tellAwaited(null);
  }

  /** The awaited keys to the auto-player, and to the key light while the student's phrase is asked. */
  private tellAwaited(step: AwaitedStep | null, plan: KeyPlan | null = null): void {
    tellAwaited(this.scene, awaitedKeys(step, plan));
    this.light?.ask(step, (midi) => plannedKey(midi, plan));
  }

  private play(): void {
    this.saying = null;
    this.page = 0;
    const turn = this.state.plan.turns[this.state.turn]!;
    const phrase = this.phraseOf(this.state.turn);
    this.playingNow = turn.who;
    this.started = true;
    this.showTurns();
    this.draw();
    if (this.mode === 'tempo') return this.playInTempo(turn.who, phrase);
    if (turn.who === 'character') {
      this.handlers.playing(true);
      const { notes, lengthMs } = this.plays(phrase);
      this.player.start(notes, lengthMs, () => this.afterCharacter());
      this.followCharacter(phrase, 0);
      return;
    }
    // the cursor waits on a wrong key, as in Learn: a slip never puts the keys after it on the wrong notes (AC34)
    this.listen(phrase, new WaitMode(phrase));
  }

  /** The turns the staff shows for the turn now (AC33): kept while the turn stays in the same span. */
  private showTurns(): void {
    if (!this.makeStaff) return;
    const { plan, pass, turn } = this.state;
    const span = tugStaffSpan(plan.turns, plan.turns.length / (pass + 1), turn);
    if (this.shown && this.shown.span.join() === span.join()) return;
    this.shown = { span, charts: tugTurnStaff(this.chart, this.pickup, span.map((i) => plan.turns[i]!)) };
    this.judged = null;
  }

  /** The note the character plays now, boxed on the staff; `leadMs` is the count-in before its first note. */
  private followCharacter(phrase: Chart, leadMs: number): void {
    const at = this.shown?.span.indexOf(this.state.turn) ?? -1;
    if (at < 0) return;
    const onStaff = this.shown!.charts.onStaff[at]!;
    const notes = playbackNotes(phrase);
    this.follow?.remove();
    this.follow = this.scene.time.addEvent({
      delay: FOLLOW_MS, loop: true, callback: () => {
        const elapsed = this.player.elapsedMs();
        if (elapsed === null || !this.staff) return;
        const now = notes.filter((n) => n.startMs + leadMs <= elapsed).at(-1);
        this.staff.view.setCursor(now ? now.noteIndexes.map((i) => onStaff[i]!) : null);
      },
    });
  }

  /** The chart of turn `index`'s phrase. */
  private phraseOf(index: number): Chart {
    const { first, last } = turnChartBars(this.state.plan.turns[index]!.bars, this.pickup);
    return sliceChart(this.chart, first, last);
  }

  /**
   * Tempo mode: a bar counted in, then the character's phrase and, on the beat after it, the student's next one; or the
   * student's phrase alone after the count-in when it is the student's turn first.
   */
  private playInTempo(who: 'character' | 'student', phrase: Chart): void {
    const next = this.state.plan.turns[this.state.turn + 1];
    const studentPhrase = who === 'student' ? phrase : next?.who === 'student' ? this.phraseOf(this.state.turn + 1) : null;
    const countInMs = new Transport(phrase).countInMs;
    const characterMs = who === 'character' ? playbackLengthMs(phrase) : 0;
    const notes = who === 'character' ? this.plays(phrase).notes.map((n) => ({ ...n, startMs: n.startMs + countInMs, endMs: n.endMs + countInMs })) : [];
    // the player starts its lead-in now: its time 0 is the count-in's first beat
    this.player.start(notes, countInMs + characterMs, () => (who === 'character' ? this.afterCharacter() : undefined), true);
    const startMs = this.devices.clock.nowMs() - (this.player.elapsedMs() ?? 0);
    const studentMs = studentPhrase ? playbackLengthMs(studentPhrase) : 0;
    const plan = clickPlan(phrase, 100, 0);
    const beatMs = clickIntervalMs(plan);
    const countInBeats = Math.round(countInMs / beatMs);
    // level 2 clicks through both phrases, level 3 only counts in
    const beats = this.level === 2 ? countInBeats + Math.round((characterMs + studentMs) / beatMs) : countInBeats;
    this.devices.metronome.start({ ...plan, startAtMs: startMs, beats });
    if (who === 'character') {
      this.handlers.playing(true);
      this.followCharacter(phrase, countInMs);
    }
    if (!studentPhrase) return;
    const transport = new Transport(studentPhrase, { countInBars: 0 });
    transport.start(startMs + countInMs + characterMs);
    this.transport = transport;
    // the student's phrase is known from now on (the demo plays it on the transport); their turn shows once the
    // character's phrase is over (`afterCharacter`)
    this.listen(studentPhrase, new TempoMode(studentPhrase, transport));
  }

  /** The student's phrase is listened to and judged by `mode`. */
  private listen(phrase: Chart, mode: WaitMode | TempoMode): void {
    this.listeningTo = phrase;
    const reasons: string[] = [];
    let miss: Miss | undefined;
    const notesRead = notesReadInto(this.scene);
    // Tempo mode: each step is due at its time on the phrase's clock (ft_1_57 rule 6)
    const clock = mode instanceof TempoMode ? this.transport : null;
    const timeOfTick = clock ? (tick: number) => clock.timeOfTick(tick) : undefined;
    const mark = phraseMark('tug');
    // on a short piano the judge takes the keys that stand in, and those light
    const plan = keyPlanOf(phrase);
    this.live = { right: 0, wrong: 0, notes: phrase.notes.length };
    this.litNotes = 0;
    this.judged = null;
    // Tempo mode listens from the character's turn on: the student's is the next one
    this.judgedTurn = mode instanceof TempoMode && this.playingNow === 'character' ? this.state.turn + 1 : this.state.turn;
    this.controller = new PracticeController(phrase, this.devices.keyboard, {
      onChange: (state) => {
        this.tellAwaited(awaitedStep(phrase, state, mark, timeOfTick), plan);
        this.judged = state;
        this.showJudged();
      },
      onJudged: (event: NoteJudged, state) => {
        this.played();
        if (event.verdict !== 'wrong') {
          this.light?.noteRead(event.firstTry);
          if (event.firstTry && this.light?.given) this.litNotes += 1;
          else if (event.firstTry) this.live.right += 1;
          this.staff?.view.setPlayed(null);
          return;
        }
        this.live.wrong += 1;
        this.showWrongKey(event.midi, state.awaiting);
        reasons.push(event.reason);
        miss ??= { midi: event.midi, expectedMidi: event.expectedMidi, reason: event.reason, direction: event.direction };
      },
      onCompleted: (result: PieceResult) => this.afterStudent(result, reasons, miss),
      // every judge event goes to the MIDI timing log's open session, the screen's own (ft_Y_27 rule 1)
      onEvents: (events) => {
        const log = (this.scene.registry as Phaser.Data.DataManager | undefined) ? contextOf(this.scene)?.timingLog : undefined;
        if (log) for (const event of events) log.judged(event);
        // the notes read go to the player's note record (ft_1_51 rule 1)
        notesRead(events, this.light?.given === true);
      },
    }, undefined, mode);
    this.tellAwaited(awaitedStep(phrase, this.controller.getState(), mark, timeOfTick), plan);
    if (this.playingNow === 'student') {
      this.awaitFirst();
      this.showJudged();
    }
    // Wait mode waits for the student for ever: after a while with no note, the student's token pulses (no line, d312)
    if (mode instanceof WaitMode && !this.nudged) {
      this.nudge = this.scene.time.delayedCall(NUDGE_MS, () => {
        this.nudge = null;
        if (this.done || this.playingNow !== 'student') return;
        this.nudged = true;
        this.pulsing = true;
        this.draw();
      });
    }
  }

  /** A note was played: the nudge is not needed, and the pulse stops. */
  private played(): void {
    this.stopNudge();
    if (this.pulsing) {
      this.pulsing = false;
      this.draw();
    }
  }

  private stopNudge(): void {
    this.nudge?.remove();
    this.nudge = null;
  }

  private afterCharacter(): void {
    if (this.playingNow !== 'character') return;
    this.follow?.remove();
    this.follow = null;
    this.staff?.view.setCursor(null);
    this.playingNow = null;
    this.handlers.playing(false);
    this.state = advanceTug(this.state, this.rules);
    // Tempo mode: the student's phrase is already on the clock, right after the character's
    if (this.controller && this.mode === 'tempo') {
      this.playingNow = 'student';
      this.awaitFirst();
      this.draw();
      return;
    }
    this.next(AFTER_PHRASE_MS);
  }

  private afterStudent(played: PieceResult, reasons: readonly string[], miss?: Miss): void {
    // Tempo mode, after a long frame: the student's phrase is over before the player has told the end of the character's
    this.afterCharacter();
    // a lit note was shown, not read: it goes on but does not pull the rag (ft_1_61 rule 20)
    const result = withoutLit(played, this.litNotes);
    // the phrase is over: stop listening (the controller ignores its own callbacks once disposed)
    this.controller?.dispose();
    this.controller = null;
    this.stopNudge();
    this.playingNow = null;
    this.listeningTo = null;
    this.transport = null;
    this.tellAwaited(null);
    // what the phrase needed, said once the stall kill raised it (AC17), read before the phrase counts
    const need = tugNeed(this.state, this.rules, result.notes);
    // a phrase of rests has nothing to play or say: on to the next turn
    if (result.notes === 0) {
      this.state = advanceTug(this.state, this.rules, 'rest');
      return this.next(AFTER_PHRASE_MS);
    }
    this.state = advanceTug(this.state, this.rules, { share: studentShare(result, this.mode), hands: {}, reasons });
    // the standing has moved: the rag stands straight at its new place
    this.live = { right: 0, wrong: 0, notes: 0 };
    this.staff?.view.setPlayed(null);
    const fact = tugFact(result, reasons, this.mode);
    this.saying = tugFactLine(need === undefined ? fact : { ...fact, need }, this.mode, miss, this.devices.naming);
    this.sayingFact = true;
    // the 8 or the ½ is named in words the first time this player sees it (d312)
    this.factTip = miss ? markTipFor(this.scene, taughtMarkOf(miss.reason)) : null;
    this.page = 0;
    this.draw();
    this.next(FACT_MS);
  }

  /** The next turn after `ms`, or the closing line once the tug is decided. */
  private next(ms: number): void {
    this.timer = this.scene.time.delayedCall(ms, () => {
      this.timer = null;
      if (this.done) return;
      if (this.state.outcome === undefined) return this.play();
      this.close();
    });
  }

  /** The character's line on the result (its content's `talk.<id>.tugWon` or `tugLost`); a press ends it. */
  private close(): void {
    const won = this.state.outcome === 'won';
    const key = knownKey(`talk.${this.character.id}.${won ? 'tugWon' : 'tugLost'}`);
    if (key === null) return this.finish();
    const student = this.state.results;
    const line = t(key, { right: student.filter((r) => r.passed).length, total: student.length, prize: this.prize });
    // the XP it pays, said with it (AX-2.1); a practice tug pays none and says none
    const xp = tugPrize({ kind: this.state.setup.kind, outcome: this.state.outcome!, best: this.state.best }, this.rules.levels[this.level - 1]!.prize, this.rules);
    this.say(xp > 0 ? `${line} ${t('results.xp', { xp })}` : line);
  }

  /** The character says `text`, and a press ends the view. */
  private say(text: string): void {
    this.closing = true;
    this.saying = text;
    this.sayingFact = false;
    this.page = 0;
    this.handlers.playing(true);
    this.draw();
  }

  /** A press on the closing line: its next page, or the end of the view after its last. */
  private onwards(): void {
    if (this.saying !== null && this.page + 1 < spokenPages(this.saying).length) {
      this.page += 1;
      this.draw();
      return;
    }
    this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.closing = false;
    this.light?.stop();
    this.halt();
    this.clear();
    this.handlers.playing(false);
    this.handlers.ended(this.state);
  }

  /** A screen position in the layer's cells (the staff lies in screen pixels, the tug in layout cells). */
  private cell(x: number, y: number): { x: number; y: number } {
    const scale = this.layer.scaleX || 1;
    return { x: Math.round((x - this.layer.x) / scale), y: Math.round((y - this.layer.y) / scale) };
  }

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  private draw(): void {
    this.clear();
    if (this.done) return;
    const { area } = this.place;
    // a press anywhere is the tug's, the corner Back's aside: the scene and the band under it take none while it is open
    overlayCatcher(this.scene, (o) => this.add(o), area, this.door, () => this.press());
    if (this.started && !this.closing) this.drawStaff();
    if (this.started) this.drawBoard();
    if (this.playingNow === 'character') this.drawRising();
    if (this.saying !== null && this.sayingFact && this.started) {
      // the fact is marks, on a chip over the board's student end, where the student looks (d312)
      const chip = markChipBitmap(this.saying);
      const board = tugBoard(area.w, this.rules.steps);
      const x = Math.max(2, Math.min(board.student.x - Math.floor(TOKEN_SIZE / 2), area.w - chip.width - 2));
      // over the staff's top edge when the staff shows, so the notes just played stay in view with their colours (AC35)
      const staffTop = this.staff ? this.cell(this.staff.area.x, this.staff.area.y).y : null;
      const y = staffTop !== null ? Math.max(2, staffTop - chip.height - 2) : area.h - BOARD_ROWS - chip.height - 2;
      this.add(new PixelImage(this.scene, x, y, chip).setName('tugFact'));
      if (this.factTip !== null) {
        const tip = markTipBitmap(this.factTip);
        this.add(new PixelImage(this.scene, Math.max(2, Math.min(x, area.w - tip.width - 2)), y - tip.height - 2, tip).setName('tugTip'));
      }
    } else if (this.saying !== null) {
      const pages = spokenPages(this.saying);
      // a page with more after it ends in a small arrow: a press turns to the next
      const words = spokenLine(pages[this.page] ?? [], talkColour('character', this.character.id), this.page + 1 < pages.length);
      const spot = lineSpot({ head: this.place.head, size: { w: words.width, h: words.height }, area });
      this.add(new PixelImage(this.scene, spot.x, spot.y, words).setName('tugLine'));
    }
  }

  /**
   * The tug's board over the band (take B of sketch 1): the rope between the two tokens, the rag where the standing is,
   * and a note bobbing over the token of whoever plays now. `core/layout/tug.ts` places it; `tugArt.ts` paints it.
   */
  private drawBoard(): void {
    const { area } = this.place;
    const top = area.h - BOARD_ROWS;
    const board = tugBoard(area.w, this.rules.steps);
    const ends = { student: talkColour('student'), character: talkColour('character', this.character.id) };
    this.add(new PixelImage(this.scene, 0, top, tugBoardPicture(area.w, this.rules.steps, ends)).setName('tugBoard'));
    // once it is decided, the winner's token stays lit while the closing line is said
    const won = this.closing ? this.state.outcome : undefined;
    const half = Math.floor(TOKEN_SIZE / 2);
    const tokens = [
      { at: board.student, of: 'student' as const, lit: this.playingNow === 'student' || won === 'won', name: 'tugYourTurn', colour: talkColour('student') },
      { at: board.character, of: { character: this.character.id }, lit: this.playingNow === 'character' || won === 'lost', name: 'tugTheirTurn', colour: talkColour('character', this.character.id) },
    ];
    for (const token of tokens) {
      const shown = this.add(new PixelImage(this.scene, token.at.x - half, top + token.at.y - half, tugToken(token.of, token.lit)));
      // after a wait with no key the student's token pulses: their turn (d312)
      if (this.pulsing && token.of === 'student' && this.playingNow === 'student') {
        const dim = this.add(new PixelImage(this.scene, shown.x, shown.y, tugToken(token.of, false)).setName('tugPulse'));
        this.movers.push((ms) => {
          const off = motionAllowed() && Math.floor(ms / PULSE_MS) % 2 === 1;
          shown.setVisible(!off);
          dim.setVisible(off);
        });
      }
      if (!token.lit) continue;
      // whose turn it is: a note bobbing over their token (no words, the clean screen rule)
      const note = outlinedNote(token.colour);
      const x = token.at.x - Math.floor(note.width / 2), y = top + token.at.y - half - TUG.noteOver - note.height;
      const image = this.add(new PixelImage(this.scene, x, y, note).setName(token.name));
      this.movers.push((ms) => image.setY(y + turnNoteBob(ms)));
    }
    this.drawTurns(top);
    const rag = ragPlace(board, this.state.standing);
    const looks = [tugRag(0), tugRag(1)].map((look) => this.add(new PixelImage(this.scene, rag.x - RAG_KNOT.x, top + rag.y - RAG_KNOT.y, look).setName('tugMarker')));
    looks[1]!.setVisible(false);
    this.movers.push((ms) => {
      const flap = Math.floor(ms / RAG_FLAP_MS) % 4 === 3;
      looks[0]!.setVisible(!flap);
      looks[1]!.setVisible(flap);
      // the live pull: the rag leans with each note of the student's phrase (AC35)
      const x = rag.x - RAG_KNOT.x + ragNudge(board, this.live);
      for (const look of looks) look.setX(x);
    });
  }

  /**
   * The staff over the scene (AC33): the phrases of the span, the character's in violet, the student's in blue; while the
   * character plays the box follows its note, and the student's notes show as judged.
   */
  private drawStaff(): void {
    if (!this.makeStaff || !this.shown) return;
    const { charts } = this.shown;
    this.staff = this.makeStaff(charts.staff);
    const inks = new Map<number, number>();
    this.shown.span.forEach((turn, i) => {
      const ink = this.state.plan.turns[turn]!.who === 'student' ? STUDENT_INK : VISITOR_INK;
      for (const at of charts.onStaff[i]!) inks.set(at, ink);
    });
    this.staff.view.setInks(inks);
    markStandIns(this.staff.view, this.shown.span.flatMap((turn, i) => (this.state.plan.turns[turn]!.who === 'student' ? [{ chart: charts.phrases[i]!, onStaff: charts.onStaff[i]! }] : [])));
    this.staff.view.setCursorInk(this.playingNow === 'character' ? { box: CHARACTER_BOX, arrow: VISITOR_INK } : null);
    this.showJudged();
  }

  /** The student's turn begins: the arrow stands on the phrase's first note before any key. */
  private awaitFirst(): void {
    this.judged ??= this.controller?.getState() ?? null;
  }

  /** The student's phrase as judged so far, on the staff's own notes (AC35): right, wrong and the note awaited. */
  private showJudged(): void {
    const at = this.shown?.span.indexOf(this.judgedTurn) ?? -1;
    if (!this.staff || !this.shown || !this.judged || at < 0) return;
    const onStaff = this.shown.charts.onStaff[at]!;
    const notes = this.shown.charts.staff.notes;
    const progress: NoteProgress[] = notes.map(() => 'pending');
    const retried: boolean[] = notes.map(() => false);
    onStaff.forEach((to, i) => {
      progress[to] = this.judged!.noteProgress[i] ?? 'pending';
      retried[to] = this.judged!.retried?.[i] ?? false;
    });
    this.staff.view.applyProgress(progress, this.judged.awaiting.map((i) => onStaff[i]!), retried);
  }

  /** The key light's wait as a ring by the awaited note's arrow. */
  private showWait(fraction: number | null): void {
    this.staff?.view.setWaitRing(fraction);
  }

  /** A wrong key: the key played, faint, with its name beside the awaited note (Learn's mark). */
  private showWrongKey(midi: number, awaiting: readonly number[]): void {
    const at = this.shown?.span.indexOf(this.judgedTurn) ?? -1;
    if (!this.staff || !this.shown || at < 0) return;
    const onStaff = awaiting.map((i) => this.shown!.charts.onStaff[at]![i]!);
    const mark = playedMark(this.staff.layout, this.shown.charts.staff, onStaff, midi);
    this.staff.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.devices.naming ?? 'B') : '');
  }

  /**
   * The turn strip along the board's top: a block for each phrase of this pass, the character's in a lane above the student's,
   * each in its player's colour, the ones played dimmed and the one being played now filled and bobbing, so the student sees whose bars
   * come next (no words, d312). A finished tug has all played.
   */
  private drawTurns(top: number): void {
    const { area } = this.place;
    const { plan, pass, turn, outcome } = this.state;
    const perPass = plan.turns.length / (pass + 1);
    const turns = plan.turns.slice(pass * perPass, (pass + 1) * perPass);
    const current = outcome === undefined ? turn - pass * perPass : turns.length;
    const of = { character: this.character.id };
    for (const [i, cell] of turnStrip(area.w, turns.map((x) => x.who), current).entries()) {
      // two lanes: the character's blocks above, the student's below
      const y = top + TUG.stripY + (cell.who === 'student' ? TUG.stripLane + 1 : 0);
      const image = this.add(new PixelImage(this.scene, cell.x, y, tugStripCell(cell.who === 'student' ? 'student' : of, cell.state, cell.w)).setName(`tugTurn-${cell.who}-${cell.state}-${i}`));
      if (cell.state !== 'now') continue;
      this.movers.push((ms) => image.setY(y + turnNoteBob(ms)));
    }
  }

  /** While the character plays, notes in its colour rise from its head, one after another. */
  private drawRising(): void {
    const { head, area } = this.place;
    const note = outlinedNote(talkColour('character', this.character.id));
    const from = { x: head.x - Math.floor(note.width / 2), y: head.y - TUG.noteOver - note.height };
    // they drift toward the open middle of the picture, away from its edge and the corner buttons
    const drift = head.x < area.w / 2 ? RISING_DRIFT : -RISING_DRIFT;
    const images = risingNotes(0, drift).map(() => this.add(new PixelImage(this.scene, from.x, from.y, note).setName('tugRising')));
    const place = (ms: number) => risingNotes(ms, drift).forEach((n, i) => images[i]!.setPosition(from.x + n.dx, from.y + n.dy).setVisible(n.shown));
    place(motionAllowed() ? this.scene.time.now : 0);
    this.movers.push(place);
  }
}
