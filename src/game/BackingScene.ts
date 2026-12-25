import progressionsJson from '../../content/backing/progressions.json';
import soloCellsJson from '../../content/solo/jazz-cells.json';
import { trackAt, withTrack, bandGain, levelOf, BAND_LEVELS, OWN_TRACKS, type BackingBook, type BackingPlace } from '../core/backing/book';
import { chordText } from '../core/backing/chordNames';
import { chordChoices, numeralOf, type DegreeChord } from '../core/backing/degree';
import { inStyle, addBar, addTurn, barsOf, beatsOf, fillSection, removeChord, removeTurn, setChord, setFeel, setTempo, splitChord, toKey, trackFrom } from '../core/backing/edit';
import { canSwing } from '../core/backing/feel';
import { fitsFigure, isFigure, type FigureName } from '../core/backing/figures';
import { fittingNotes } from '../core/backing/fittingNotes';
import { roundOf, shownNow, type BackingTune, type Round } from '../core/backing/round';
import { TRADE_BARS } from '../core/backing/phrase';
import { Trade, blankLine, canTrade, soundingAt } from '../core/backing/trade';
import { SURE_FROM, openSong, shapeOf, type SongBacking } from '../core/backing/songBacking';
import { FEELS, GUITARS, guitarOf, type Feel, type Guitar, loadProgressions, parseBars, playedBars, type BackingTrack, type PlayedBar, type Progression } from '../core/backing/track';
import { loadCells, type Cell } from '../core/solo/cells';
import { SaxLead, canSolo } from '../core/solo/saxLead';
import { pitchClass } from '../core/chart/pitch';
import type { Chart } from '../core/chart';
import { beatQuarters, PPQ } from '../core/chart/time';
import { keyName } from '../core/editor/key';
import { PAGE_BARS, backingLayout } from '../core/layout/backing';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { CIRCLE_SCALE_BARS } from '../core/layout/circleOfFifths';
import { rectCentre, type Rect } from '../core/layout/rect';
import type { StaffLayout } from '../core/layout/staffTypes';
import { tempoNote } from '../core/text/marks';
import { pieceTitle } from '../core/text/pieceTitle';
import { t } from '../core/text/strings';
import { answerLineLayout, chordStaffLayout } from '../core/trainer/staffFrame';
import { BackingPlayer } from './backing/BackingPlayer';
import { phraseContent } from './backing/phraseContent';
import { contextOf } from './context';
import type { PracticeData } from './PracticeScene';
import { CANCELLED, openOverlay, startScene } from './scenes';
import { ICONS } from './ui/pixel/iconArt';
import { recolor, type Bitmap } from './ui/pixel/bitmap';
import { CAP_HEIGHT } from './ui/pixel/font';
import { C, PALETTE } from './ui/pixel/palette';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { PixelScene, type MenuItem, type ToolbarItem } from './ui/pixel/PixelScene';
import { SharpText, type SceneText } from './ui/pixel/SharpText';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';

export interface BackingData {
  /** The piece whose chords and tune are the track, and how it was being practised, for the way back; none for the player's own tracks. */
  piece?: PracticeData & { chartId: string };
}

const PROGRESSIONS = loadProgressions(progressionsJson);
/** What a player finds the first time: the four chords most songs of today stand on. */
const FIRST = PROGRESSIONS.find((p) => p.id === 'round-of-four')!;
/** Time before the first sound, so the audio clock and the screen are ready. */
const LEAD_IN_MS = 200;
const NOTE_FAINT = 0x9c8660;
const RING = 0x2f6fd6;
const NOW = 0xffd24a;
/** The chord whose menu is open. */
const CHANGED = 0x8c1c34;
const FEEL_ICONS = { held: 'feelHeld', turns: 'feelTurns', broken: 'feelBroken', pompe: 'feelPompe', walk: 'feelWalk' } as const satisfies Record<Exclude<Feel, FigureName>, keyof typeof TOOL_ICONS>;
/** The styles have one picture: ten rhythms this small would all look alike, and the menu names them. */
const feelIcon = (feel: Feel) => TOOL_ICONS[isFigure(feel) ? 'feelStyle' : FEEL_ICONS[feel]];
/** Over the staff, which draws at depth 8 to 10. */
const STAFF_OVER = 11;
/** `AX-3 provisional:` how many changes undo goes back. */
const UNDO_STEPS = 50;
/** A chord with less room than this has its `?` close by, so that it stays on one line. */
const DOUBT_ROOM = 30;
/** In a lower bar than this (three rows of them on a small screen) the degree under the chord's name would run into the next row: it is in the tooltip. */
const DEGREE_ROOM = 20;
/** One look at the chord wheel of choices: seven chords a row. */
const FEEL_CELL = { w: 96, h: 15 };
/** More ways of playing than this stand in two columns. */
const FEEL_ROWS = 8;
const CHORD_CELL = { w: 32, h: 15 };
/** On a small screen lower, so that the menu fits under the last of three rows of bars and the chord it changes stays in sight. */
const CHORD_CELL_LEAST = 11;
/** The first rows of chords stand on the key's own steps; those after them are from outside it (`chordChoices`). */
const OWN_ROWS = 3;
const PROGRESSION_CELL = { w: 150, h: 14 };
/** What plays the chords of a track. */
const soundNow = (track: BackingTrack): Guitar | 'piano' => (track.sound === 'piano' ? 'piano' : guitarOf(track));

/** The two lines of a trade, top to bottom: the game's four bars, listened to, and the player's own. */
const LINES = [{ who: 'game', icon: ICONS.ear }, { who: 'player', icon: recolor(TOOL_ICONS.handRight, { [C.white]: C.ink }) }] as const;

/** How high the number that counts the player in and the name of the chord under their hands stand, as a share of their rows. */
const COUNT_SHARE = 0.4;
const CHORD_SHARE = 0.4;
/** The bar that sounds, on the line of the side whose turn it is. */
const NOW_BAR = 0.28;

/** One line of the trade as it stands on the screen. */
interface TradeLine {
  chart: Chart | null;
  /** How it is drawn: the bars whose rests are written, faint or clear. */
  drawn: string;
  view: StaffView | null;
  lit: string;
  /** Whose line it is, lit in their turn; the count over its first bar; the bar that sounds. */
  mark: Phaser.GameObjects.Container | null;
  over: Phaser.GameObjects.Graphics | null;
  number: SharpText | null;
  marked: string;
  layout: StaffLayout | null;
}

type MenuAnchor = { rect: { x: number; y: number; width: number; height: number } };

/**
 * Backing tracks (ft_1_81): a song's chords read from its notes, or a track of the player's own, played round and round by a
 * guitar and a double bass to play along with. The form's sections stand in a row, the open one's bars under them with their
 * chords, and on the staff the notes that fit the chord sounding now. Nothing played here is judged and nothing earns XP.
 */
export class BackingScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override keyboardNavigation = true;

  private opened: BackingData = {};
  private place: BackingPlace = { own: 0 };
  track!: BackingTrack;
  /** The song's own backing: its tune, its chords, written or read, and how sure each is. */
  private read: SongBacking | null = null;
  /** The same with nothing of the player's: what "The song's own chords" brings back. */
  private song: SongBacking | null = null;
  private tuneOn = true;
  /** The saxophone over the band: switched on or off, and what it plays since the band began. */
  private saxOn = false;
  private sax: SaxLead | null = null;
  private saxCells: readonly Cell[] | null = null;
  /** The turn of the form that is open, and the bar of its section shown. */
  turn = 0;
  private bar = 0;
  /** The bar of the open section looked at in silence: the first, one of the lines turned to, the one just changed or the one the music stopped at. */
  private looked = 0;
  private player!: BackingPlayer;
  private round!: Round;
  private staff: StaffView | null = null;
  private staffLayout: StaffLayout | null = null;
  private staffRoom: Rect | null = null;
  /** The chord whose notes the staff shows. */
  private shownChord: DegreeChord | null = null;
  private held = new Set<number>();
  /** What the screen held before each change of this visit, for undo; the last one is taken back first. */
  private past: { book: BackingBook; place: BackingPlace; track: BackingTrack; turn: number; looked: number; moved: boolean; read: SongBacking | null }[] = [];
  private boxes: readonly { bar: number; box: Rect }[] = [];
  private nowBox: Phaser.GameObjects.Graphics | null = null;
  private changedBox: Phaser.GameObjects.Graphics | null = null;
  private rings: Phaser.GameObjects.Graphics | null = null;
  /** The bar and chord lit now. */
  private lit: string | null = null;
  /** Trading bars: on or off, the trade itself, the last moment of it heard (in bars), and its two lines. */
  private tradeOn = false;
  private trade: Trade | null = null;
  private tradeAt = 0;
  /** The empty line, in the track's key. */
  private blank: Chart | null = null;
  private lines: TradeLine[] = [];
  /** What the game's bars are made of, for the meter of the track. */
  private made: ({ meter: string } & ReturnType<typeof phraseContent>) | null = null;
  private chordRoom: Rect | null = null;
  private chordName: SceneText | null = null;
  private lineRooms: readonly { mark: Rect; staff: Rect }[] = [];

  constructor() {
    super('backing');
  }

  init(data?: BackingData): void {
    this.opened = data ?? {};
    this.turn = 0;
    this.bar = 0;
    this.shownChord = null;
    this.held = new Set();
    this.tuneOn = true;
    this.saxOn = false;
    this.sax = null;
    this.past = [];
    this.tradeOn = false;
    this.trade = null;
    // another player, or new levels since the last visit
    this.made = null;
  }

  override create(): void {
    const { audio, keyboard, profiles, pieces } = contextOf(this);
    const { piece } = this.opened;
    const chart = piece ? pieces.find(piece.chartId)?.chart : undefined;
    const book = profiles.backings;
    const song = piece && chart ? openSong(chart, trackAt(book, { song: piece.chartId })) : null;
    this.read = song?.read ?? null;
    this.song = song?.own ?? null;
    this.place = piece && song ? { song: piece.chartId } : { own: book.last };
    this.track = song?.track ?? trackAt(book, this.place) ?? trackFrom(FIRST);
    this.player = new BackingPlayer({ ...audio.band.guitars, piano: audio.band.piano, bass: audio.band.bass, sax: audio.band.sax, taps: audio.band.taps }, audio.clock, undefined, () => audio.band.onKeyboard);
    this.compose();
    audio.band.setVolume(bandGain(profiles.backings));
    void audio.band.load(guitarOf(this.track));
    const unsubscribe = keyboard.onNote((event) => {
      const at = this.player.barOf(event.timeMs);
      if (event.kind === 'on' && event.velocity > 0) {
        this.held.add(event.midi);
        if (at !== null) this.trade?.press(event.midi, at);
      } else {
        this.held.delete(event.midi);
        if (at !== null) this.trade?.release(event.midi, at);
      }
      this.drawRings();
    });
    this.onWindowKey((e) => {
      if (e.key !== ' ' || e.repeat || this.menuOpen || this.sys.isPaused()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggle();
    });
    this.events.once('shutdown', () => {
      unsubscribe();
      this.stop();
    });
    // the band plays on under the notes: nothing is judged, and what is chosen is heard at once (ft_1_90 rule 11)
    this.playsPiano({ runs: true });
    super.create();
  }

  /** The song's tune while it lies over its own form: a form of other sections or lengths has no tune. */
  private get tune(): BackingTune | null {
    const { read } = this;
    if (!read) return null;
    return this.track.mode === read.track.mode && shapeOf(this.track) === shapeOf(read.track) ? { key: read.track, notes: read.tune } : null;
  }

  private compose(): void {
    this.blank = null;
    const tune = this.tuneOn ? this.tune : null;
    // in a trade the game plays the tune in its own bars only
    if (this.trade) this.trade.tune = tune;
    // it says the game's bars in a trade; by itself it makes up its own, the song's tune before each chorus of them
    if (this.trade) this.trade.blown = this.blows;
    else if (this.blows) {
      this.sax ??= new SaxLead(this.soloCells, `sax-${Date.now()}`);
      this.sax.tune = tune;
    }
    const lead = this.trade ?? (this.blows ? this.sax : null);
    this.round = { ...(lead ? roundOf(this.track, null, lead) : roundOf(this.track, tune)), blown: this.blows };
    if (this.round.taps) void contextOf(this).audio.band.taps.load();
  }

  /** Whether the saxophone is heard: switched on, over a track that swings in four. */
  private get blows(): boolean {
    return this.saxOn && canSolo(this.track);
  }

  toggleSax(): void {
    this.saxOn = !this.saxOn;
    if (this.saxOn) void contextOf(this).audio.band.sax.load();
    this.sax = null;
    this.compose();
    this.player.change(this.round);
    this.redraw();
  }

  /** Whether the meter has rhythms to trade in. */
  private get trades(): boolean {
    return canTrade(this.track, this.phrases.content);
  }

  private get phrases(): ReturnType<typeof phraseContent> {
    const { num, den } = this.track.meter;
    if (this.made?.meter !== `${num}/${den}`) this.made = { meter: `${num}/${den}`, ...phraseContent(contextOf(this).profiles.ladderLevels, this.track.meter, this.soloCells) };
    return this.made;
  }

  private get soloCells(): readonly Cell[] {
    return (this.saxCells ??= loadCells(soloCellsJson));
  }

  /** A trade from its beginning, the game first, while trading is on. */
  private newTrade(): void {
    this.trade = this.tradeOn && this.trades ? new Trade(this.phrases.content, `trade-${Date.now()}`, this.phrases.grid) : null;
    this.tradeAt = 0;
    this.compose();
  }

  toggleTrade(): void {
    this.tradeOn = !this.tradeOn;
    this.newTrade();
    this.player.change(this.round);
    this.redraw();
  }

  get playing(): boolean {
    return this.player.isPlaying;
  }

  toggle(): void {
    if (this.playing) this.stop();
    else this.start();
    this.redraw();
  }

  /** A bar of clicks, then the form from the open section. */
  private start(): void {
    const { clock, metronome } = contextOf(this).audio;
    const beats = beatsOf(this.track);
    const at = clock.nowMs() + LEAD_IN_MS;
    // from where the band plays, the computer or the student's keyboard: the two would sound apart
    const onComputer = this.player.keysFor(this.round) === null;
    metronome.start({ bpm: this.track.bpm, beatsPerBar: beats, beatQuarters: beatQuarters(this.track.meter, PPQ), startAtMs: at, beats, onComputer });
    this.bar = 0;
    this.sax = null;
    this.looked = 0;
    this.newTrade();
    this.player.start(this.round, at + this.round.barMs, this.firstBarOf(this.turn));
  }

  private stop(): void {
    if (!this.playing) return;
    contextOf(this).audio.metronome.stop();
    this.player.stop();
    // the lines stay where the music stopped
    this.looked = this.bar;
  }

  private firstBarOf(turn: number): number {
    return playedBars(this.track).findIndex((b) => b.turn === turn);
  }

  /** The track changed: heard from the next bar while it plays, kept, and drawn. */
  private change(track: BackingTrack, turn = this.turn, looked = turn === this.turn ? this.looked : 0): void {
    const moved = turn !== this.turn;
    this.remember(moved);
    this.show(track, turn, moved, looked);
    void this.keep(withTrack(contextOf(this).profiles.backings, this.place, track));
  }

  /** Puts `track` on the screen and in the band's hands, from the next bar on and, with `jump`, from its open section. */
  private show(track: BackingTrack, turn: number, jump: boolean, looked = 0): void {
    const { meter } = this.track;
    this.track = track;
    // the game's four bars are made for a meter: in another a trade begins anew, or ends where that one has none
    if (meter.num !== track.meter.num || meter.den !== track.meter.den) this.newTrade();
    void contextOf(this).audio.band.load(guitarOf(track));
    this.turn = Math.min(turn, track.form.length - 1);
    this.looked = Math.min(looked, barsOf(track, track.form[this.turn]!).length - 1);
    if (!this.playing) this.bar = this.looked;
    this.compose();
    this.player.change(this.round, jump ? this.firstBarOf(this.turn) : undefined);
    this.redraw();
  }

  private keep(book: BackingBook): Promise<boolean> {
    return this.watchSave('backing', contextOf(this).profiles.saveBackings(book));
  }

  /** Keeps what stands now for `undo`; `moved` when the change goes to another section or track. */
  private remember(moved = true): void {
    this.past = [...this.past.slice(1 - UNDO_STEPS), { book: contextOf(this).profiles.backings, place: this.place, track: this.track, turn: this.turn, looked: this.looked, moved, read: this.read }];
  }

  /** Takes the last change back, whatever it was: a chord, a section or a whole track taken out. */
  undo(): void {
    const before = this.past.pop();
    if (!before) return;
    // a chord's change is taken back from the next bar on, as it was made; another section or track is gone to
    const jump = before.moved || JSON.stringify(before.place) !== JSON.stringify(this.place);
    this.place = before.place;
    this.read = before.read;
    this.show(before.track, this.playing && !jump ? this.turn : before.turn, jump, before.looked);
    // how loud the band is belongs to no change
    void this.keep({ ...before.book, level: levelOf(contextOf(this).profiles.backings) });
  }

  /** A long key or a quick tempo narrows the strip's cells, so that no way of playing falls off the settings bar. */
  protected override get stripMayNarrow(): boolean {
    return true;
  }

  protected override back(): void {
    const { piece } = this.opened;
    if (piece) startScene(this, 'practice', piece);
    else startScene(this, 'profile');
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
    this.rings?.destroy();
    this.rings = null;
    this.nowBox = null;
    this.changedBox = null;
    this.shownChord = null;
    for (const line of this.lines) {
      line.view?.destroy();
      line.over?.destroy();
      line.number?.destroy();
    }
    this.chordName = null;
    this.lines = [];
  }

  // the strip: what is heard

  /** On the first page of notes (ft_1_90): the way out, play or stop, the tempo's steps, whose notes stay up for the next one. */
  protected override pianoTargets(): PianoTarget[] {
    const all = super.pianoTargets(), steps = [t('backing.slower'), t('backing.faster')], first = [t('backing.play'), t('backing.stop'), ...steps];
    if (this.menuOpen) return all;
    const rank = ({ name, twice }: PianoTarget): number => (twice || first.includes(name) ? 0 : 1);
    return all.map((target) => (steps.includes(target.name) ? { ...target, stays: true } : target)).sort((a, b) => rank(a) - rank(b));
  }

  protected override pianoFirstPage(): number {
    return this.menuOpen ? Infinity : 4;
  }

  protected override toolbarItems(): ToolbarItem[] {
    const { profiles } = contextOf(this);
    const { track } = this;
    const beat = beatQuarters(track.meter, PPQ);
    const items: ToolbarItem[] = [];
    if ('own' in this.place) items.push(this.tracksItem(this.place.own));
    items.push(
      { label: keyName(track.fifths, track.mode, profiles.noteNaming), keepCase: true, tooltip: t('backing.key', { key: keyName(track.fifths, track.mode, profiles.noteNaming) }), onClick: () => void this.chooseKey() },
      { label: t('backing.slower'), icon: TOOL_ICONS.slower, iconOnly: true, onClick: () => this.change(setTempo(this.track, -1)) },
      { label: `${tempoNote(beat)}=${Math.round(track.bpm / beat)}`, keepCase: true, disabled: true, onClick: () => undefined },
      { label: t('backing.faster'), icon: TOOL_ICONS.faster, iconOnly: true, onClick: () => this.change(setTempo(this.track, 1)) },
    );
    items.push({ label: t(this.playing ? 'backing.stop' : 'backing.play'), icon: this.playing ? TOOL_ICONS.stop : TOOL_ICONS.play, iconOnly: true, main: true, onClick: () => this.toggle() });
    return items;
  }

  /** How it sounds, on the settings bar: the way of playing, swing, the instrument of the chords, the tune. */
  protected override settingsItems(): ToolbarItem[] {
    const { track } = this;
    const swings = canSwing(track);
    let feel: MenuAnchor | null = null;
    let sound: MenuAnchor | null = null;
    return [
      { label: t('backing.feel', { feel: t(`backing.feel.${track.feel}`) }), icon: feelIcon(track.feel), ref: (button) => { feel = button; }, onClick: () => { if (feel) this.openFeels(feel); } },
      { label: t('backing.swingOn'), icon: TOOL_ICONS.swing, active: track.swing && swings, disabled: !swings, onClick: () => this.change({ ...this.track, swing: !this.track.swing }) },
      { label: t('backing.sound', { sound: t(`backing.sound.${soundNow(track)}`) }), icon: track.sound === 'guitar' ? TOOL_ICONS.band : TOOL_ICONS.pianoKeys, ref: (button) => { sound = button; }, onClick: () => { if (sound) this.openSounds(sound); } },
      ...(this.tune ? [{ label: t('backing.tune'), icon: TOOL_ICONS.songs, active: this.tuneOn, onClick: () => this.toggleTune() }] : []),
      { label: t(!canSolo(track) ? 'backing.saxNeeds' : this.trade ? 'backing.saxTrade' : 'backing.sax'), icon: TOOL_ICONS.saxophone, active: this.blows, disabled: !canSolo(track), onClick: () => this.toggleSax() },
      { label: t('backing.trade'), icon: TOOL_ICONS.trade, active: this.trade !== null, disabled: !this.trades, onClick: () => this.toggleTrade() },
    ];
  }

  /**
   * The ways of playing by name: their pictures alone are too alike to choose from. A song keeps its meter, so it is offered
   * only the styles in it; an own track takes the style's (ft_1_94).
   */
  private openFeels(anchor: MenuAnchor): void {
    const own = 'own' in this.place;
    const feels = FEELS.filter((feel) => !isFigure(feel) || own || fitsFigure(feel, this.track.meter));
    const columns = feels.length > FEEL_ROWS ? 2 : 1;
    const item = (feel: Feel): MenuItem => {
      const made = own && isFigure(feel) ? inStyle(this.track, feel, PROGRESSIONS) : setFeel(this.track, feel);
      return { label: t(`backing.feel.${feel}`), active: feel === this.track.feel, disabled: made === null, onPick: () => made && this.change(made, this.turn, 0) };
    };
    // the plain ways first; the styles, which may bring chords and a meter too, stand apart from them in rows of their own
    const plain = feels.filter((feel) => !isFigure(feel)), styles = feels.filter(isFigure);
    const rows = Math.ceil(plain.length / columns);
    const gaps = Array.from({ length: rows * columns - plain.length }, () => null);
    this.openMenu(anchor, [...plain.map(item), ...gaps, ...styles.map(item)], { cell: FEEL_CELL, columns, groups: [rows], open: 'above' });
  }

  /** What plays the chords, by name: the guitars, and the piano; under them how loud the band is, in five steps. */
  private openSounds(anchor: MenuAnchor, focus?: number): void {
    const now = soundNow(this.track);
    const { audio, profiles } = contextOf(this);
    const sounds = [...GUITARS, 'piano' as const].map((sound): MenuItem => ({
      label: t(`backing.sound.${sound}`), active: sound === now,
      onPick: () => this.change(sound === 'piano' ? { ...this.track, sound } : { ...this.track, sound: 'guitar', guitar: sound }),
    }));
    const levels = BAND_LEVELS.map((level): MenuItem => {
      const set = level === levelOf(profiles.backings);
      const label = t('practice.bandVolume', { level, most: BAND_LEVELS.length });
      return {
        label, icon: set ? recolor(TOOL_ICONS[`volume${level}`], { [C.white]: C.ink }) : TOOL_ICONS[`volume${level}`], tooltip: label, active: set,
        onPick: () => {
          const book = { ...profiles.backings, level };
          audio.band.setVolume(bandGain(book));
          // the menu stays, for the ear to try another
          void this.keep(book).then(() => { if (this.sys.isActive() && !this.menuOpen) this.openSounds(anchor, sounds.length + level - 1); });
        },
      };
    });
    this.openMenu(anchor, [...sounds, ...levels], { cell: FEEL_CELL, columns: 1, open: 'above', groups: [sounds.length], foot: levels.length, ...(focus === undefined ? {} : { focus }) });
  }

  /** The player's own tracks: one opens, a new one begins, the open one goes. */
  private tracksItem(at: number): ToolbarItem {
    const { own } = contextOf(this).profiles.backings;
    const count = Math.max(1, own.length);
    const items = (): MenuItem[] => [
      ...Array.from({ length: count }, (_, i) => ({ label: t('backing.own', { n: i + 1 }), active: i === at, onPick: () => this.openOwn(i) })),
      { label: t('backing.newTrack'), icon: TOOL_ICONS.add, tooltip: t('backing.newTrack'), disabled: own.length >= OWN_TRACKS || own.length === 0, onPick: () => this.openOwn(own.length) },
      { label: t('backing.removeTrack'), icon: TOOL_ICONS.trash, tooltip: t('backing.removeTrack'), disabled: own.length < 2, onPick: () => this.removeOwn(at) },
    ];
    // a picture and its number, not a word: every way of playing beside it has to fit on a small laptop
    return { label: t('backing.own', { n: at + 1 }), icon: TOOL_ICONS.pieces, iconOnly: true, value: String(at + 1), tooltip: t('backing.tracks'), menu: { cell: { w: 60, h: 15 }, columns: 2, items }, onClick: () => undefined };
  }

  private openOwn(at: number): void {
    this.stop();
    const { profiles } = contextOf(this);
    // a new track is a change of its own, so undoing the one before it does not take it along
    if (!trackAt(profiles.backings, { own: at })) this.remember();
    this.place = { own: at };
    this.track = trackAt(profiles.backings, this.place) ?? trackFrom(FIRST);
    this.newTrade();
    this.show(this.track, 0, true);
    void this.keep(withTrack(profiles.backings, this.place, this.track));
  }

  private removeOwn(at: number): void {
    this.remember();
    const book = withTrack(contextOf(this).profiles.backings, { own: at }, null);
    void this.keep(book);
    this.openOwn(book.last);
  }

  /** Forgets every change to the song: its own chords, sections, key and tempo are back. */
  private asRead(): void {
    this.remember();
    this.read = this.song;
    this.show(this.song!.track, 0, true);
    void this.keep(withTrack(contextOf(this).profiles.backings, this.place, null));
  }

  private toggleTune(): void {
    this.tuneOn = !this.tuneOn;
    this.compose();
    this.player.change(this.round);
    this.redraw();
  }

  private async chooseKey(): Promise<void> {
    const wasPlaying = this.playing;
    this.stop();
    this.redraw();
    const key = await openOverlay(this, 'circle', { key: { fifths: this.track.fifths, mode: this.track.mode }, choose: true });
    if (key === CANCELLED) return;
    if (key !== 'closed') this.change(toKey(this.track, key));
    if (wasPlaying) this.toggle();
  }

  // the card: the form, the bars, the staff

  protected draw(): void {
    const { width, scale } = this.px;
    this.sky();
    const { track } = this;
    const name = track.form[this.turn]!;
    const bars = barsOf(track, name);
    const layout = backingLayout({ width, rows: this.mainRows, top: this.cornerStrip.rows + 1 }, { turns: track.form.length, bars: bars.length, bar: Math.min(this.bar, bars.length - 1), trades: this.trade !== null });
    this.boxes = layout.bars;
    this.parchmentCard(layout.card);
    this.inkWriting = true;
    const piece = this.opened.piece ? contextOf(this).pieces.find(this.opened.piece.chartId) : undefined;
    const { left, right } = this.cornerStrip;
    const song = piece && this.read ? pieceTitle(piece.chart) : null;
    // every style has the same picture on the settings bar, and a style may change the meter: both are named here
    const title = song !== null && !isFigure(track.feel) ? song : t('backing.playedAs', { title: song ?? t('backing.tracks'), feel: t(`backing.feel.${track.feel}`), meter: `${track.meter.num}/${track.meter.den}` });
    this.topBarTitle(title, right - left - 4).x = left + 2;

    track.form.forEach((section, i) => {
      const button = this.button({ ...rectCentre(layout.turns[i]!), label: section, look: 'ink', inkBox: true, inkFilled: true, keepCase: true, tooltip: t('backing.section', { name: section }), onClick: () => this.openTurn(i) });
      button.setActive(i === this.turn);
    });
    const add = this.button({ ...rectCentre(layout.add), label: t('backing.addSection'), icon: TOOL_ICONS.add, iconOnly: true, tooltip: t('backing.addSection'), onClick: () => this.openAdd(add) });
    if (track.form.length > 1) this.button({ ...rectCentre(layout.remove), label: t('backing.removeSection'), icon: TOOL_ICONS.trash, iconOnly: true, tooltip: t('backing.removeSection'), onClick: () => this.change(removeTurn(this.track, this.turn)!, Math.max(0, this.turn - 1), 0) });
    const chords = this.button({ ...rectCentre(layout.chords), label: 'I IV V', keepCase: true, tooltip: t('backing.chords', { name }), onClick: () => this.openProgressions(chords, name) });

    if (layout.pages) this.drawPages(layout.pages, bars.length);
    const undo = this.button({ ...rectCentre(layout.undo), label: t('backing.undo'), icon: TOOL_ICONS.undo, iconOnly: true, tooltip: t('backing.undo'), onClick: () => this.undo() });
    undo.setDisabled(this.past.length === 0);

    this.nowBox = this.add.graphics();
    this.changedBox = this.add.graphics();
    this.root.add([this.nowBox, this.changedBox]);
    this.drawBars(layout.bars, bars, name);

    const onScreen = (room: Rect): Rect => ({ x: this.root.x + room.x * scale, y: this.root.y + room.y * scale, w: room.w * scale, h: room.h * scale });
    this.staffRoom = onScreen(layout.staff);
    this.chordRoom = layout.chord;
    this.lineRooms = layout.trade.map(({ mark, staff }) => ({ mark, staff: onScreen(staff) }));
    this.lines = layout.trade.map(() => ({ chart: null, drawn: '', view: null, lit: '', mark: null, over: null, number: null, marked: '', layout: null }));
    this.rings = this.add.graphics().setDepth(STAFF_OVER);
    this.follow(true);
  }

  /** The arrows to the other lines of a long section; while it plays the lines turn with the music. */
  private drawPages({ previous, next }: { previous: Rect; next: Rect }, bars: number): void {
    const page = Math.floor(Math.min(this.bar, bars - 1) / PAGE_BARS);
    const turn = (to: number) => () => {
      this.bar = this.looked = to * PAGE_BARS;
      this.redraw();
    };
    this.button({ ...rectCentre(previous), label: t('practice.pagePrevious'), icon: TOOL_ICONS.pageUp, iconOnly: true, tooltip: t('practice.pagePrevious'), onClick: turn(page - 1) }).setDisabled(this.playing || page === 0);
    this.button({ ...rectCentre(next), label: t('practice.pageNext'), icon: TOOL_ICONS.pageDown, iconOnly: true, tooltip: t('practice.pageNext'), onClick: turn(page + 1) }).setDisabled(this.playing || (page + 1) * PAGE_BARS >= bars);
  }

  private drawBars(boxes: readonly { bar: number; box: Rect }[], bars: ReturnType<typeof barsOf>, name: string): void {
    const lines = this.add.graphics();
    lines.lineStyle(0.75, PALETTE[C.ink]!, 1);
    this.root.add(lines);
    const beats = beatsOf(this.track);
    // how sure the reading is stands by the chords as read; one set by hand is a person's
    const asRead = this.read?.track.sections.find((s) => s.name === name);
    const readBars = asRead ? parseBars(asRead.bars, beats) : null;
    for (const { bar, box } of boxes) {
      lines.strokeRect(box.x, box.y, box.w, box.h);
      let x = box.x;
      bars[bar]!.forEach(({ chord, beats: own }, place) => {
        const w = (box.w * own) / beats;
        const share = { x, y: box.y, w, h: box.h };
        const read = readBars?.[bar]?.[place];
        const guessed = read && numeralOf(read.chord) === numeralOf(chord) && this.read!.sure[name]![bar]![place]! < SURE_FROM;
        const label = this.chordLabel(chord);
        // a trade is played from the names alone, not looked into: no doubt and no degree beside them
        const named = this.trade !== null || box.h < DEGREE_ROOM;
        const doubt = !guessed || this.trade ? '' : w < DOUBT_ROOM ? '?' : ' ?';
        const button = this.button({
          x: x + w / 2, y: box.y + box.h / 2, width: Math.floor(w) - 2, height: box.h - 2, label: `${label}${doubt}`, ...(named ? { tooltip: numeralOf(chord) } : { sublabel: numeralOf(chord) }), keepCase: true, look: 'ink',
          big: w > 60 && box.h > 26, onClick: () => this.openChords(button, share, name, bar, place, chord),
        });
        x += w;
      });
    }
  }

  private openTurn(turn: number): void {
    if (turn === this.turn) return;
    this.turn = turn;
    this.bar = 0;
    this.looked = 0;
    this.player.change(this.round, this.firstBarOf(turn));
    this.redraw();
  }

  private openAdd(anchor: MenuAnchor): void {
    const { track } = this;
    const like = PROGRESSIONS.find((p) => p.mode === track.mode && p.step === 1)!;
    const next = addTurn(track, null, like);
    this.openMenu(anchor, [
      ...track.sections.map((s) => ({ label: s.name, keepCase: true, tooltip: t('backing.section', { name: s.name }), disabled: addTurn(track, s.name, like) === null, onPick: () => this.change(addTurn(this.track, s.name, like)!, this.track.form.length) })),
      ...(next ? [{ label: `${next.form.at(-1)!}+`, keepCase: true, tooltip: t('backing.newSection', { name: next.form.at(-1)! }), onPick: () => this.change(next, next.form.length - 1) }] : []),
    ], { cell: { w: 24, h: 15 }, columns: 4 });
  }

  private openProgressions(anchor: MenuAnchor, name: string): void {
    const from = this.track.sections.find((s) => s.name === name)!.from;
    const beats = beatsOf(this.track);
    const changed = this.read !== null && trackAt(contextOf(this).profiles.backings, this.place) !== null;
    const read: MenuItem[] = changed ? [{ label: t('backing.asRead'), onPick: () => this.asRead() }] : [];
    this.openMenu(anchor, [...read, ...PROGRESSIONS.filter((p) => p.mode === this.track.mode && (p.feel === undefined || p.feel === this.track.feel) && parseBars(p.bars, beats)).map((p) => ({
      label: progressionLabel(p), keepCase: true, active: p.id === from, onPick: () => this.change(fillSection(this.track, name, p), this.turn, 0),
    }))], { cell: PROGRESSION_CELL, columns: 1, open: 'below' });
  }

  private openChords(anchor: MenuAnchor, share: Rect, name: string, bar: number, place: number, now: DegreeChord): void {
    const { track } = this;
    const choices = chordChoices(track.mode);
    const columns = choices[0]!.length;
    const chords = choices.flat().map((chord): MenuItem => ({
      label: this.chordLabel(chord), keepCase: true, tooltip: numeralOf(chord),
      active: numeralOf(chord) === numeralOf(now), onPick: () => this.changeBar(setChord(this.track, name, bar, place, chord), name, bar),
    }));
    // under the chords, what is done with this one and its bar
    const does = (label: string, icon: Bitmap, next: BackingTrack | null, look = bar): MenuItem => ({ label, icon, tooltip: label, disabled: next === null, onPick: () => next && this.changeBar(next, name, look) });
    const alone = barsOf(track, name)[bar]!.length === 1;
    this.openMenu(anchor, [
      ...chords,
      does(t('backing.splitChord'), TOOL_ICONS.halves, splitChord(track, name, bar, place)),
      does(t('backing.addBar'), TOOL_ICONS.add, addBar(track, name, bar), bar + 1),
      // at the far end, clear of the other two: it takes away
      ...Array.from({ length: columns - 3 }, () => null),
      does(t(alone ? 'backing.removeBar' : 'backing.removeChord'), TOOL_ICONS.trash, removeChord(track, name, bar, place)),
    ], { cell: CHORD_CELL, least: CHORD_CELL_LEAST, columns, groups: [OWN_ROWS, choices.length], shows: (open) => this.markChanged(open ? share : null) });
  }

  /** A frame round the chord whose menu is open: the pointer has left it for the menu, and still it is seen which one changes. */
  private markChanged(share: Rect | null): void {
    const g = this.changedBox?.clear();
    if (!g || !share) return;
    g.fillStyle(CHANGED, 0.18).fillRect(share.x, share.y, share.w, share.h);
    g.lineStyle(1.5, CHANGED, 1).strokeRect(share.x + 1, share.y + 1, share.w - 2, share.h - 2);
  }

  /** A bar of the section changed: it stays in sight, with the notes that fit it. */
  private changeBar(track: BackingTrack, name: string, bar: number): void {
    this.looked = bar;
    this.change(track);
  }

  // what sounds now

  override update(time: number): void {
    super.update(time);
    this.follow(false);
  }

  /** Shows the bar and the chord that sound now (`shownNow`), or, in silence and while the clicks count in, the one looked at. */
  private follow(drawn: boolean): void {
    const where = this.player.where();
    if (where?.begun) this.tradeAt = where.bar;
    const { bar: now, chord, lit: place } = shownNow(this.track, this.turn, where, this.looked);
    const turned = now.turn !== this.turn;
    const moved = now.bar !== this.bar;
    this.bar = now.bar;
    if (!drawn && (turned || (moved && !this.boxes.some((b) => b.bar === now.bar))) && !this.menuOpen) {
      this.turn = now.turn;
      this.redraw();
      return;
    }
    const lit = place === null || turned ? null : `${now.bar}.${place}`;
    if (drawn || lit !== this.lit) this.drawNow(lit === null ? null : now, place ?? 0);
    this.lit = lit;
    // while the player is counted in, the notes are those they will begin on
    const next = (this.playing && this.trade?.now(this.tradeAt).countIn?.chord) || chord;
    if (this.shownChord === null || numeralOf(next) !== numeralOf(this.shownChord)) this.showNotes(next);
    this.showTrade();
  }

  /** The trade's two lines: the game's four bars and the player's as they play them, the one whose turn it is clear and the other faint. */
  private showTrade(): void {
    const { trade, tradeAt: at, playing } = this;
    if (!trade || this.lines.length === 0) return;
    const now = trade.now(at);
    const count = playing ? now.countIn : null;
    LINES.forEach(({ who }, i) => {
      const line = this.lines[i]!;
      // a page turned for the player as they are counted in
      const turn = count && who === 'player' ? null : now[who];
      const chart = turn ? trade.written(turn, at) : (this.blank ??= blankLine(this.track));
      const sounds = playing && now.turn === who;
      const bar = turn && sounds ? now.bar : null;
      // an answer has no rests yet but in the bars gone by, and a line nobody has played none
      const until = !turn ? 0 : bar !== null && who === 'player' ? bar : TRADE_BARS;
      const faint = playing && now.turn !== null && !sounds && !(count && who === 'player');
      const drawn = `${until}${faint}`;
      if (chart !== line.chart || drawn !== line.drawn) this.drawLine(line, this.lineRooms[i]!.staff, chart, until, faint);
      line.drawn = drawn;
      const lit = sounds && (who === 'game' || this.held.size > 0) ? soundingAt(chart, trade.tickOf(turn!, at)) : [];
      if (lit.join() !== line.lit) {
        line.lit = lit.join();
        line.view!.setInks(new Map(lit.map((n) => [n, RING])));
      }
      const left = who === 'player' && count ? count.left : null;
      // before the first note the ear says who begins
      const begins = now.turn === null && who === 'game';
      const marked = [left, sounds || begins, bar, drawn].join('.');
      if (marked !== line.marked) this.markTurn(i, sounds || begins, left, bar);
      line.marked = marked;
    });
  }

  private drawLine(line: TradeLine, room: Rect, chart: Chart, until: number, faint: boolean): void {
    const { noteNaming, staffGap } = contextOf(this).profiles;
    line.view?.destroy();
    const layout = answerLineLayout(chart, { viewport: { width: room.w, height: room.h }, ...staffSpaceLimits(this.scale.zoom), staffGap, noteNaming });
    line.chart = chart;
    line.lit = '';
    line.layout = layout;
    line.view = new StaffView(this, { ...layout, rests: layout.rests.filter((r) => chart.rests[r.index]!.bar < until) }, undefined, { noteNames: false, fingers: false }, { x: room.x, y: room.y });
    if (faint) line.view.veil([{ from: 0, to: TRADE_BARS - 1 }], 'dim');
  }

  /** Whose line it is: an ear for the game's bars, hands for the player's, on gold in their turn; the bar that sounds; the number that counts the player in. */
  private markTurn(at: number, lit: boolean, count: number | null, bar: number | null): void {
    const { mark: box, staff: room } = this.lineRooms[at]!;
    const line = this.lines[at]!;
    const { icon } = LINES[at]!;
    line.mark?.destroy();
    line.mark = this.add.container(0, 0);
    this.root.add(line.mark);
    if (lit) line.mark.add(this.add.graphics().fillStyle(NOW, 1).fillRoundedRect(box.x, box.y, box.w, box.h, 2));
    line.mark.add(this.iconObject(Math.round(box.x + (box.w - icon.width) / 2), Math.round(box.y + (box.h - icon.height) / 2), icon));
    line.mark.setAlpha(lit || bar !== null || !this.playing ? 1 : 0.4);

    line.over ??= this.add.graphics().setDepth(STAFF_OVER);
    const g = line.over.clear();
    const here = line.layout!.bars[bar ?? 0]!;
    const [top, bottom] = [room.y + line.layout!.systems[0]!.topLineY, room.y + line.layout!.systems[0]!.bottomLineY];
    const pad = 2 * line.layout!.staffSpace;
    if (bar !== null) g.fillStyle(NOW, NOW_BAR).fillRect(room.x + here.x, top - pad, here.width, bottom - top + 2 * pad);
    line.number?.destroy();
    line.number = null;
    if (count === null) return;
    // on the bar they begin with, over the staff
    const [x, y] = [room.x + here.x + here.width / 2, (top + bottom) / 2];
    g.fillStyle(NOW, 1).fillCircle(x, y, room.h * 0.36);
    const size = (room.h * COUNT_SHARE) / CAP_HEIGHT;
    line.number = this.add.existing(new SharpText(this, 0, 0, String(count), { color: C.ink }, 1)).setDepth(STAFF_OVER + 1).setScale(size);
    line.number.setPosition(x - (line.number.width * size) / 2, y - (CAP_HEIGHT * size) / 2);
  }

  /** Lights the part of the bar whose chord sounds. */
  private drawNow(now: PlayedBar | null, chord: number): void {
    const g = this.nowBox?.clear();
    const box = now ? this.boxes.find((b) => b.bar === now.bar)?.box : undefined;
    if (!g || !now || !box) return;
    const beats = beatsOf(this.track);
    const before = now.chords.slice(0, chord).reduce((sum, c) => sum + c.beats, 0);
    g.fillStyle(NOW, 0.75).fillRect(box.x + (box.w * before) / beats, box.y, (box.w * now.chords[chord]!.beats) / beats, box.h);
  }

  private showNotes(chord: DegreeChord): void {
    const { staffRoom: room } = this;
    if (!room) return;
    const { noteNaming, staffGap } = contextOf(this).profiles;
    this.shownChord = chord;
    this.nameChord(chord);
    this.staff?.destroy();
    const { chart, chord: own } = fittingNotes(this.track, chord);
    const options = { viewport: { width: room.w, height: room.h }, ...staffSpaceLimits(this.scale.zoom), barsPerLine: this.trade ? 2 * CIRCLE_SCALE_BARS : CIRCLE_SCALE_BARS, staffGap, noteNaming };
    this.staffLayout = chordStaffLayout(chart, options);
    this.staff = new StaffView(this, this.staffLayout, undefined, { noteNames: false, fingers: false }, { x: room.x, y: room.y });
    this.staff.setInks(new Map(chart.notes.flatMap((_, i) => (own.includes(i) ? [] : [[i, NOTE_FAINT] as const]))));
    this.drawRings();
  }

  /** While bars are traded: the name of the chord whose notes the staff shows, big enough to catch from the keys. */
  private nameChord(chord: DegreeChord): void {
    const { chordRoom: room } = this;
    this.chordName?.destroy();
    this.chordName = null;
    if (!room) return;
    const name = this.sceneText(0, 0, this.chordLabel(chord), { color: C.ink, keepCase: true });
    const size = Math.min((room.h * CHORD_SHARE) / CAP_HEIGHT, (room.w - 4) / name.width);
    this.chordName = name.setScale(size).setPosition(room.x + (room.w - name.width * size) / 2, room.y + (room.h - CAP_HEIGHT * size) / 2);
    this.root.add(this.chordName);
  }

  private chordLabel(chord: DegreeChord): string {
    return chordText(this.track, chord, contextOf(this).profiles.noteNaming);
  }

  /** A ring on the note of every key held, whatever its octave: what is played, not whether it is right. */
  private drawRings(): void {
    const g = this.rings?.clear();
    const { staffLayout: layout, staffRoom: room, shownChord } = this;
    if (!g || !layout || !room || !shownChord) return;
    const { notes } = fittingNotes(this.track, shownChord).chart;
    g.lineStyle(layout.staffSpace * 0.22, RING, 1);
    for (const glyph of layout.notes) {
      if ([...this.held].some((midi) => pitchClass(midi) === pitchClass(notes[glyph.index]!.midi))) g.strokeCircle(room.x + glyph.column, room.y + glyph.y, layout.staffSpace * 1.1);
    }
  }
}

/** A progression as its numerals, or by its name where nobody would read it from them. */
function progressionLabel(p: Progression): string {
  if (p.nameKey) return t(p.nameKey as Parameters<typeof t>[0]);
  const chords = p.bars.split(/[\s|]+/).filter((c, i, all) => c !== '' && c !== all[i - 1]);
  // a round that only comes twice is written once
  const half = chords.slice(0, chords.length / 2);
  return (half.every((c, i) => c === chords[half.length + i]) && chords.length % 2 === 0 ? half : chords).join('  ');
}
