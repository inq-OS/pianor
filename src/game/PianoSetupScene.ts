import type Phaser from 'phaser';
import { midiToSpelling } from '../core/chart/pitch';
import { noteLabel } from '../core/text/noteName';
import { pianoPicture } from '../core/layout/pianoPicture';
import type { Rect } from '../core/layout/rect';
import { readEnds, type PianoSetup } from '../core/piano/pianoSetup';
import { checkKey, EchoEar, lightKeys, likelyChannels, PIANO_SETUP_RULES, setupOf, soundChannels, startWalk, walkOn, type SetupEvent, type SetupStep, type SetupWalk } from '../core/piano/setupWalk';
import { KEYBOARD_CLICK } from '../core/sound/keyboardClick';
import { t, type StringKey } from '../core/text/strings';
import { MIDI_SOURCE, VIRTUAL_SOURCE, type AttachedPiano } from '../io/keyboard';
import { guardAdmin } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelScene } from './ui/pixel/PixelScene';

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
const ROW = 13;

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
const PAGES: readonly (readonly SetupStep[])[] = [['low'], ['high', 'ends'], ['hasLights', 'lights', 'lightsCheck'], ['sound'], ['click'], ['review']];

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
  /** The piano's keys answer the setup's own questions here (ft_1_90 rule 12). */
  protected override pianoFree(): boolean {
    return false;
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
    this.failed = false;
    this.saving = false;
  }

  override create(): void {
    this.begin();
    super.create();
    if (this.from === 'admin') guardAdmin(this);
    const { keyboard, pianos } = contextOf(this);
    const offNotes = keyboard.onNote((event) => {
      if (event.kind !== 'on' || (event.source !== MIDI_SOURCE && event.source !== VIRTUAL_SOURCE)) return;
      if (this.ear.heard(event.midi, performance.now())) {
        if (this.ear.proven) this.tell({ kind: 'echo' });
        return;
      }
      this.tell({ kind: 'key', midi: event.midi });
    });
    const offPiano = pianos?.onChange(() => {
      this.pianoChanged(pianos.attached());
      this.redraw();
    });
    this.events.once('shutdown', () => { offNotes(); offPiano?.(); this.darken(); });
  }

  /**
   * The cable went out or in. The same piano goes on at the question it was at. A piano switched on shows its way in a moment
   * before its way out, so one that can be sent to only now begins its walk again.
   */
  private pianoChanged(now: AttachedPiano | null): void {
    if (now && (now.key !== this.piano?.key || (now.canSend && !this.walk.canSend))) return this.begin();
    const was = this.connected;
    this.connected = now !== null && now.canSend === this.walk.canSend;
    if (!this.connected) this.backWanted = false;
    if (!this.connected || was) return;
    this.darken();
    this.ask();
  }

  /** The walk from its first question, for the piano attached now. */
  private begin(): void {
    this.darken();
    this.piano = contextOf(this).pianos?.attached() ?? null;
    this.ear = new EchoEar();
    this.failed = false;
    this.past = [];
    this.sounding = false;
    this.backWanted = false;
    this.connected = this.piano !== null;
    const { piano } = this;
    this.walk = startWalk({ canSend: piano?.canSend ?? false, ...(piano ? { channels: likelyChannels(piano) } : {}) });
  }

  /** One question back, to answer it again; from the first question, out. */
  protected override back(): void {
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
    this.darken();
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
      const note = i === 0 ? KEYBOARD_CLICK.accentNote : KEYBOARD_CLICK.beatNote;
      const at = start + i * CLICKS.everyMs;
      this.send([DRUM_ON, note, i === 0 ? KEYBOARD_CLICK.accentVelocity : KEYBOARD_CLICK.beatVelocity], at);
      this.send([DRUM_OFF, note, 0], at + CLICKS.heldMs);
    }
    this.soundsFor(AHEAD_MS + (CLICKS.count - 1) * CLICKS.everyMs + CLICKS.heldMs);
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

  private send(data: number[], atMs?: number): void {
    contextOf(this).pianos?.send(data, atMs);
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    this.label(MARGIN, TITLE_Y, t('pianoSetup.title'), C.gold, { big: true });
    if (!this.piano || !this.connected) {
      this.label(MARGIN, QUESTION_Y, t('pianoSetup.none'), C.white, { maxWidth: width - 2 * MARGIN });
      return;
    }
    const name = this.piano.name || t('pianoSetup.unnamed');
    const { walk } = this;
    // which page of how many, after the piano's name
    const pages = walk.canSend ? PAGES : PAGES.filter((steps) => steps.some((s) => s === 'low' || s === 'high' || s === 'review'));
    const page = `${pages.findIndex((steps) => steps.includes(walk.step)) + 1}/${pages.length}`;
    const corner = `${name}  ${page}`;
    this.label(width - MARGIN - this.textWidth(corner), TITLE_Y, corner, C.dim);
    const setup = setupOf(walk);
    this.drawPiano({ x: MARGIN, y: PICTURE.y, w: width - 2 * MARGIN, h: PICTURE.h });
    if (setup) this.drawReview(setup);
    else this.drawQuestion();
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
        const n = shift > 0 ? `+${shift}` : `−${-shift}`;
        return this.question(odd ? t('pianoSetup.odd', { keys }) : t('pianoSetup.shifted', { n }), t(hint),
          [{ key: 'pianoSetup.endsAgain', onClick: no.onClick }, { key: 'pianoSetup.keep', onClick: yes.onClick }]);
      }
      case 'hasLights': return this.question(t('pianoSetup.hasLights'), t('pianoSetup.hasLightsHint'), [yes, no]);
      case 'lights': return this.question(t('pianoSetup.lights'), walk.wrongKey ? t('pianoSetup.notLit') : walk.lightVelocity === PIANO_SETUP_RULES.lightLoud ? t('pianoSetup.lightsLoud') : '', [dark]);
      case 'lightsCheck': return this.question(t('pianoSetup.lightsCheck'), '', [dark]);
      case 'sound': return this.question(t('pianoSetup.sound'), t('pianoSetup.soundHint', { n: walk.tried + 1, of: soundChannels(walk).length }), [yes, no, again]);
      case 'click': return this.question(t('pianoSetup.click'), t('pianoSetup.clickHint'), [yes, no, again]);
      case 'review': return;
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
  }

  /** What was found, a line each, before anything is kept. */
  private drawReview(setup: PianoSetup): void {
    const place = (piano: boolean) => t(piano ? 'pianoSetup.fromPiano' : 'pianoSetup.fromComputer');
    const rows: [StringKey, string][] = [
      ['pianoSetup.rowKeys', t('pianoSetup.keys', { keys: setup.high - setup.low + 1, low: keyName(setup.low), high: keyName(setup.high) })],
      ['pianoSetup.rowLights', t(setup.light ? 'pianoSetup.yes' : 'pianoSetup.no')],
      ['pianoSetup.rowSound', place(setup.sound !== null)],
      ['pianoSetup.rowClick', place(setup.drums)],
    ];
    const top = PICTURE.y + PICTURE.h + 6;
    const names = Math.max(...rows.map(([key]) => this.textWidth(t(key)))) + 10;
    rows.forEach(([key, value], i) => {
      this.label(MARGIN, top + i * ROW, t(key), C.dim);
      this.label(MARGIN + names, top + i * ROW, value, C.white);
    });
    const note = this.failed ? t('admin.failed') : this.walk.echo ? t('pianoSetup.echo') : '';
    if (note) this.label(MARGIN, ANSWER.y + ANSWER.h + 6, note, C.orangeLight, { maxWidth: this.px.width - 2 * MARGIN });
    this.answers([{ key: 'pianoSetup.save', onClick: () => void this.save(setup) }]);
  }

  private async save(setup: PianoSetup): Promise<void> {
    const { pianos } = contextOf(this);
    if (this.saving || !this.piano || !pianos) return;
    this.saving = true;
    const kept = await pianos.save(this.piano.key, setup).then(() => true).catch(() => false);
    this.saving = false;
    if (!this.scene.isActive()) return;
    if (!kept) { this.failed = true; this.redraw(); return; }
    if (this.from === 'admin') startScene(this, 'admin', { status: t('pianoSetup.saved') });
    else startScene(this, 'profiles');
  }

  /** The piano from its lowest key to its highest, 88 keys until they are known; an arrow over the end key asked for. */
  private drawPiano(box: Rect): void {
    const { walk } = this;
    const g = this.add.graphics();
    this.root.add(g);
    const known = walk.low !== null && walk.high !== null;
    const low = known ? walk.low : 21, high = known ? walk.high : 108;
    const line = PALETTE[C.ink] ?? 0, ivory = PALETTE[C.cream] ?? 0xffffff, mark = PALETTE[C.orangeLight] ?? 0xffaa00;
    const keys = pianoPicture(low, high, box);
    const asked = walk.step === 'low' ? low : walk.step === 'high' ? high : null;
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
