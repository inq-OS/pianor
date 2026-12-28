import type Phaser from 'phaser';
import { placeTags, signSpot, tagTail } from '../../../core/layout/navTags';
import type { Rect } from '../../../core/layout/rect';
import { backKey, callKeys, chooseKeys, navClosed, navIdle, navKey, navOpened, NAV_CLOSED, nextKey, PIANO_NAV_RULES, samePage, tagPages, type EndKeys, type NavAsk, type NavScreen, type NavState } from '../../../core/navigation/pianoNavigation';
import { navStaves, staffKeys, staffOf, type NavStaff } from '../../../core/navigation/navStaves';
import type { PracticeRecord } from '../../../core/trainer/noteBook';
import { letterText, whiteKeyLetter } from '../../../core/young/colours';
import { youngHelpOn, type YoungPlayer } from '../../../core/young/youngPlayer';
import { AUTOPLAY_SOURCE, type NoteEvent } from '../../../core/judge/types';
import { contextOf } from '../../context';
import { keyLightsOnDevice } from '../../keyLightsOnDevice';
import { C, css, PALETTE } from '../pixel/palette';
import { STAFF_FONT } from '../staff/staffFont';
import { drawBubble, letterStyle } from '../young/colourDraw';
import { PIANO_PRESSED } from './pianoPressed';
import { SharpImage } from '../sharp/SharpImage';
import type { SharpIcon } from '../sharp/shapes';
import { END_SIGN, endSign, NAV_SMALL, NAV_TAG, navHead, navTag, type EndSign } from '../sharp/pianoNavShapes';

/** Something on the screen the player can press, as the piano navigation sees it. */
export interface PianoTarget {
  /** Tells it from the others when the screen is drawn again. */
  readonly name: string;
  /** Where it is now, in layout cells of the main area. */
  readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly disabled?: boolean;
  /** Keeps its key although it takes no press now (a number at its end): no tag, and the key does nothing. */
  readonly idle?: boolean;
  /** The middle of its tag, on a line of a list: the tag is then a small one, on that line. `tail`: it stands off its thing and points at it. */
  readonly smallTagAt?: { readonly x: number; readonly y: number; readonly tail?: boolean };
  /** A cell of the letter board, drawn with these words under its tag (`PianoWriting`). */
  readonly cell?: string;
  /** On a screen that plays, chosen by its note twice in a row: the way out, whose note may be the piece's own. */
  readonly twice?: boolean;
  /** On a screen that plays, the notes come up again after the press, for one press after another (a step of the tempo). */
  readonly stays?: boolean;
  /** Its place among the notes where that is not from left to right: the bars of a staff follow one another over its lines. */
  readonly order?: number;
  press(): void;
  /** Its key went down (true) or it is let go again: the ring and the name, as with the pointer on it. */
  point(on: boolean): void;
}

/** What a screen that plays does as it is paused for the notes, and as it goes on. */
export interface PianoPlay {
  /** Whether the student plays there now. */
  readonly when?: () => boolean;
  readonly held?: () => void;
  /** Just before a thing chosen is pressed; `back` follows unless the press led elsewhere. */
  readonly pressing?: () => void;
  readonly back?: () => void;
  /** A layer (a bug report, the help) stood over a play that `when` keeps from the notes, a bar that runs: it is asked anew, as the hands had left the keys. */
  readonly anew?: () => void;
  /** The thing chosen asks for another (the last bar of a section after the first): the notes come up again for it, on their first page. */
  readonly asks?: () => boolean;
  /** The music goes on under the notes (a band that waits for nobody): only the keys are the notes'. */
  readonly runs?: boolean;
}

/** What the navigation needs of the screen it stands on (`PixelScene`). */
export interface PianoScreen {
  readonly scene: Phaser.Scene;
  /** False while the piano's keys are music here (an exchange), or the screen is leaving. */
  free(): boolean;
  /** A screen that plays (practice, a trainer; rule 11): it is paused and hears no key while the notes are up. Null on any other. */
  plays(): PianoPlay | null;
  /** Whether a menu is open over the screen: the notes then stay up for its choices. */
  menu(): boolean;
  targets(): readonly PianoTarget[];
  /** How many of them stand on the first page at most. */
  firstPage(): number;
  /** The screen everything else is entered from: there is nowhere to go back to, and coming home keeps the notes away, for practising freely. */
  home(): boolean;
  /**
   * The screen only asks now, and the piano has nothing else to do: the notes stand without the call, on these end keys. Null
   * on any other.
   */
  asking(): EndKeys | null;
  /** The piano's lights are left alone, since how they are lit is not known yet (a piano being set up). */
  dark(): boolean;
  /** Go back one step. */
  back(): void;
  /** The notes were put away: what was half chosen with them is given up. */
  closed(): void;
  /** Where tags may stand, in layout cells, and the screen's place and scale. */
  view(): { readonly area: Rect; readonly x: number; readonly y: number; readonly scale: number; /** The foot of the end keys' signs. */ readonly signFoot: number; /** The line whose things alone have notes: the rest is dimmed. */ readonly line?: Rect; /** The letter board. */ readonly board?: Rect };
}

/** The `source` of the keys heard by the microphone: a note let go is not heard for sure, so an acoustic piano does not navigate. */
const DEAF_SOURCES: readonly string[] = [AUTOPLAY_SOURCE, 'microphone'];
/** Over a menu, a talk and every other layer of the screen. */
const DEPTH = 1500;
/** A choice made from the piano keeps the notes up on the screen it opens, when that comes this soon. */
const CARRY_MS = 4000;
const EDGE = 2;
const VEIL = 0.4;
/** Registry key: the page (and the turn of the staves) a `stays` thing was pressed on, and when, for a screen that starts anew with the press. */
const STAY_KEY = 'pianoNavStays';
/** Registry key: when a choice was last made from the piano (page time). */
export const CARRY_KEY = 'pianoNavPressedAt';
/** Registry key: how many times notes came up, so the staves take turns (`staffOf`). */
const VISIT_KEY = 'pianoNavVisits';
/** Registry key: what a player reads, as last read, for a screen whose notes are up before its own reading is done. */
const RECORD_KEY = 'pianoNavRecord';

/**
 * The piano's keys as the way round a screen (ft_1_90): the state machine is `core/navigation/pianoNavigation.ts`; this hears
 * the keyboard, draws the notes over the things of the screen, lights the keys that do something, and passes the asks on. One
 * per run of a screen, made by `PixelScene`, so no screen has code of its own for it.
 */
export class PianoNavigator {
  private state: NavState = NAV_CLOSED;
  private pages: number[][] = [];
  private targets: readonly PianoTarget[] = [];
  private shown = '';
  private layer: Phaser.GameObjects.Container | null = null;
  private tails: Phaser.GameObjects.Graphics | null = null;
  private tags: { readonly box: Phaser.GameObjects.Container; readonly at: number; readonly note: SharpImage; readonly midi: number; readonly dx: number; readonly dy: number }[] = [];
  private pointed: PianoTarget | null = null;
  /** The clef of the notes drawn. */
  private clef: NavStaff['clef'] = 'treble';
  private lit = false;
  /** The `twice` thing whose note was played once. */
  private armed: string | null = null;
  /** The keys of this screen that plays are the notes' now. */
  private stopped = false;
  /** This screen was paused for it (not one whose music `runs`). A pause comes only with the next step, so what was asked is kept here. */
  private paused = false;
  /** A play began with the notes up: they come up again after it (rule 7). */
  private after = false;
  /** A thing chosen on a screen that plays: pressed once the screen runs again, `steps` later looked at for what came of it. */
  private chosen: { readonly target: PianoTarget; steps: number } | null = null;
  /** Where a thing was just pressed: the page and the things on the screen then. */
  private pressedOn: { readonly page: number; readonly names: readonly string[] } | null = null;
  /** When the sign of the calling keys shows, once the playing has paused. */
  private hintFrom = -Infinity;
  private young: YoungPlayer | undefined;
  /** Which turn of the staves this is, and those it has: both stay as they are until the notes come up anew. */
  private visit = 0;
  private staves: readonly NavStaff[] | null = null;

  constructor(private readonly screen: PianoScreen) {
    const { scene } = screen, context = contextOf(scene);
    const { keyboard } = context;
    const off = keyboard.onEveryKey?.((event, asked) => this.hear(event, asked)) ?? keyboard.onNote((event) => void this.hear(event));
    const update = () => this.update();
    // the game's step, not the screen's: a paused screen has none
    scene.game.events.on('poststep', update);
    // the hand is on the mouse, the glass or the laptop's keys: the notes go away
    const away = () => {
      this.after = false;
      scene.registry.remove(CARRY_KEY);
      this.close();
    };
    // on the window: a paused screen hears no pointer; the on-screen piano is no part of the picture
    const pressed = (e: PointerEvent) => { if (e.target === scene.game.canvas) away(); };
    window.addEventListener('pointerdown', pressed, true);
    const key = (e: KeyboardEvent) => { if (/^(Arrow|Enter$|Escape$|Tab$| $)/.test(e.key)) away(); };
    // let go, not pressed: the screen's own handlers keep a pressed key to themselves
    window.addEventListener('keyup', key, true);
    // an overlay over this screen closed by a note: its notes come up again here
    const resumed = () => { if (!this.stopped && !this.chosen && !this.screen.plays()) this.carried(); };
    scene.events.on('resume', resumed);
    let here = true;
    scene.events.once('shutdown', () => {
      here = false;
      off();
      scene.events.off('resume', resumed);
      scene.game.events.off('poststep', update);
      window.removeEventListener('pointerdown', pressed, true);
      window.removeEventListener('keyup', key, true);
      if (this.stopped) keyboard.shut?.(false);
      this.stopped = false;
      this.chosen = null;
      this.close();
    });
    void context.profiles.curriculumOf?.(context.profiles.profile.id).then((curriculum) => { if (here) this.young = curriculum?.young; }).catch(() => undefined);
    const player = context.profiles.profile.id;
    void context.profiles.practiceRecordOf?.().then((record) => scene.registry.set(RECORD_KEY, { player, record })).catch(() => undefined);
    this.carried();
  }

  /** The notes come up anew: the next staff's turn. */
  private turn(): void {
    const { registry } = this.screen.scene;
    this.visit = ((registry.get(VISIT_KEY) as number | undefined) ?? -1) + 1;
    this.staves = null;
    registry.set(VISIT_KEY, this.visit);
  }

  /** The staff the notes of the page shown stand on. */
  private staff(ends: EndKeys): NavStaff {
    if (!this.staves) {
      const { profiles } = contextOf(this.screen.scene), known = this.screen.scene.registry.get(RECORD_KEY) as { player: string; record: PracticeRecord } | undefined;
      this.staves = navStaves(ends, profiles.learnSettings?.pianoStaves, known?.player === profiles.profile.id ? known.record : null);
    }
    return staffOf(this.staves, this.visit, this.state.page);
  }

  /** The notes are up from the start where a note led here (rule 7). */
  private carried(): void {
    const at = this.screen.scene.registry.get(CARRY_KEY) as number | undefined;
    if (at !== undefined && performance.now() - at < CARRY_MS && this.ends() && !this.screen.home()) {
      this.turn();
      this.state = navOpened(this.state, performance.now());
    }
  }

  /** A screen that asked for keys of the piano for itself, after a note was chosen (`up`), gives them back. */
  comeUp(): void {
    this.turn();
    this.state = navOpened(this.state, performance.now());
  }

  get up(): boolean {
    return this.state.open;
  }

  /** Whether the notes are up, on which keys the things stand, and the page: for the tests. */
  get now(): { open: boolean; page: number; pages: number; hint: boolean; on: Record<number, string> } {
    const up = this.layer !== null && this.state.open;
    return { open: up, page: this.state.page, pages: this.pages.length, hint: this.layer !== null && !this.state.open, on: up ? Object.fromEntries(this.tags.filter((t) => !this.targets[t.at]!.idle).map((t) => [t.midi, this.targets[t.at]!.name])) : {} };
  }

  private ends(): EndKeys | null {
    return PIANO_NAV_RULES.on ? this.screen.asking() ?? contextOf(this.screen.scene).pianoEnds?.() ?? null : null;
  }

  private usable(): boolean {
    const { scene } = this.screen;
    if (this.chosen) return false;
    return this.stopped || (scene.sys.isActive() && !scene.sys.isPaused() && this.screen.free() && this.screen.plays()?.when?.() !== false);
  }

  /** Answers whether this screen plays and may be called (`KeyWatch`). */
  private hear(event: NoteEvent, asked = false): boolean {
    const ends = this.ends();
    if (!ends || DEAF_SOURCES.includes(event.source)) return false;
    if (!this.usable()) {
      // the keys are music: heard only so that one still down when the screen is free again chooses nothing
      this.state = navClosed(navKey(NAV_CLOSED, { down: false, midi: event.midi, ms: performance.now() }, this.keysOf(ends)).state);
      return false;
    }
    if (this.state.open) this.look(ends);
    const next = navKey(this.state, { down: event.kind === 'on' && event.velocity > 0, midi: event.midi, ms: performance.now() }, this.keysOf(ends));
    ({ state: this.state } = next);
    const plays = this.screen.plays() !== null;
    // the chord the piece waits for, though it is the call
    if (asked && plays) this.state = { ...this.state, called: false };
    this.answer(next.ask);
    return plays;
  }

  /** A screen that plays stops under the notes, and no key reaches it. */
  private stop(): void {
    const play = this.screen.plays();
    if (!play || this.stopped) return;
    this.stopped = true;
    contextOf(this.screen.scene).keyboard.shut?.(true);
    play.held?.();
    this.paused = play.runs !== true;
    if (this.paused) this.screen.scene.scene.pause();
  }

  /** The screen runs again; `back`: and goes on with its play. */
  private go(back: boolean): void {
    if (!this.stopped) return;
    this.stopped = false;
    contextOf(this.screen.scene).keyboard.shut?.(false);
    if (this.paused) this.screen.scene.scene.resume();
    this.paused = false;
    if (back) this.screen.plays()?.back?.();
  }

  /** The choice made on a screen that plays: the press once it runs again, then the play goes on, unless a menu, another screen or a new run came of it. */
  private carryOut(): void {
    const { chosen } = this, { scene } = this.screen;
    if (!chosen) return;
    chosen.steps++;
    if (chosen.steps === 2) {
      this.screen.plays()?.pressing?.();
      return chosen.target.press();
    }
    if (chosen.steps < 5) return;
    this.chosen = null;
    if (!scene.sys.isActive() || scene.sys.isPaused()) return;
    if (chosen.target.stays) {
      this.comeBack();
      if (this.stopped) return;
    }
    // the play was left and its screen is still here: what comes after it has its notes up (rule 7)
    const play = this.screen.plays();
    if (play && !this.screen.menu() && !play.asks?.()) return play.back?.();
    if (!play && this.screen.home()) return;
    this.state = navOpened(this.state, performance.now());
    this.stop();
  }

  private keysOf(ends: EndKeys): NavScreen {
    return { ends, keys: staffKeys(ends, this.staff(ends), this.pages[this.state.page]?.length ?? 0), pages: this.pages.length };
  }

  private answer(ask: NavAsk): void {
    if (ask.kind === 'none') return;
    const { armed } = this;
    if (ask.kind !== 'point') this.armed = null;
    else if (ask.at === null || this.targetAt(ask.at)?.name !== armed) this.armed = null;
    if (ask.kind === 'hint') {
      // no sign over the notes somebody reads
      if (this.screen.plays()) return;
      this.hintFrom = performance.now() + PIANO_NAV_RULES.hintPauseS * 1000;
      return;
    }
    if (ask.kind === 'point') return this.point(ask.at);
    if (ask.kind === 'close') return this.close();
    if (ask.kind === 'press') {
      const target = this.targetAt(ask.at);
      if (target?.idle) return this.point(null);
      if (this.stopped && target?.twice && armed !== target.name) {
        // its ring and its lit note stay: the same key again goes there
        this.armed = target.name;
        this.showTags();
        return;
      }
      this.point(null);
      this.carry();
      if (this.stopped) {
        if (target?.stays) this.screen.scene.registry.set(STAY_KEY, { page: this.state.page, visit: this.visit, staves: this.staves, at: performance.now() });
        this.state = navClosed(this.state);
        this.wipe();
        this.go(false);
        this.chosen = target ? { target, steps: 0 } : null;
        return;
      }
      this.pressedOn = { page: this.state.page, names: this.targets.map((t) => t.name) };
      this.state = navOpened(this.state, performance.now());
      this.wipe();
      return target?.press();
    }
    if (ask.kind === 'back') {
      if (this.screen.home()) return this.close();
      this.carry();
      this.wipe();
      return this.screen.back();
    }
    if (ask.kind === 'open') this.turn();
    // `open` and `page`: drawn on the next frame
    this.wipe();
    this.stop();
  }

  private targetAt(at: number): PianoTarget | undefined {
    return this.targets[this.pages[this.state.page]?.[at] ?? -1];
  }

  /** The notes come up again on the page they were on, after a `stays` press. */
  private comeBack(): void {
    const { registry } = this.screen.scene, stay = registry.get(STAY_KEY) as { page: number; visit: number; staves: readonly NavStaff[] | null; at: number } | undefined;
    if (!stay || this.stopped || !this.screen.plays() || !this.usable()) return;
    registry.remove(STAY_KEY);
    if (performance.now() - stay.at > CARRY_MS) return;
    this.state = { ...navOpened(this.state, performance.now()), page: stay.page };
    // one step after another by the same key
    ({ visit: this.visit, staves: this.staves } = stay);
    this.stop();
  }

  private carry(): void {
    this.screen.scene.events.emit(PIANO_PRESSED);
    this.screen.scene.registry.set(CARRY_KEY, performance.now());
  }

  private point(at: number | null): void {
    this.pointed?.point(false);
    const target = at === null ? undefined : this.targetAt(at);
    this.pointed = target?.idle ? null : target ?? null;
    this.pointed?.point(true);
    this.showTags();
  }

  private showTags(): void {
    for (const tag of this.tags) tag.note.show(this.tagOf(tag.midi, tag.at), new Map());
  }

  private tagOf(midi: number, at: number): SharpIcon {
    const target = this.targets[at]!;
    return navTag(midi, target === this.pointed, this.coloured(), target.twice && this.stopped ? (this.armed === target.name ? 1 : 0) : null, this.clef);
  }

  private coloured(): boolean {
    return this.young !== undefined && youngHelpOn(this.young, 'staffColours');
  }

  /** Puts the notes away on a screen that stands still under them, for a bug report over it (ft_1_16); false when none does. */
  putAway(): boolean {
    if (!this.stopped || this.chosen) return false;
    this.close();
    return true;
  }

  private close(): void {
    this.point(null);
    this.state = navClosed(this.state);
    this.hintFrom = -Infinity;
    this.wipe();
    this.screen.closed();
    this.go(true);
  }

  /** Reads the screen's things; when they are others than the ones shown, their notes are given out anew. */
  private look(ends: EndKeys): void {
    const before = this.targets.map((t) => t.name);
    this.targets = this.screen.targets();
    const { pressedOn } = this;
    this.pressedOn = null;
    // a step pressed again and again (a number of a form) keeps its note
    if (pressedOn && samePage(pressedOn.names, this.targets.map((t) => t.name))) this.state = { ...this.state, page: pressedOn.page };
    const { scale, area, signFoot } = this.screen.view();
    const shown = JSON.stringify([this.targets.map((t) => [t.name, t.disabled === true, t.idle === true]), scale, area, signFoot]);
    if (shown === this.shown) return;
    if (this.shown !== '') {
      // a note played as the things change could be meant for another one
      this.pointed = null;
      // the page stays where a band plays on (its screen changes by itself) and where one word of the screen turned
      const stays = (this.stopped && !this.paused) || samePage(before, this.targets.map((t) => t.name));
      this.state = { ...navOpened(this.state, performance.now()), page: stays ? this.state.page : 0 };
    }
    this.wipe();
    this.shown = shown;
    this.pages = tagPages(this.targets.map((t) => ({ ...t.rect, ...(t.order === undefined ? {} : { x: t.order, width: 0 }), disabled: t.disabled === true })), chooseKeys(ends).length, this.screen.firstPage());
    if (this.state.page >= this.pages.length) this.state = { ...this.state, page: 0 };
  }

  /** Nobody has touched a key for long; a screen that only asks waits for its answer, with its notes up from the start. */
  private idle(now: number): boolean {
    return this.screen.asking() === null && navIdle(this.state, now);
  }

  private update(): void {
    this.carryOut();
    this.comeBack();
    this.standForAnswer();
    const now = performance.now(), ends = this.ends();
    if (!ends || !this.usable()) {
      // the piano whose keys were known is gone: nothing could put the notes away any more
      if (this.stopped || (!ends && this.state.open)) this.close();
      else if (this.layer || this.lit) this.wipe();
      return;
    }
    // a screen that plays never comes with its notes up, but one that is all choices does
    if (this.state.open && !this.stopped && this.screen.plays()) {
      if (this.screen.home()) {
        this.close();
        this.after = true;
      } else this.stop();
    }
    // the band has ended under the notes: its keys are the screen's again
    if (this.stopped && !this.paused && (this.screen.plays()?.when?.() ?? this.screen.plays() !== null) === false) this.close();
    if (this.after && !this.stopped && !this.screen.plays()) {
      this.after = false;
      if (!this.screen.home()) this.state = navOpened(this.state, now);
    }
    if (this.state.open) {
      // a play that waits goes on only when somebody is there
      if (!this.stopped && this.idle(now)) return this.close();
      this.look(ends);
      if (!this.layer) this.drawNotes(ends);
      this.follow();
    } else if (now >= this.hintFrom && now < this.hintFrom + PIANO_NAV_RULES.hintS * 1000) {
      if (!this.layer) this.drawHint(ends);
    } else if (this.layer) this.wipe();
  }

  private standForAnswer(): void {
    if (this.screen.asking() !== null && !this.state.open && this.usable()) {
      this.turn();
      this.state = navOpened(this.state, performance.now());
    }
  }

  private wipe(): void {
    this.layer?.destroy(true);
    this.layer = null;
    this.tags = [];
    this.tails = null;
    this.shown = '';
    this.light([]);
  }

  /** Over whatever the screen itself lights (the next key of a paused piece), which shows again once these go. */
  private light(keys: readonly number[]): void {
    const context = contextOf(this.screen.scene), on = keys.length > 0 && PIANO_NAV_RULES.lights > 0 && !this.screen.dark() && keyLightsOnDevice(context);
    if (!on && !this.lit) return;
    this.lit = on;
    context.lights.showOver?.(on ? keys : null);
  }

  private newLayer(): Phaser.GameObjects.Container {
    const { x, y, scale } = this.screen.view();
    this.layer = this.screen.scene.add.container(x, y).setScale(scale).setDepth(DEPTH).setName('pianoNav');
    return this.layer;
  }

  private sign(end: 'low' | 'high', sign: EndSign, ends: EndKeys, keys: readonly number[]): Rect {
    const { area, scale, signFoot } = this.screen.view();
    const things = this.targets.filter((t) => t.cell === undefined).map(({ rect: { x, y, width: w, height: h } }): Rect => ({ x, y, w, h }));
    const at = signSpot({ x: end === 'low' ? area.x + EDGE : area.x + area.w - EDGE - END_SIGN.w, y: signFoot - EDGE - END_SIGN.h, ...END_SIGN }, area, things);
    this.layer!.add(new SharpImage(this.screen.scene, at.x, at.y, endSign(end, sign, ends, keys), new Map(), scale).setName(`pianoNav:${sign.does}`));
    return at;
  }

  private drawHint(ends: EndKeys): void {
    this.newLayer();
    const keys = callKeys(ends);
    this.sign('low', { does: 'open' }, ends, keys);
    this.light(keys);
  }

  private drawNotes(ends: EndKeys): void {
    const { scene } = this.screen, { area, scale } = this.screen.view(), page = this.pages[this.state.page] ?? [], staff = this.staff(ends), keys = staffKeys(ends, staff, page.length);
    this.clef = staff.clef;
    const layer = this.newLayer();
    // over a play the notes to choose from stand out from the notes to read, and the screen reads as waiting; a screen that is all choices needs neither
    if (this.stopped && this.screen.home()) layer.add(scene.add.rectangle(area.x, area.y, area.w, area.h, PALETTE[C.duskDeep], VEIL).setOrigin(0));
    this.dimAround(layer);
    this.drawBoard(layer, page);
    layer.add(this.tails = scene.add.graphics().setScale(1 / scale));
    const taken = [this.sign('low', { does: !this.screen.home() ? 'back' : this.paused ? 'on' : 'away' }, ends, [backKey(ends)])];
    if (this.pages.length > 1) taken.push(this.sign('high', { does: 'next', page: this.state.page, pages: this.pages.length }, ends, [nextKey(ends)]));
    const boxes = page.map((at): Rect => { const { x, y, width: w, height: h } = this.targets[at]!.rect; return { x, y, w, h }; });
    const coloured = this.coloured();
    const spots = placeTags(boxes, NAV_TAG, area, taken);
    this.tags = page.map((at, i) => {
      const middle = this.targets[at]!.smallTagAt, k = middle ? NAV_SMALL : 1;
      const place = middle ? { x: middle.x - (NAV_TAG.w * k) / 2, y: middle.y - (NAV_TAG.h * k) / 2 } : spots[i]!;
      const midi = keys[i]!, box = scene.add.container(place.x, place.y).setScale(k);
      const note = new SharpImage(scene, 0, 0, this.tagOf(midi, at), new Map(), scale);
      box.add(note);
      if (coloured) box.add(this.bubble(midi, scale));
      layer.add(box.setVisible(!this.targets[at]!.idle));
      return { box, at, note, midi, dx: place.x - boxes[i]!.x - boxes[i]!.w / 2, dy: place.y - boxes[i]!.y - boxes[i]!.h / 2 };
    });
    // the keys that do something now, all alike, so the light tells where to play but not which thing a key is
    this.light([backKey(ends), ...keys.filter((_, i) => !this.targets[page[i]!]!.idle), ...(this.pages.length > 1 ? [nextKey(ends)] : [])]);
  }

  /** The letters a text field is written with, a cell each, on a board of their own. */
  private drawBoard(layer: Phaser.GameObjects.Container, page: readonly number[]): void {
    const { scene } = this.screen, { board, scale } = this.screen.view();
    if (!board) return;
    layer.add(scene.add.rectangle(board.x, board.y, board.w, board.h, PALETTE[C.umberDark]).setOrigin(0));
    for (const at of page) {
      const { rect: r, cell = '' } = this.targets[at]!, lines = cell.split('\n').length;
      layer.add(scene.add.rectangle(r.x, r.y, r.width, r.height, PALETTE[C.cream]).setOrigin(0));
      const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round((lines > 1 ? 6.4 : 11) * scale)}px`, color: css(C.ink), align: 'center', lineSpacing: 0 };
      layer.add(scene.add.text(r.x + r.width / 2, r.y + r.height / 2, cell, style).setOrigin(0.5).setScale(1 / scale));
    }
  }

  /** The page dimmed but for the line chosen on it. */
  private dimAround(layer: Phaser.GameObjects.Container): void {
    const { area, line } = this.screen.view();
    if (!line) return;
    const top = line.y - 2, foot = line.y + line.h + 2;
    for (const [y, h] of [[area.y, top - area.y], [foot, area.y + area.h - foot]] as const) layer.add(this.screen.scene.add.rectangle(area.x, y, area.w, h, PALETTE[C.duskDeep], VEIL).setOrigin(0));
  }

  /** A young player's note: its bubble in its letter's colour, with the letter while the teacher keeps the letters on (ft_1_61). */
  private bubble(midi: number, scale: number): Phaser.GameObjects.GameObject[] {
    const { scene } = this.screen, letter = whiteKeyLetter(midi)!, set = this.young!.colours ?? 'classroom', head = navHead(midi, this.clef), r = 2.6;
    // drawn at the screen's own size and scaled back, so the outline is as fine as on the staff
    const g = scene.add.graphics({ x: head.x, y: head.y }).setScale(1 / scale);
    drawBubble(g, letter, set, 0, 0, r * scale, false);
    if (!youngHelpOn(this.young!, 'letters')) return [g];
    return [g, scene.add.text(head.x, head.y, letterText(letter, contextOf(scene).profiles.noteNaming), letterStyle(letter, set, r * scale)).setOrigin(0.5).setScale(1 / scale)];
  }

  /** The tags of things that walk go with them, and each tag's tail leads to its thing. */
  private follow(): void {
    const { area, scale } = this.screen.view(), tails = this.tails!.clear();
    for (const { box, at, dx, dy } of this.tags) {
      if (this.targets[at]!.idle) continue;
      const r = this.targets[at]!.rect;
      box.setPosition(
        Math.max(area.x, Math.min(area.x + area.w - NAV_TAG.w * box.scale, r.x + r.width / 2 + dx)),
        Math.max(area.y, Math.min(area.y + area.h - NAV_TAG.h * box.scale, r.y + r.height / 2 + dy)),
      );
      const small = this.targets[at]!.smallTagAt;
      const tail = small && !small.tail ? null : tagTail({ x: box.x, y: box.y, w: NAV_TAG.w * box.scale, h: NAV_TAG.h * box.scale }, { x: r.x, y: r.y, w: r.width, h: r.height });
      if (!tail) continue;
      const [x1, y1, x2, y2] = [tail.from.x, tail.from.y, tail.to.x, tail.to.y].map((v) => v * scale) as [number, number, number, number];
      // cream inside ink, so it shows on a light and on a dark picture
      for (const [colour, more] of [[C.ink, 0.5], [C.cream, 0]] as const) {
        tails.lineStyle((1 + 2 * more) * scale, PALETTE[colour]!).lineBetween(x1, y1, x2, y2).fillStyle(PALETTE[colour]!).fillCircle(x2, y2, (1.4 + more) * scale);
      }
    }
  }
}
