import type { EndKeys } from '../core/navigation/pianoNavigation';
import type Phaser from 'phaser';
import type { NoteEvent } from '../core/judge/types';
import { midiToSpelling } from '../core/chart/pitch';
import { shiftMark } from '../core/text/marks';
import { noteLabel } from '../core/text/noteName';
import { pianoPicture } from '../core/layout/pianoPicture';
import type { Rect } from '../core/layout/rect';
import { readEnds, type PianoSetup } from '../core/piano/pianoSetup';
import { checkKey, EchoEar, lightKeys, likelyChannels, PIANO_SETUP_RULES, setupOf, soundChannels, reviewWalk, startWalk, walkOn, type SetupEvent, type SetupStep, type SetupWalk } from '../core/piano/setupWalk';
import { readTaps, TAP_EVERY_MS, TAP_TEST_RULES, tapClicks, tapMarks, type TapMark } from '../core/piano/tapTest';
import type { KeyboardChoice } from '../core/lighting/keyLightPolicy';
import { keyArrivedAt } from '../core/transport/latency';
import { KEYBOARD_CLICK } from '../core/sound/keyboardClick';
import { t, type StringKey } from '../core/text/strings';
import { MICROPHONE_SOURCE, MIDI_SOURCE, VIRTUAL_SOURCE, type AttachedPiano, type MicrophoneState } from '../io/keyboard';
import { guardAdmin } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelScene } from './ui/pixel/PixelScene';
import { END_SIGN, endSign } from './ui/sharp/pianoNavShapes';
import { SharpImage } from './ui/sharp/SharpImage';

/** Where the setup was opened: the offer on the main menu (default), or the admin page. */
export interface PianoSetupData {
  readonly from?: 'admin';
}

const MARGIN = 10;
const TITLE_Y = 6;
/** The picture of the piano, the question under it, its hint, and the answers. */
const PICTURE = { y: 34, h: 36 };
const QUESTION_Y = 84;
const HINT_Y = 102;
/** The question's letters over the plain ones; a long one is written smaller, so it keeps one line. */
const QUESTION_SCALE = 1.5;
const ANSWER = { y: 136, h: 18, gap: 8, side: 12 };
const ROW = 12;

/** A key's name with its octave (C4 is middle C). */
const keyName = (midi: number) => `${noteLabel(midiToSpelling(midi), 'B')}${Math.floor(midi / 12) - 1}`;

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const DRUM_ON = 0x99;
const DRUM_OFF = 0x89;
/** The four notes the piano is asked to play, and the four clicks: how far apart and how long. */
const TUNE = { midis: [60, 64, 67, 72], everyMs: 350, heldMs: 300, velocity: 80 };
const CLICKS = { count: 4, everyMs: 450, heldMs: 50 };
/** The first note is sent this far ahead: the question is read first, and all of them keep their distance. AX-3 provisional. */
const AHEAD_MS = 800;

/** The walk's pages, for the count beside the title. */
const PAGES: readonly (readonly SetupStep[])[] = [['low'], ['high', 'ends'], ['hasLights', 'lights', 'lightsCheck'], ['sound'], ['click'], ['tap'], ['review']];
/** The pages of a piano the computer cannot send to. */
const PAGES_NO_OUTPUT = PAGES.filter(([step]) => step === 'low' || step === 'high' || step === 'tap' || step === 'review');
/** The tap test's marks, one a click: size and distance. The last tap may come this long after the last click. */
const TAP_MARKS = { y: 120, size: 7, every: 11 };
const TAP_END_MS = 500;
const TAP_DRAWN_MS = 30;
const TAP_COLORS = { listen: C.silver, heard: C.orangeLight, missed: C.red, ahead: C.ink } as const;
/** Keys do not start the test this soon after its page came: a key too many of the run before, or of the question before. */
const TAP_QUIET_MS = 1500;
/** The clicks on the piano's drums are handed over this long before they sound: messages sent cannot be taken back. */
const CLICK_LEAD_MS = 200;

/** With nothing heard for this long the page says what helps. AX-3 provisional. */
const MIC_QUIET_MS = 7000;
/** The question on the microphone's page, by where the microphone stands. */
const MIC_NOTES: Record<MicrophoneState, StringKey> = {
  off: 'adminPages.microphoneFailed', starting: 'pianoSetup.micAsking', on: 'pianoSetup.mic',
  unsupported: 'adminPages.microphoneMissing', denied: 'pianoSetup.micDenied', failed: 'adminPages.microphoneFailed',
};

/** The questions that ask for no key of the piano, once its end keys are known and stand where their notes say. */
const ANSWERED_BY_NOTE: ReadonlySet<SetupStep> = new Set(['hasLights', 'sound', 'click', 'review']);
/** Those that hear the piano's keys themselves: the lowest key goes back there, and the highest says that no light is seen or skips the taps. */
const ANSWERED_BY_END: ReadonlySet<SetupStep> = new Set(['lights', 'lightsCheck', 'tap']);

interface Answer {
  key: StringKey;
  onClick: () => void;
}

/**
 * Setting a MIDI piano up (ft_1_89): one question a page, answered on the piano's own keys where it can be, and what was
 * found shown before it is saved (d286). The rules are `core/piano/setupWalk.ts`; this scene draws a step, sends the notes it
 * asks for and hands back keys and answers. A grown-ups' screen: sharp and plain (d338).
 */
export class PianoSetupScene extends PixelScene {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  /** The piano's keys answer the setup's own questions; at one that asks for no key they choose the answer (ft_1_90 rule 18). */
  protected override pianoFree(): boolean {
    return this.pianoAsking() !== null;
  }

  protected override readonly pianoDark = true;

  protected override pianoAsking(): EndKeys | null {
    const { low, high, step } = this.walk;
    return this.connected && !this.sounding && !this.saving && low !== null && high !== null && ANSWERED_BY_NOTE.has(step) ? { low, high } : null;
  }

  /** Over the foot of the piano's picture: the answers stand in the corners. */
  protected override pianoSignFoot(): number {
    return PICTURE.y + PICTURE.h;
  }
  protected override sharpText = true;
  private from: PianoSetupData['from'];
  private walk: SetupWalk = startWalk({ canSend: false });
  /** The piano being set up, kept while its cable is out; null before the first one. */
  private piano: AttachedPiano | null = null;
  /** The piano is attached now, both ways it was when its walk began. */
  private connected = false;
  /** The questions answered before this one, for the arrow back. */
  private past: SetupWalk[] = [];
  /** Notes still sound: an answer now would be given before all were heard, and mix two questions' notes. */
  private sounding = false;
  /** The arrow was pressed while notes sound: it goes back once they end, or they would sound over the question before. */
  private backWanted = false;
  private ear = new EchoEar();
  /** Notes lit on the piano now, to be darkened. */
  private lit: { midi: number; channel: number }[] = [];
  /** The tap test running: when its clicks sound and when keys came, both on the song's clock; null: not running. */
  private taps: { clicks: number[]; heard: number[]; timers: number[] } | null = null;
  /** Until when (DOM time) a key does not start the tap test. */
  private quietUntil = 0;
  /** The setup opened at what was found before, so its questions can still be asked for. */
  private openedAtReview = false;
  /** A piano without a cable is tried through the microphone: the key heard last, and the hint under the question; null: not tried. */
  private mic: { heard: number | null; hint: 'micHint' | 'micQuiet' | 'micWrong' } | null = null;
  private failed = false;
  private saving = false;

  constructor() {
    super('pianoSetup');
  }

  init(data?: PianoSetupData): void {
    this.from = data?.from;
    this.piano = null;
    this.lit = [];
    this.past = [];
    this.connected = false;
    this.sounding = false;
    this.backWanted = false;
    this.mic = null;
    this.failed = false;
    this.saving = false;
  }

  override create(): void {
    this.begin();
    super.create();
    if (this.from === 'admin') guardAdmin(this);
    const { keyboard, pianos, microphone } = contextOf(this);
    const offNotes = keyboard.onNote((event) => {
      if (event.kind === 'on' && event.source === MICROPHONE_SOURCE) return this.micHeard(event.midi);
      if (event.kind !== 'on' || (event.source !== MIDI_SOURCE && event.source !== VIRTUAL_SOURCE)) return;
      if (this.ear.heard(event.midi, this.cameInAt(event))) {
        if (this.ear.proven) this.tell({ kind: 'echo' });
        return;
      }
      if (this.endKey(event.midi)) return;
      if (this.walk.step === 'tap' && this.connected) return this.tap(event);
      this.tell({ kind: 'key', midi: event.midi });
    });
    const offPiano = pianos?.onChange(() => {
      this.pianoChanged(pianos.attached());
      this.redraw();
    });
    const offMic = microphone?.onState((state) => {
      if (!this.mic) return;
      if (state === 'on') this.listenAgain('micHint');
      this.redraw();
    });
    this.events.once('shutdown', () => { offNotes(); offPiano?.(); offMic?.(); this.stopTaps(); this.darken(); this.stopMic(); });
  }

  /**
   * The cable went out or in. The same piano goes on at the question it was at. A piano switched on shows its way in a moment
   * before its way out, so one that can be sent to only now begins its walk again.
   */
  private pianoChanged(now: AttachedPiano | null): void {
    if (now && (now.key !== this.piano?.key || (now.canSend && !this.walk.canSend))) return this.begin();
    const was = this.connected;
    this.connected = now !== null && now.canSend === this.walk.canSend;
    if (!this.connected) { this.backWanted = false; this.stopTaps(); }
    if (!this.connected || was) return;
    this.stopMic();
    this.darken();
    this.ask();
  }

  /** The two end keys at a question that hears the keys itself; null at any other, and an end key that is lit is its answer. */
  private endKeys(): EndKeys | null {
    const { low, high, step } = this.walk;
    if (!this.connected || low === null || high === null || !ANSWERED_BY_END.has(step)) return null;
    return this.lit.some(({ midi }) => midi === low || midi === high) ? null : { low, high };
  }

  private endKey(midi: number): boolean {
    const ends = this.endKeys();
    if (!ends || (midi !== ends.low && midi !== ends.high)) return false;
    // a key too many of the taps before does not leave the page
    if (this.walk.step === 'tap' && performance.now() < this.quietUntil) return true;
    if (midi === ends.low) this.back();
    else this.tell({ kind: 'no' });
    return true;
  }

  /** The walk from its first question, for the piano attached now. */
  private begin(again = false): void {
    this.stopMic();
    this.stopTaps();
    this.darken();
    this.piano = contextOf(this).pianos?.attached() ?? null;
    this.ear = new EchoEar();
    this.failed = false;
    this.past = [];
    this.sounding = false;
    this.backWanted = false;
    this.connected = this.piano !== null;
    const { piano } = this;
    const options = { canSend: piano?.canSend ?? false, ...(piano ? { channels: likelyChannels(piano) } : {}) };
    // a piano set up before shows what was found then; its questions only when asked for
    this.openedAtReview = Boolean(piano?.setup) && !again;
    this.walk = piano?.setup && !again ? reviewWalk(options, piano.setup) : startWalk(options);
  }

  /** One question back, to answer it again; from the first question, out. */
  protected override back(): void {
    if (this.mic) {
      if (this.saving) return;
      this.stopMic();
      this.redraw();
      return;
    }
    if (this.connected && this.sounding) { this.backWanted = true; return; }
    const last = this.connected ? this.past.pop() : undefined;
    if (last) return this.show(last);
    if (this.from === 'admin') startScene(this, 'admin');
    else startScene(this, 'profiles');
  }

  /** The step shown, for the tests. */
  get shownStep(): string {
    return this.connected ? this.walk.step : 'none';
  }

  /** The answers can be given now, for the tests. */
  get asksNow(): boolean {
    return this.connected && !this.sounding;
  }

  /** The microphone is asked for in the press, as browsers want (ft_Y_25). */
  private startMic(): void {
    this.listenAgain('micHint');
    contextOf(this).microphone?.setOn(true);
    this.redraw();
  }

  /** Not tried any more: the microphone is on or off as this computer's keyboard has it. */
  private stopMic(): void {
    if (!this.mic) return;
    this.mic = null;
    this.failed = false;
    const { microphone, adminSettings } = contextOf(this);
    microphone?.setOn(adminSettings.keyboard === 'acoustic');
  }

  private listenAgain(hint: 'micHint' | 'micWrong'): void {
    const mic: NonNullable<typeof this.mic> = { heard: null, hint };
    this.mic = mic;
    this.failed = false;
    this.time.delayedCall(MIC_QUIET_MS, () => {
      if (this.mic !== mic || mic.heard !== null) return;
      mic.hint = 'micQuiet';
      this.redraw();
    });
  }

  private micHeard(midi: number): void {
    // the key shown stays until it is answered: a voice or a second key must not change what a Yes is said to
    if (!this.mic || this.mic.heard !== null) return;
    this.mic.heard = midi;
    this.redraw();
  }

  private tell(event: SetupEvent): void {
    if (!this.connected) return;
    const before = this.walk;
    const next = walkOn(before, event);
    if (next === before) return;
    // a wrong key asks the same question again: nothing to go back to
    if (next.step !== before.step || !next.wrongKey) this.past.push(before);
    this.show(next);
  }

  private show(walk: SetupWalk): void {
    this.stopTaps();
    this.darken();
    if (walk.step === 'tap') this.quietUntil = performance.now() + TAP_QUIET_MS;
    this.walk = walk;
    this.failed = false;
    this.ask();
    this.redraw();
  }

  /** Sends what the step asks the player about. */
  private ask(): void {
    const { step } = this.walk;
    this.ear = new EchoEar();
    this.sounding = false;
    this.backWanted = false;
    if (step === 'lights') this.light(lightKeys(this.walk), this.walk.lightVelocity);
    if (step === 'lightsCheck' && this.walk.light) {
      const midi = checkKey(this.walk);
      if (midi !== null) this.light([{ midi, channel: this.walk.light.channel }], this.walk.light.velocity);
    }
    if (step === 'sound') this.playTune(soundChannels(this.walk)[this.walk.tried]!);
    if (step === 'click') this.playClicks();
  }

  /**
   * When a key came in, on the page's clock: not when the game got round to it, or a busy machine would take our own note
   * for a person's key. Turned back from song time at once, since the audio clock may jump or fall behind from one second to the next.
   */
  private cameInAt(event: NoteEvent): number {
    const now = performance.now();
    return now + keyArrivedAt(event.timeMs, event.source !== MIDI_SOURCE) - contextOf(this).audio.clock.fromDomTime(now);
  }

  private light(keys: readonly { midi: number; channel: number }[], velocity: number): void {
    const now = performance.now();
    for (const { midi, channel } of keys) {
      this.ear.note(midi, now);
      this.send([NOTE_ON | channel, midi, velocity]);
    }
    this.lit = [...keys];
  }

  /** Notes off for the lit keys; with the cable out they wait for the piano to come back. */
  private darken(): void {
    if (!contextOf(this).pianos?.attached()?.canSend) return;
    for (const { midi, channel } of this.lit) this.send([NOTE_OFF | channel, midi, 0]);
    this.lit = [];
  }

  private playTune(channel: number): void {
    const start = performance.now() + AHEAD_MS;
    TUNE.midis.forEach((midi, i) => {
      const at = start + i * TUNE.everyMs;
      this.ear.note(midi, at);
      this.send([NOTE_ON | channel, midi, TUNE.velocity], at);
      this.send([NOTE_OFF | channel, midi, 0], at + TUNE.heldMs);
    });
    this.soundsFor(AHEAD_MS + (TUNE.midis.length - 1) * TUNE.everyMs + TUNE.heldMs);
  }

  private playClicks(): void {
    const start = performance.now() + AHEAD_MS;
    for (let i = 0; i < CLICKS.count; i++) {
      this.drum(i === 0, start + i * CLICKS.everyMs);
    }
    this.soundsFor(AHEAD_MS + (CLICKS.count - 1) * CLICKS.everyMs + CLICKS.heldMs);
  }

  private drum(accent: boolean, at: number): void {
    const note = accent ? KEYBOARD_CLICK.accentNote : KEYBOARD_CLICK.beatNote;
    this.send([DRUM_ON, note, accent ? KEYBOARD_CLICK.accentVelocity : KEYBOARD_CLICK.beatVelocity], at);
    this.send([DRUM_OFF, note, 0], at + CLICKS.heldMs);
  }

  /** The answers wait until everything sent has been heard. */
  private soundsFor(ms: number): void {
    const { ear } = this;
    this.sounding = true;
    this.time.delayedCall(ms, () => {
      if (this.ear !== ear) return;
      this.sounding = false;
      if (this.backWanted) this.back();
      else this.redraw();
    });
  }

  /** A key in the tap test: the first starts the clicks, so the hands stay at the piano; the others are the taps. */
  private tap(event: NoteEvent): void {
    if (!this.taps) {
      if (performance.now() >= this.quietUntil) this.startTaps();
      return;
    }
    // the delay used now is already off a real keyboard's key: the test measures all of it
    this.taps.heard.push(keyArrivedAt(event.timeMs, event.source !== MIDI_SOURCE));
    this.redraw();
  }

  /** The clicks sound where the game's click will: on the piano's drums if it has them, else from the computer. */
  private startTaps(): void {
    const { audio } = contextOf(this);
    this.stopTaps();
    const onPiano = this.walk.drums;
    const domStart = performance.now() + AHEAD_MS;
    const clicks = tapClicks(onPiano ? audio.clock.fromDomTime(domStart) : audio.clock.nowMs() + AHEAD_MS);
    // the browser's own timers: the game's stand still while the page is hidden, and may fall behind on a slow computer
    const timers: number[] = [];
    const at = (domMs: number, act: () => void) => timers.push(window.setTimeout(act, domMs - performance.now()));
    const end = (lateMs: number | null) => { if (this.taps) this.tell({ kind: 'taps', lateMs }); };
    if (!onPiano) audio.metronome.start({ bpm: TAP_TEST_RULES.bpm, beatsPerBar: 4, beats: TAP_TEST_RULES.clicks, startAtMs: clicks[0]!, onComputer: true });
    clicks.forEach((_, i) => {
      const click = domStart + i * TAP_EVERY_MS;
      at(click - CLICK_LEAD_MS, () => {
        // the page was hidden or stood still: this click would sound late, and the taps along with it give a false delay
        if (performance.now() > click) return end(null);
        if (onPiano) this.drum(i % 4 === 0, click);
      });
      // a little after the click: the audio clock moves in steps and may still read just before it
      at(click + TAP_DRAWN_MS, () => this.redraw());
    });
    at(domStart + (clicks.length - 1) * TAP_EVERY_MS + TAP_END_MS, () => { if (this.taps) end(readTaps(this.taps.clicks, this.taps.heard)); });
    this.taps = { clicks, heard: [], timers };
    this.redraw();
  }

  private stopTaps(): void {
    if (!this.taps) return;
    for (const timer of this.taps.timers) window.clearTimeout(timer);
    this.taps = null;
    contextOf(this).audio.metronome.stop();
  }

  private send(data: number[], atMs?: number): void {
    contextOf(this).pianos?.send(data, atMs);
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    this.label(MARGIN, TITLE_Y, t('pianoSetup.title'), C.gold, { big: true });
    if (!this.piano || !this.connected) {
      if (this.mic) return this.drawMic(this.mic);
      // there is no piano to picture: the words stand in its place
      this.label(MARGIN, PICTURE.y, t('pianoSetup.none'), C.white, { maxWidth: width - 2 * MARGIN });
      this.label(MARGIN, PICTURE.y + HINT_Y - QUESTION_Y, t('pianoSetup.noneHint'), C.cream, { maxWidth: width - 2 * MARGIN });
      // which keyboard this computer hears is the admin page's to choose
      if (this.from === 'admin' && contextOf(this).microphone) this.answers([{ key: 'pianoSetup.micStart', onClick: () => this.startMic() }]);
      return;
    }
    const name = this.piano.name || t('pianoSetup.unnamed');
    const { walk } = this;
    // which page of how many, after the piano's name
    const pages = walk.canSend ? PAGES : PAGES_NO_OUTPUT;
    const page = `${pages.findIndex((steps) => steps.includes(walk.step)) + 1}/${pages.length}`;
    const corner = `${name}  ${page}`;
    this.label(width - MARGIN - this.textWidth(corner), TITLE_Y, corner, C.dim);
    const setup = setupOf(walk);
    this.drawPiano({ x: MARGIN, y: PICTURE.y, w: width - 2 * MARGIN, h: PICTURE.h });
    if (setup) this.drawReview(setup);
    else this.drawQuestion();
    const ends = this.endKeys();
    if (ends) this.drawEndKeys(ends);
  }

  /** What the two end keys do at a question that hears the keys itself: back, where its sign stands at any other, and the last answer, beside it. */
  private drawEndKeys(ends: EndKeys): void {
    for (const [end, x, y, does] of [['low', 2, PICTURE.y + PICTURE.h - END_SIGN.h - 2, 'back'], ['high', this.answersEnd, ANSWER.y + (ANSWER.h - END_SIGN.h) / 2, 'skip']] as const) {
      this.root.add(new SharpImage(this, x, y, endSign(end, { does }, ends, [ends[end]]), new Map(), this.px.scale).setName(`pianoNav:${does}`));
    }
  }

  /** Where the row of answers ends. */
  private answersEnd = 0;

  /** One key asked for, and the key heard shown on the picture and by its name before the microphone is kept (d286). */
  private drawMic({ heard, hint }: NonNullable<typeof this.mic>): void {
    const state = contextOf(this).microphone?.state() ?? 'unsupported';
    this.drawKeys({ x: MARGIN, y: PICTURE.y, w: this.px.width - 2 * MARGIN, h: PICTURE.h }, 21, 108, heard);
    if (state === 'starting') return this.question(t(MIC_NOTES[state]), '', []);
    if (state !== 'on') return this.question(t(MIC_NOTES[state]), t(state === 'denied' ? 'pianoSetup.micDeniedHint' : 'pianoSetup.micMissingHint'), [{ key: 'pianoSetup.again', onClick: () => this.startMic() }]);
    if (heard === null) return this.question(t(MIC_NOTES[state]), t(`pianoSetup.${hint}`), []);
    this.question(t('pianoSetup.micHeard', { key: keyName(heard) }), t(this.failed ? 'admin.failed' : 'pianoSetup.micShown'), [
      { key: 'pianoSetup.micSave', onClick: () => void this.saveMic() },
      { key: 'pianoSetup.no', onClick: () => { this.listenAgain('micWrong'); this.redraw(); } },
    ]);
  }

  private drawQuestion(): void {
    const { walk } = this;
    const yes = { key: 'pianoSetup.yes', onClick: () => this.tell({ kind: 'yes' }) } as const;
    const no = { key: 'pianoSetup.no', onClick: () => this.tell({ kind: 'no' }) } as const;
    const again = { key: 'pianoSetup.again', onClick: () => { this.ask(); this.redraw(); } } as const;
    const dark = { key: 'pianoSetup.noneLit', onClick: no.onClick } as const;
    switch (walk.step) {
      case 'low': return this.question(t('pianoSetup.low'), t('pianoSetup.lowHint'), []);
      case 'high': return this.question(t('pianoSetup.high'), t(walk.wrongKey ? 'pianoSetup.highWrong' : 'pianoSetup.highHint'), [{ key: 'pianoSetup.lowAgain', onClick: no.onClick }]);
      case 'ends': {
        const { keys, odd, shift } = readEnds(walk.low!, walk.high!);
        const hint = odd ? 'pianoSetup.oddHint' : shift % 12 === 0 ? 'pianoSetup.octaveHint' : 'pianoSetup.shiftedHint';
        return this.question(odd ? t('pianoSetup.odd', { keys }) : t('pianoSetup.shifted', { n: shiftMark(shift) }), t(hint),
          [{ key: 'pianoSetup.endsAgain', onClick: no.onClick }, { key: 'pianoSetup.keep', onClick: yes.onClick }]);
      }
      case 'hasLights': return this.question(t('pianoSetup.hasLights'), t('pianoSetup.hasLightsHint'), [yes, no]);
      case 'lights': return this.question(t('pianoSetup.lights'), walk.wrongKey ? t('pianoSetup.notLit') : walk.lightVelocity === PIANO_SETUP_RULES.lightLoud ? t('pianoSetup.lightsLoud') : '', [dark]);
      case 'lightsCheck': return this.question(t('pianoSetup.lightsCheck'), '', [dark]);
      case 'sound': return this.question(t('pianoSetup.sound'), t('pianoSetup.soundHint', { n: walk.tried + 1, of: soundChannels(walk).length }), [yes, no, again]);
      case 'click': return this.question(t('pianoSetup.click'), t('pianoSetup.clickHint'), [yes, no, again]);
      case 'tap': {
        const start = { key: walk.wrongKey ? 'pianoSetup.again' : 'pianoSetup.tapStart', onClick: () => this.startTaps() } as const;
        const skip = { key: walk.delay ? 'pianoSetup.tapKeep' : 'pianoSetup.skip', onClick: no.onClick } as const;
        this.question(t('pianoSetup.tap'), t(this.taps ? 'pianoSetup.tapRunning' : walk.wrongKey ? 'pianoSetup.tapUneven' : 'pianoSetup.tapHint'), this.taps ? [skip] : [start, skip]);
        if (this.taps) this.drawTaps(tapMarks(this.taps.clicks, this.taps.heard, contextOf(this).audio.clock.nowMs()));
        return;
      }
      case 'review': return;
    }
  }

  /** One mark a click: listened to, played along with, gone by, or still to come. */
  private drawTaps(marks: readonly TapMark[]): void {
    const g = this.add.graphics();
    this.root.add(g);
    for (const [i, mark] of marks.entries()) {
      const x = MARGIN + i * TAP_MARKS.every;
      g.fillStyle(PALETTE[TAP_COLORS[mark]] ?? 0, 1).fillRect(x, TAP_MARKS.y, TAP_MARKS.size, TAP_MARKS.size);
    }
  }

  private question(text: string, hint: string, answers: readonly Answer[]): void {
    const room = this.px.width - 2 * MARGIN;
    this.label(MARGIN, QUESTION_Y, text, C.white).setScale(Math.min(QUESTION_SCALE, room / this.textWidth(text)));
    if (hint) this.label(MARGIN, HINT_Y, hint, C.cream, { maxWidth: room });
    this.answers(answers);
  }

  private answers(answers: readonly Answer[]): void {
    let x = MARGIN;
    for (const { key, onClick } of answers) {
      const label = t(key);
      const w = Math.max(44, this.textWidth(label) + 2 * ANSWER.side);
      this.button({ x: x + w / 2, y: ANSWER.y + ANSWER.h / 2, width: w, height: ANSWER.h, label, disabled: this.sounding, onClick });
      x += w + ANSWER.gap;
    }
    this.answersEnd = x;
  }

  /** What was found, a line each, before anything is kept. */
  private drawReview(setup: PianoSetup): void {
    const place = (piano: boolean) => t(piano ? 'pianoSetup.fromPiano' : 'pianoSetup.fromComputer');
    const rows: [StringKey, string][] = [
      ['pianoSetup.rowKeys', t('pianoSetup.keys', { keys: setup.high - setup.low + 1, low: keyName(setup.low), high: keyName(setup.high) })],
      ['pianoSetup.rowLights', t(setup.light ? 'pianoSetup.yes' : 'pianoSetup.no')],
      ['pianoSetup.rowSound', place(setup.sound !== null)],
      ['pianoSetup.rowClick', place(setup.drums)],
      ['pianoSetup.rowDelay', setup.delay ? t('pianoSetup.delay', { ms: setup.delay.lateMs }) : t('pianoSetup.notMeasured')],
    ];
    const top = PICTURE.y + PICTURE.h + 6;
    const names = Math.max(...rows.map(([key]) => this.textWidth(t(key)))) + 10;
    rows.forEach(([key, value], i) => {
      this.label(MARGIN, top + i * ROW, t(key), C.dim);
      this.label(MARGIN + names, top + i * ROW, value, C.white);
    });
    const note = this.failed ? t('admin.failed') : this.walk.echo ? t('pianoSetup.echo') : '';
    if (note) this.label(MARGIN, ANSWER.y + ANSWER.h + 6, note, C.orangeLight, { maxWidth: this.px.width - 2 * MARGIN });
    this.answers([
      { key: 'pianoSetup.save', onClick: () => void this.save(setup) },
      { key: 'pianoSetup.tapAgain', onClick: () => this.tell({ kind: 'tapAgain' }) },
      ...(this.openedAtReview ? [{ key: 'pianoSetup.restart', onClick: () => { this.begin(true); this.redraw(); } } as const] : []),
    ]);
  }

  private async saveMic(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    const kept = await this.chooseKeyboard('acoustic');
    this.saving = false;
    if (!this.scene.isActive()) return;
    if (!kept) { this.failed = true; this.redraw(); return; }
    startScene(this, 'admin', { status: t('pianoSetup.micSaved') });
  }

  /** The keyboard this computer hears, by cable or through the microphone; whether it was kept. */
  private async chooseKeyboard(keyboard: KeyboardChoice): Promise<boolean> {
    const context = contextOf(this);
    if (context.adminSettings.keyboard === keyboard) return true;
    const kept = await context.admin.setKeyboard(keyboard).then(() => true).catch(() => false);
    if (!kept) return false;
    context.adminSettings = { ...context.adminSettings, keyboard };
    // a piano heard both by its cable and through the microphone would play every key twice; and a page left while this was
    // written has turned the microphone off
    context.microphone?.setOn(keyboard === 'acoustic');
    return true;
  }

  private async save(setup: PianoSetup): Promise<void> {
    const { pianos } = contextOf(this);
    if (this.saving || !this.piano || !pianos) return;
    this.saving = true;
    const kept = await pianos.save(this.piano.key, setup).then(() => this.chooseKeyboard('ez-220')).catch(() => false);
    this.saving = false;
    if (!this.scene.isActive()) return;
    if (!kept) { this.failed = true; this.redraw(); return; }
    if (this.from === 'admin') startScene(this, 'admin', { status: t('pianoSetup.saved') });
    else startScene(this, 'profiles');
  }

  /** The piano from its lowest key to its highest, 88 keys until they are known; an arrow over the end key asked for. */
  private drawPiano(box: Rect): void {
    const { walk } = this;
    const known = walk.low !== null && walk.high !== null;
    const low = known ? walk.low : 21, high = known ? walk.high : 108;
    this.drawKeys(box, low, high, walk.step === 'low' ? low : walk.step === 'high' ? high : null);
  }

  private drawKeys(box: Rect, low: number, high: number, asked: number | null): void {
    const g = this.add.graphics();
    this.root.add(g);
    const line = PALETTE[C.ink] ?? 0, ivory = PALETTE[C.cream] ?? 0xffffff, mark = PALETTE[C.orangeLight] ?? 0xffaa00;
    const keys = pianoPicture(low, high, box);
    for (const key of keys) {
      g.fillStyle(key.midi === asked ? mark : key.white ? ivory : line, 1).fillRect(key.rect.x, key.rect.y, key.rect.w, key.rect.h);
      if (key.white) g.lineStyle(0.4, line, 1).strokeRect(key.rect.x, key.rect.y, key.rect.w, key.rect.h);
    }
    const end = keys.find((k) => k.midi === asked)?.rect;
    if (end) this.arrow(g, end.x + end.w / 2, box.y - 2, mark);
  }

  private arrow(g: Phaser.GameObjects.Graphics, x: number, y: number, colour: number): void {
    g.fillStyle(colour, 1).fillTriangle(x - 4, y - 6, x + 4, y - 6, x, y);
  }
}
