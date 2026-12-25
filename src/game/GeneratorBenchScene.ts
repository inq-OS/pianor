import { playbackLengthMs, playbackNotes, soundingAt, type PlaybackNote } from '../core/chart';
import { referenceWindows } from '../core/generate/similarity';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows } from '../core/layout/register';
import { layoutForSettings } from '../core/layout/staffSettings';
import {
  BENCH_RULES, BENCH_BPM, DEFAULT_SWITCHES, turnContextKnob, EMPTY_BENCH_MARKS, REMAKE_KINDS, SWITCH_NAMES, KNOB_NAMES, REQUEST_KNOBS, benchKey, companyLevel, figureSteps, firstRequest, keyName, knobValue, markLine,
  movedWords, pinChoices, pinNames, turnKnob, withMark, madeDraft,
  type BenchDraw, type BenchSwitches, type BenchMark, type BenchMarks, type Knob, type KnobName, type MadePair, type PinName, type Pins, type PoolRequest, type RemakeChange,
  type RemakeChoice, type RemakeChoices, type RemakeKind, type TextureKind,
} from '../core/templates';
import { clipToWidth } from '../core/text/clip';
import { t, type StringKey } from '../core/text/strings';
import { guardAdmin, guardPowerUser } from './adminGuard';
import { GENERATOR_LADDERS } from './generatorContent';
import { BenchClient } from './bench/benchClient';
import { contextOf } from './context';
import { ChartPlayer } from './preview/ChartPlayer';
import { startScene } from './scenes';
import { openTextField } from './ui/textField';
import { C } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { StaffView } from './ui/staff/StaffView';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** Where the workbench was opened: a power user's errand manager (from the room's desk or the menu), or the Admin menu. */
export interface GeneratorBenchData {
  readonly from?: 'teacherHome';
  readonly room?: boolean;
}

/** What the screen shows: the knobs and pins, the pairs made, one pair on the staff, or the remakes that fit it. */
type Stage = 'ask' | 'list' | 'pair' | 'remake';

/** A stepper button's width and the room between two. */
const STEP = { w: 14, gap: 3 } as const;
/** The big step of a number knob (« »), and the least room its value keeps. */
const BIG_STEP = 5;
const VALUE_ROOM = 14;
/** The width of the button that picks the company's reading branch. */
const BRANCH_WIDTH = 32;
/** Layout rows above the staff for the pair's line. */
const STAFF_TOP = 22;
/** Where the keys' line sits under the pair's line. */
const HINT_TOP = 11;
/** The keys on a pair, as symbols (no words: they read at a glance). */
const KEYS_HINT = '1 ✓   2 ~   3 ✗   P ▶   N abc   D +   R ↻   [ ]';
/** The mark's symbol on the list and on the pair's line (ft_1_69 rule 6). */
const MARK_SYMBOL: Readonly<Record<BenchMark, string>> = { fine: '✓', weak: '~', refuse: '✗' };
const MARK_LABEL: Readonly<Record<BenchMark, StringKey>> = { fine: 'bench.fine', weak: 'bench.weak', refuse: 'bench.refuse' };

/**
 * What the workbench holds while the page is open, over leaving and coming back: the request, the pins, the last draw and
 * the pair chosen. Never saved: the marks are (`GeneratorMarksAccess`).
 */
interface BenchSession {
  request: PoolRequest;
  pins: Partial<Record<PinName, string>>;
  switches: BenchSwitches;
  /** The reading branch whose company level is turned: the branches share one row, or the page would not hold them. */
  branch: string;
  draw: BenchDraw | null;
  /** The request and pins the draw was made with, which a mark's line carries. */
  drawnWith: { request: PoolRequest; pins: Pins; switches: BenchSwitches } | null;
  chosen: number;
  seeds: number;
  /** What a remake changes, and on which bar (counted from 0) for a cell or a figure (slice 3). */
  remakeKind: RemakeKind;
  remakeBar: number;
  /** How far each remade pair's demand moved from the pair it was made from, by the pair's key. */
  moved: Record<string, Readonly<Record<string, number>>>;
}
let session: BenchSession | null = null;

/** A ladder's name on the knobs: its kind, and a reading branch's mark (`reading C5`). */
const LADDER_KEYS: Readonly<Partial<Record<string, StringKey>>> = { reading: 'bench.ladder.reading', values: 'bench.ladder.values', intervals: 'bench.ladder.intervals', hands: 'bench.ladder.hands' };
const ladderName = (id: string) => {
  const ladder = GENERATOR_LADDERS.find((l) => l.id === id);
  const key = ladder && LADDER_KEYS[ladder.kind];
  if (!key) return id;
  return ladder.branch ? `${t(key)} ${ladder.branch.mark}` : t(key);
};
const branchMark = (id: string): string | undefined => GENERATOR_LADDERS.find((l) => l.id === id)?.branch?.mark;
const TEXTURE_KEYS: Readonly<Record<TextureKind | 'one', StringKey>> = {
  one: 'bench.texture.one', 'hands-by-turns': 'bench.texture.byTurns', unison: 'bench.texture.unison', 'held-home': 'bench.texture.heldHome',
  'home-fifth': 'bench.texture.homeFifth', 'open-fifth': 'bench.texture.openFifth', 'broken-fifth': 'bench.texture.brokenFifth', chords: 'bench.texture.chords', 'moving-bass': 'bench.texture.movingBass', 'broken-chord': 'bench.texture.brokenChord', 'two-of-chord': 'bench.texture.twoOfChord',
  'bass-and-chord': 'bench.texture.bassAndChord', 'full-chords': 'bench.texture.fullChords', 'bass-and-voice': 'bench.texture.bassAndVoice',
};
// typed by every kind the generator remakes: a new kind fails the typecheck here until the page offers it
const REMAKE_KIND_KEYS: Readonly<Record<RemakeChange['kind'], StringKey>> = {
  key: 'bench.remake.key', cell: 'bench.remake.cell', figure: 'bench.remake.figure', texture: 'bench.remake.texture', neighbours: 'bench.remake.neighbours',
};
/** How far a remake moves the demand, all ladders together. */
const movedSize = (moved: Readonly<Record<string, number>>) => Object.values(moved).reduce((sum, by) => sum + Math.abs(by), 0);
/** A remake's change as it reads on a line: a key's name, a cell's id, a figure's steps, a second hand's name. */
const changeWords = (change: RemakeChange): string => {
  switch (change.kind) {
    case 'key': return keyName(change.fifths, change.minor ?? false);
    case 'cell': return `${change.bar + 1}| ${change.cell}`;
    case 'figure': return `${change.bar + 1}| ${figureSteps(change.figure)}`;
    case 'texture': return t(TEXTURE_KEYS[change.texture ?? 'one']);
    case 'neighbours': return t('bench.remake.neighbours');
  }
};
const PIN_KEYS: Readonly<Partial<Record<string, StringKey>>> = {
  form: 'bench.pin.form', meter: 'bench.pin.meter', key: 'bench.pin.key', hand: 'bench.pin.hand', texture: 'bench.pin.texture',
};
const pinName = (name: string) => {
  const key = PIN_KEYS[name];
  return key ? t(key) : name;
};

/**
 * The generator workbench (ft_1_69): a superuser sets every argument the phrase generator takes (read from its request type,
 * rule 2), pins what a pair is made of (rule 3), generates N pairs off the main loop, hears each on the game's piano with
 * the staff's cursor, and marks it fine, weak or refuse with a short note. The marks are kept on this device and each is
 * sent to the game's own server for the engine work (rule 6). An application screen (d338).
 */
export class GeneratorBenchScene extends PixelScene {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  protected override sharpText = true;
  private powerUser: { room: boolean } | null = null;
  private stage: Stage = 'ask';
  private page = 0;
  private status = '';
  private busy = false;
  private marks: BenchMarks = EMPTY_BENCH_MARKS;
  private client: BenchClient | null = null;
  private player: ChartPlayer | null = null;
  private playing: readonly PlaybackNote[] = [];
  private lit = '';
  private view: StaffView | null = null;
  private closeField: (() => void) | null = null;
  /** The remakes that fit the chosen pair for the kind and bar asked, and what they were found for. */
  private choices: { for: string; found: RemakeChoices | null } | null = null;
  /** The remakes on the page, in their order: the digit keys make them. */
  private shownChoices: readonly RemakeChoice[] = [];

  constructor() {
    super('generatorBench');
  }

  init(data?: GeneratorBenchData): void {
    this.powerUser = data?.from === 'teacherHome' ? { room: data.room === true } : null;
    this.stage = session?.draw ? 'list' : 'ask';
    this.page = 0;
    this.status = '';
    this.busy = false;
  }

  override create(): void {
    session ??= { request: firstRequest({ ladders: GENERATOR_LADDERS }, 'bench-1'), pins: {}, switches: { ...DEFAULT_SWITCHES }, branch: '', draw: null, drawnWith: null, chosen: 0, seeds: 1, remakeKind: 'key', remakeBar: 0, moved: {} };
    super.create();
    if (this.powerUser) guardPowerUser(this, this.powerUser);
    else guardAdmin(this);
    const ctx = contextOf(this);
    this.player = new ChartPlayer(ctx.audio.piano, ctx.audio.clock);
    this.client = new BenchClient(() => referenceWindows(ctx.pieces.list().filter((p) => !p.own).map((p) => p.chart)));
    void ctx.generatorMarks?.read().then((marks) => {
      this.marks = marks;
      if (this.scene.isActive()) this.redraw();
    });
    this.onWindowKey((event) => this.onKey(event));
    this.events.once('shutdown', () => {
      this.player?.stop();
      this.client?.close();
      this.closeField?.();
      this.closeField = null;
    });
  }

  override update(): void {
    const elapsed = this.player?.elapsedMs();
    if (elapsed === null || elapsed === undefined) return;
    const key = (elapsed < 0 ? [] : soundingAt(this.playing, elapsed)).join(',');
    if (key === this.lit) return;
    this.lit = key;
    this.view?.setCursor(key === '' ? [] : key.split(',').map(Number));
  }

  /** On a pair: 1, 2, 3 mark it (and move on), P plays or stops, [ and ] step to the previous and next pair, N writes a note, D adds it to the Drafts, R remakes it. */
  private onKey(event: KeyboardEvent): void {
    if (this.stage === 'remake') return this.onRemakeKey(event);
    const pair = this.chosenPair();
    if (this.stage !== 'pair' || !pair || this.closeField || event.ctrlKey || event.altKey || event.metaKey) return;
    const kept = this.marks.marks[benchKey(pair)];
    const marks: Readonly<Record<string, BenchMark>> = { '1': 'fine', '2': 'weak', '3': 'refuse' };
    const mark = marks[event.key];
    const count = this.bench.draw?.pairs.length ?? 0;
    // the letter keys, either case
    const letters: Readonly<Record<string, () => void>> = {
      r: () => this.openRemake(),
      p: () => (this.player?.isPlaying ? this.stopPlaying() : this.play(pair)),
      n: () => this.writeNote(pair, kept?.mark ?? null, kept?.note ?? ''),
      d: () => void this.addDraft(pair),
    };
    const letter = letters[event.key.toLowerCase()];
    if (letter) letter();
    else if (mark) void this.markAndMove(pair, kept?.mark === mark ? null : { mark, note: kept?.note ?? '' });
    else if (event.key === '[' && this.bench.chosen > 0) this.step(-1);
    else if (event.key === ']' && this.bench.chosen < count - 1) this.step(1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** On the remakes: C turns what to change (with Shift back), B the bar, 1 to 9 make the line of that number on the page. */
  private onRemakeKey(event: KeyboardEvent): void {
    const pair = this.chosenPair();
    if (!pair || this.closeField || event.ctrlKey || event.altKey || event.metaKey) return;
    const digit = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : -1;
    // the arrows move the page's keyboard focus (PixelScene), so letters turn the steppers
    if (event.key === 'c' || event.key === 'C') this.turnRemakeKind(pair, event.shiftKey ? -1 : 1);
    else if (event.key === 'b' || event.key === 'B') this.turnRemakeBar(pair, event.shiftKey ? -1 : 1);
    else if (digit >= 0 && this.shownChoices[digit]) void this.makeRemake(pair, this.shownChoices[digit].change);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  private turnRemakeKind(pair: MadePair, by: number): void {
    const at = REMAKE_KINDS.indexOf(this.bench.remakeKind);
    this.bench.remakeKind = REMAKE_KINDS[(at + by + REMAKE_KINDS.length) % REMAKE_KINDS.length]!;
    this.page = 0;
    this.loadChoices(pair);
  }

  private turnRemakeBar(pair: MadePair, by: number): void {
    if (this.bench.remakeKind !== 'cell' && this.bench.remakeKind !== 'figure') return;
    const bars = pair.derivation.bars.length;
    this.bench.remakeBar = (this.bench.remakeBar + by + bars) % bars;
    this.page = 0;
    this.loadChoices(pair);
  }

  private step(by: number): void {
    this.stopPlaying();
    this.bench.chosen += by;
    this.status = '';
    this.redraw();
  }

  /** A mark, then the next pair played at once, so twenty are marked in a row; a mark taken off stays on its pair. */
  private async markAndMove(pair: MadePair, mark: { mark: BenchMark; note: string } | null): Promise<void> {
    const count = this.bench.draw?.pairs.length ?? 0;
    const moving = mark !== null && this.bench.chosen < count - 1;
    if (moving) this.step(1);
    const next = moving ? this.chosenPair() : undefined;
    if (next) this.play(next);
    await this.mark(pair, mark);
  }

  protected override back(): void {
    this.stopPlaying();
    if (this.stage === 'remake') return this.go('pair');
    if (this.stage === 'pair') return this.go('list');
    if (this.stage === 'list') return this.go('ask');
    if (this.powerUser) startScene(this, 'teacherHome');
    else startScene(this, 'admin');
  }

  private go(stage: Stage): void {
    this.closeField?.();
    this.closeField = null;
    this.stage = stage;
    this.page = 0;
    this.redraw();
  }

  private get bench(): BenchSession {
    return session!;
  }

  private get knobContext() {
    return { ladders: GENERATOR_LADDERS };
  }

  protected draw(): void {
    this.sky();
    this.view = null;
    if (this.stage === 'remake' && this.chosenPair()) this.drawRemake(this.chosenPair()!);
    else if (this.stage === 'pair' && this.chosenPair()) this.drawPair(this.chosenPair()!);
    else if (this.stage === 'list' && this.bench.draw) this.drawList(this.bench.draw);
    else this.drawAsk();
  }

  /** The knobs on the left page, a row each (a company ladder a row of its own); the pins on the right (rules 2 and 3). */
  private drawAsk(): void {
    const book = this.register();
    const { left, right } = book;
    const { request } = this.bench;
    const ctx = this.knobContext;
    let y = this.registerTitle(left, book.top, t('bench.ask')) + 2;
    const row = (page: { x: number; w: number }, name: string, value: string, turn: ((by: number) => void) | null, seed = false, big = false) => {
      const steps = big ? [-BIG_STEP, -1, 1, BIG_STEP] : [-1, 1];
      const room = turn ? steps.length * (STEP.w + STEP.gap) : 0;
      // the value stands at the page's middle, or as far left of it as a long one needs and the name leaves free
      const middle = page.x + Math.min(page.w / 2, page.w - room - VALUE_ROOM);
      const valueAt = Math.min(middle, Math.max(page.x + this.textWidth(name) + 4, page.x + page.w - room - this.textWidth(value) - 3));
      this.label(page.x, y, clipToWidth(name, valueAt - page.x - 2, (s) => this.textWidth(s)), C.umberDark);
      this.label(valueAt, y, clipToWidth(value, page.x + page.w - room - valueAt - 2, (s) => this.textWidth(s)), C.ink);
      if (turn && seed) {
        this.button({ x: page.x + page.w - STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: '↻', onClick: () => turn(1) });
      } else if (turn) {
        steps.forEach((by, j) => this.button({
          x: page.x + page.w - room + j * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
          label: by === -1 ? '<' : by === 1 ? '>' : by < 0 ? '«' : '»', onClick: () => turn(by),
        }));
      }
      y += REGISTER.row;
    };
    const set = (next: PoolRequest) => { this.bench.request = next; this.redraw(); };
    for (const name of KNOB_NAMES) {
      const knob: Knob = REQUEST_KNOBS[name];
      if (knob.kind === 'levels') {
        const company = knob.ladders(ctx, request);
        const branches = company.filter((l) => branchMark(l.id) !== undefined);
        const branch = branches.find((l) => l.id === this.bench.branch) ?? branches[0];
        for (const l of company) {
          if (branches.includes(l)) {
            if (l !== branch) continue;
            const word = t('bench.knob.with');
            const at = left.x + this.textWidth(word) + 4;
            this.button({
              x: at + BRANCH_WIDTH / 2, y: y + 3, width: BRANCH_WIDTH, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: `${branchMark(l.id)!}›`, tooltip: ladderName(l.id),
              onClick: () => { this.bench.branch = branches[(branches.indexOf(l) + 1) % branches.length]!.id; this.redraw(); },
            });
            row(left, word, String(companyLevel(request, l.id)), (by) => set(turnKnob(request, name, by, ctx, l.id)), false, l.max - l.min > BIG_STEP);
            continue;
          }
          row(left, t('bench.knob.levels', { ladder: ladderName(l.id) }), String(companyLevel(request, l.id)), (by) => set(turnKnob(request, name, by, ctx, l.id)), false, l.max - l.min > BIG_STEP);
        }
        continue;
      }
      if (knob.kind === 'seed') {
        row(left, t('bench.knob.seed'), request.seed, () => set({ ...request, seed: `bench-${++this.bench.seeds}` }), true);
        continue;
      }
      const shown = name === 'ladder' ? ladderName(request.ladder) : knobValue(request, name, ctx);
      row(left, this.knobLabel(name), shown, (by) => set(turnKnob(request, name, by, ctx)), false, knob.kind === 'number');
    }
    // the context's switches (the load held near the level's own median, the books' tonal model), two to a row: a press turns one
    const half = Math.floor((left.w - STEP.gap) / 2);
    SWITCH_NAMES.forEach((name, i) => {
      const words = this.switchLabel(name);
      this.button({
        x: left.x + (i % 2) * (half + STEP.gap) + half / 2, y: y + 3 + Math.floor(i / 2) * REGISTER.row, width: half, height: REGISTER.row - 2, look: 'ink', inkBox: true, labelWidth: half - 4,
        label: `${this.bench.switches[name] ? '✓' : '✗'} ${words.word}`, tooltip: words.name, onClick: () => {
          this.bench.switches = { ...this.bench.switches, [name]: !this.bench.switches[name] };
          this.redraw();
        },
      });
    });
    // the pins: their choices are read from the last draw (rule 3), so before one there is nothing to pin
    y = this.registerTitle(right, book.top, t('bench.keepOnly')) + 2;
    const derivations = this.bench.draw?.pairs.map((p) => p.derivation) ?? [];
    const names = pinNames(derivations);
    if (names.length === 0) {
      this.ruledText(right, y, t('bench.pinsLater'), C.umberDark);
    }
    // the write rows below keep their place: pins that would reach them are left for the next page's turn
    const pinRoom = Math.max(0, Math.floor((book.bottom - 2 * REGISTER.row - y) / REGISTER.row));
    for (const name of names.slice(0, pinRoom)) {
      const pinned = this.bench.pins[name];
      const choices = [undefined, ...pinChoices(derivations, name, pinned)];
      row(right, pinName(name), pinned ?? t('bench.any'), (by) => {
        const at = choices.indexOf(pinned);
        const next = choices[(at + by + choices.length) % choices.length];
        const rest = Object.fromEntries(Object.entries(this.bench.pins).filter(([k]) => k !== name));
        this.bench.pins = next === undefined ? rest : { ...rest, [name]: next };
        this.redraw();
      });
    }
    // what every pair is written in (the context's keys and bpm), at the foot of the right page
    const sw = this.bench.switches;
    const turnContext = (name: 'key' | 'bpm') => (by: number) => { this.bench.switches = turnContextKnob(this.bench.switches, name, by); this.redraw(); };
    y = book.bottom - 2 * REGISTER.row;
    if (this.status) this.ruledText(right, Math.max(y - 2 * REGISTER.row, book.top), this.status, C.redDark);
    const signature = (fifths: number) => (fifths === 0 ? '' : ` ${Math.abs(fifths)}${fifths > 0 ? '♯' : '♭'}`);
    row(right, t('bench.knob.key'), sw.key === null ? t('bench.any') : `${keyName(sw.key, false)}${signature(sw.key)}`, turnContext('key'));
    row(right, t('bench.knob.bpm'), `♩=${sw.bpm}`, turnContext('bpm'), false, BENCH_BPM.max - BENCH_BPM.min > BIG_STEP);
  }

  /** A switch's word on its button, and its whole name in the tooltip. */
  private switchLabel(name: (typeof SWITCH_NAMES)[number]): { word: string; name: string } {
    return name === 'selfBand' ? { word: t('bench.switch.selfBandShort'), name: t('bench.switch.selfBand') } : { word: t('bench.switch.tonalShort'), name: t('bench.switch.tonal') };
  }

  private knobLabel(name: KnobName): string {
    switch (name) {
      case 'ladder': return t('bench.knob.ladder');
      case 'level': return t('bench.knob.level');
      case 'count': return t('bench.knob.count');
      case 'seed': return t('bench.knob.seed');
      default: return name;
    }
  }

  /** The pairs made, a line each down the left page and on down the right; a line opens its pair on the staff. */
  private drawList(draw: BenchDraw): void {
    const book = this.register();
    const { left, right } = book;
    let first = this.registerTitle(left, book.top, t('bench.list')) + 2;
    const summary = draw.pairs.length === 0
      ? t('bench.none', { why: draw.refused[0]?.reason ?? t('bench.noneWhy') })
      : `${t('bench.kept', { kept: draw.pairs.length, drawn: draw.drawn })}  ${t('bench.held', { by: draw.held })}  ✓~✗ ${draw.pairs.filter((p) => this.marks.marks[benchKey(p)]).length}/${draw.pairs.length}`;
    first += this.ruledText(left, first, summary, draw.pairs.length === 0 ? C.redDark : C.umberDark) * REGISTER.row;
    if (this.status) first += this.ruledText(left, first, this.status, C.redDark) * REGISTER.row;
    const fit = registerRows(first, book.bottom, REGISTER.row);
    const slice = pageOf(draw.pairs.length, this.page, { singlePageMax: 2 * fit.single, perPage: 2 * fit.paged });
    const lines = slice.paged ? fit.paged : fit.single;
    draw.pairs.slice(slice.first, slice.first + slice.count).forEach((pair, i) => {
      const page = i < lines ? left : right;
      const y = first + (i % lines) * REGISTER.row;
      const n = slice.first + i;
      const mark = this.marks.marks[benchKey(pair)];
      const text = `${mark ? MARK_SYMBOL[mark.mark] : ' '} ${this.pairLine(pair, n)}`;
      this.button({
        x: page.x + page.w / 2, y: y + 4, width: page.w, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: clipToWidth(text, page.w - 6, (s) => this.textWidth(s)), labelWidth: page.w - 6,
        onClick: () => this.openPair(n),
      });
    });
    if (slice.paged) this.pager(slice, (page) => { this.page = page; this.redraw(); });
  }

  private pairLine(pair: MadePair, n: number): string {
    const d = pair.derivation;
    const line = t('bench.pairLine', {
      n: n + 1, key: d.key, meter: d.meter, bars: d.bars.length, hand: d.hand, texture: d.texture ?? '', load: Math.round(pair.load.value),
    }).replace(/ {2,}/g, ' ') + this.tonalWords(pair);
    // a remade pair says what changed and how far its demand went (the remake is held to no level, slice 3)
    if (!d.remade) return line;
    const moved = this.bench.moved[benchKey(pair)];
    const from = this.bench.draw?.pairs.findIndex((p) => p.id === d.remade!.from) ?? -1;
    return `${line}  ${from >= 0 ? `#${from + 1} ` : ''}→ ${changeWords(d.remade.change)} ${moved ? movedWords(moved, ladderName) || '=' : ''}`.trimEnd();
  }

  /** The pair's key fit and surprise (core_21 rule 31), the surprise where the draw had the books' model. */
  private tonalWords(pair: MadePair): string {
    const { keyFit, surprise } = pair.tonal;
    return `  ${t('bench.tonal', { fit: keyFit.toFixed(2), surprise: surprise === null ? '-' : surprise.toFixed(2) })}`;
  }

  private chosenPair(): MadePair | undefined {
    return this.bench.draw?.pairs[this.bench.chosen];
  }

  /** The pair on the game's staff under its line (what it is, its mark and note); the toolbar plays and marks it (rules 5 and 6). */
  private drawPair(pair: MadePair): void {
    const { profiles } = contextOf(this);
    const { width, height, scale } = this.px;
    const kept = this.marks.marks[benchKey(pair)];
    const line = `${this.bench.chosen + 1}/${this.bench.draw?.pairs.length ?? 0}  ${this.pairLine(pair, this.bench.chosen)}  ${kept ? `${MARK_SYMBOL[kept.mark]} ${kept.note}` : ''}`;
    this.label(8, 1, line, C.gold, { maxWidth: width - 16 });
    // the keys that mark twenty pairs in a row (ft_1_69 rule 6), or what went wrong with the last mark
    this.label(8, HINT_TOP, this.status || KEYS_HINT, this.status ? C.white : C.goldLight, { maxWidth: width - 16 });
    const options = {
      viewport: { width: this.scale.width, height: (height - STAFF_TOP - 4) * scale },
      ...staffSpaceLimits(this.scale.zoom),
      staffGap: profiles.staffGap,
      noteNaming: profiles.noteNaming,
    };
    let layout = layoutForSettings(pair.chart, options, { lines: 'all', barsPerLine: 'auto' });
    if (!layout.fits) layout = layoutForSettings(pair.chart, options, { lines: 1, barsPerLine: 'auto' });
    this.view = this.own(new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: this.mainTop + STAFF_TOP * scale }));
    this.view.showPage(0, false);
  }

  protected override toolbarItems(): ToolbarItem[] {
    const generate: ToolbarItem = { label: this.busy ? t('bench.generating') : t('bench.generate'), icon: TOOL_ICONS.play, disabled: this.busy, onClick: () => void this.generate() };
    if (this.stage === 'ask') return this.bench.draw ? [generate, { label: t('bench.list'), icon: TOOL_ICONS.pieces, onClick: () => this.go('list') }] : [generate];
    if (this.stage === 'list') return [generate];
    if (this.stage === 'remake') return [];
    const pair = this.chosenPair();
    const count = this.bench.draw?.pairs.length ?? 0;
    if (!pair) return [];
    const kept = this.marks.marks[benchKey(pair)];
    const step = (by: number) => this.step(by);
    const markItem = (mark: BenchMark): ToolbarItem => ({
      // the symbol alone keeps the toolbar's ten cells on one row; the word is in the tooltip
      label: MARK_SYMBOL[mark], tooltip: t(MARK_LABEL[mark]), active: kept?.mark === mark,
      onClick: () => void this.markAndMove(pair, kept?.mark === mark ? null : { mark, note: kept?.note ?? '' }),
    });
    const playing = this.player?.isPlaying === true;
    return [
      { label: '<', tooltip: t('bench.previous'), disabled: this.bench.chosen === 0, onClick: () => step(-1) },
      { label: playing ? t('bench.stop') : t('bench.play'), icon: playing ? TOOL_ICONS.stop : TOOL_ICONS.play, onClick: () => (playing ? this.stopPlaying() : this.play(pair)) },
      markItem('fine'), markItem('weak'), markItem('refuse'),
      { label: t('bench.note'), icon: TOOL_ICONS.rename, iconOnly: true, tooltip: t('bench.noteLabel'), active: (kept?.note ?? '') !== '', onClick: () => this.writeNote(pair, kept?.mark ?? null, kept?.note ?? '') },
      { label: t('bench.addDraft'), icon: TOOL_ICONS.add, iconOnly: true, tooltip: t('bench.addDraft'), onClick: () => void this.addDraft(pair) },
      { label: t('bench.remake'), icon: TOOL_ICONS.redo, iconOnly: true, tooltip: t('bench.remake'), onClick: () => this.openRemake() },
      { label: '>', tooltip: t('bench.next'), disabled: this.bench.chosen >= count - 1, onClick: () => step(1) },
    ];
  }

  /** Generate (rule 4): the draw runs in the worker; the list shows when it answers. */
  private async generate(): Promise<void> {
    if (this.busy || !this.client) return;
    this.busy = true;
    this.status = '';
    this.redraw();
    const request = { ...this.bench.request, count: this.bench.request.count || BENCH_RULES.count };
    const pins = { ...this.bench.pins };
    const switches = { ...this.bench.switches };
    try {
      const draw = await this.client.draw(request, pins, switches);
      this.bench.draw = draw;
      this.bench.drawnWith = { request, pins, switches };
      this.bench.chosen = 0;
      this.stage = 'list';
      this.page = 0;
    } catch (error) {
      this.status = t('bench.failed', { why: error instanceof Error ? error.message : String(error) });
    }
    this.busy = false;
    if (this.scene.isActive()) this.redraw();
  }

  private play(pair: MadePair): void {
    if (!this.player) return;
    this.playing = playbackNotes(pair.chart);
    this.lit = '';
    this.player.start(this.playing, playbackLengthMs(pair.chart), () => {
      this.view?.setCursor(null);
      if (this.scene.isActive()) this.redraw();
    });
    this.redraw();
  }

  private stopPlaying(): void {
    if (!this.player?.isPlaying) return;
    this.player.stop();
    this.view?.setCursor(null);
  }

  /** A mark set, changed or taken off (rule 6): kept on this device, and its line sent to the game's own server. */
  private async mark(pair: MadePair, mark: { mark: BenchMark; note: string } | null): Promise<void> {
    const access = contextOf(this).generatorMarks;
    const drawnWith = this.bench.drawnWith;
    if (!access || !drawnWith) return;
    this.marks = withMark(this.marks, benchKey(pair), mark);
    this.redraw();
    const [saved, sent] = await Promise.all([access.save(this.marks), access.post(markLine(pair, drawnWith.request, drawnWith.pins, mark, new Date().toISOString(), drawnWith.switches))]);
    this.status = !saved ? t('admin.failed') : sent ? '' : t('bench.notSent');
    if (this.scene.isActive()) this.redraw();
  }

  /** The pair into the book's Drafts (rule 7): written as a draft piece by the game's own server, approved there as any draft. */
  private async addDraft(pair: MadePair): Promise<void> {
    const access = contextOf(this).generatorMarks;
    if (!access) return;
    const result = await access.addDraft(madeDraft(pair));
    this.status = t(result === 'added' ? 'bench.added' : result === 'there' ? 'bench.addedThere' : 'bench.addFailed');
    if (this.scene.isActive()) this.redraw();
  }

  /** A short note on the pair, in a field over its line; a note with no mark yet is kept as weak (something was worth saying). */
  private writeNote(pair: MadePair, mark: BenchMark | null, note: string): void {
    this.closeField?.();
    this.closeField = openTextField(
      { scene: this, root: this.root, scale: this.px.scale, x: 6, y: 0, w: this.px.width - 12, h: REGISTER.row },
      {
        value: note, label: t('bench.noteLabel'), maxLength: BENCH_RULES.noteLength,
        onDone: (value) => {
          this.closeField = null;
          if (value === note) return;
          void this.mark(pair, { mark: mark ?? 'weak', note: value });
        },
        onCancel: () => { this.closeField = null; },
      },
    );
  }

  /**
   * The remakes of the chosen pair (slice 3, core_21 rule 30): what to change and on which bar on the left page, then every
   * change of that kind the generator makes, a line each with how far the demand moves; a line makes it, puts it after its
   * pair and plays it.
   */
  private drawRemake(pair: MadePair): void {
    const book = this.register();
    const { left, right } = book;
    const bench = this.bench;
    const bars = pair.derivation.bars.length;
    const onBar = bench.remakeKind === 'cell' || bench.remakeKind === 'figure';
    let y = this.registerTitle(left, book.top, t('bench.remake')) + 2;
    this.label(left.x, y, clipToWidth(this.pairLine(pair, bench.chosen), left.w, (s) => this.textWidth(s)), C.umberDark);
    y += REGISTER.row;
    const stepper = (name: string, value: string, turn: (by: number) => void) => {
      this.label(left.x, y, name, C.umberDark);
      this.label(left.x + left.w / 2, y, value, C.ink);
      [-1, 1].forEach((by, j) => this.button({
        x: left.x + left.w - 2 * (STEP.w + STEP.gap) + j * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
        label: by < 0 ? '<' : '>', onClick: () => turn(by),
      }));
      y += REGISTER.row;
    };
    stepper(`${t('bench.remake.what')} (C)`, t(REMAKE_KIND_KEYS[bench.remakeKind]), (by) => this.turnRemakeKind(pair, by));
    if (onBar) stepper(`${t('bench.remake.bar')} (B)`, `${bench.remakeBar + 1}/${bars}`, (by) => this.turnRemakeBar(pair, by));
    const found = this.choices?.for === this.choicesKey(pair) ? this.choices.found : null;
    const summary = !found ? t('bench.remake.finding')
      : found.choices.length === 0 ? t('bench.remake.none', { why: found.refused ?? t('bench.noneWhy') })
        : t('bench.remake.fit', { fit: found.choices.length, tried: found.tried });
    y += this.ruledText(left, y, summary, found && found.choices.length === 0 ? C.redDark : C.umberDark) * REGISTER.row;
    if (this.status) y += this.ruledText(left, y, this.status, C.redDark) * REGISTER.row;
    this.shownChoices = [];
    if (!found || found.choices.length === 0) return;
    // the choices go on down the left page and on the right page from its top
    const leftFit = registerRows(y, book.bottom, REGISTER.row);
    const rightFit = registerRows(book.top, book.bottom, REGISTER.row);
    const perPage = leftFit.paged + rightFit.paged;
    const slice = pageOf(found.choices.length, this.page, { singlePageMax: leftFit.single + rightFit.single, perPage });
    const leftLines = slice.paged ? leftFit.paged : leftFit.single;
    // the smallest move first: a remake is most use where it changes little
    const sorted = [...found.choices].sort((a, b) => movedSize(a.moved) - movedSize(b.moved));
    this.shownChoices = sorted.slice(slice.first, slice.first + slice.count);
    this.shownChoices.forEach((choice, i) => {
      const page = i < leftLines ? left : right;
      const at = i < leftLines ? y + i * REGISTER.row : book.top + (i - leftLines) * REGISTER.row;
      const text = `${i < 9 ? i + 1 : ' '}  ${changeWords(choice.change)}   ${movedWords(choice.moved, ladderName) || '='}`;
      this.button({
        x: page.x + page.w / 2, y: at + 4, width: page.w, height: REGISTER.row + 2, look: 'ink', align: 'left', disabled: this.busy,
        label: clipToWidth(text, page.w - 6, (s) => this.textWidth(s)), labelWidth: page.w - 6,
        onClick: () => void this.makeRemake(pair, choice.change),
      });
    });
    if (slice.paged) this.pager(slice, (page) => { this.page = page; this.redraw(); });
  }

  /** A remake runs in the context its pair was drawn in (its tempo, the tonal model or not), whatever the knobs say now. */
  private get remakeSwitches(): BenchSwitches {
    return { ...(this.bench.drawnWith?.switches ?? this.bench.switches) };
  }

  private choicesKey(pair: MadePair): string {
    const { remakeKind, remakeBar } = this.bench;
    const switches = JSON.stringify(this.remakeSwitches);
    return `${benchKey(pair)}/${remakeKind}/${remakeKind === 'cell' || remakeKind === 'figure' ? remakeBar : ''}/${switches}`;
  }

  /** Opens the remakes of the chosen pair (R, or the toolbar's ↻). */
  openRemake(): void {
    const pair = this.chosenPair();
    if (!pair) return;
    this.stopPlaying();
    this.bench.remakeBar = Math.min(this.bench.remakeBar, pair.derivation.bars.length - 1);
    this.status = '';
    this.go('remake');
    this.loadChoices(pair);
  }

  /** Asks the worker which remakes of the kind and bar fit; the page shows them when it answers, if still asked. */
  private loadChoices(pair: MadePair): void {
    const key = this.choicesKey(pair);
    if (this.choices?.for === key) return this.redraw();
    this.choices = { for: key, found: null };
    this.redraw();
    const { remakeKind, remakeBar } = this.bench;
    this.client?.choices(pair, remakeKind, remakeBar, this.remakeSwitches).then((found) => {
      if (this.choices?.for === key) this.choices = { for: key, found };
    }).catch((error: unknown) => {
      if (this.choices?.for === key) this.choices = { for: key, found: { choices: [], tried: 0, refused: error instanceof Error ? error.message : String(error) } };
    }).finally(() => {
      if (this.scene.isActive()) this.redraw();
    });
  }

  /** One remake made: it goes after its pair in the list, opens and plays; how far its demand moved is kept for its line. */
  private async makeRemake(pair: MadePair, change: RemakeChange): Promise<void> {
    const draw = this.bench.draw;
    if (this.busy || !this.client || !draw) return;
    this.busy = true;
    this.status = '';
    this.redraw();
    try {
      const result = await this.client.remake(pair, change, this.remakeSwitches);
      if (!result.ok) {
        this.status = t('bench.remake.none', { why: result.reason });
      } else {
        const at = draw.pairs.indexOf(pair);
        const pairs = [...draw.pairs];
        const there = pairs.findIndex((p) => benchKey(p) === benchKey(result.pair));
        if (there < 0) pairs.splice(at + 1, 0, result.pair);
        this.bench.draw = { ...draw, pairs };
        this.bench.moved[benchKey(result.pair)] = result.moved;
        this.busy = false;
        this.openPair(there < 0 ? at + 1 : there);
        return;
      }
    } catch (error) {
      this.status = t('bench.failed', { why: error instanceof Error ? error.message : String(error) });
    }
    this.busy = false;
    if (this.scene.isActive()) this.redraw();
  }

  /** The stage on screen, for the tests. */
  get shownStage(): Stage {
    return this.stage;
  }

  /** Opens pair `n` (counted from 0) on the staff, as a press on its line does. */
  openPair(n: number): void {
    this.bench.chosen = n;
    this.go('pair');
    const pair = this.chosenPair();
    if (pair) this.play(pair);
  }
}
