import { chordText } from '../core/backing/chordNames';
import { ChordPlay } from '../core/band/chordPlay';
import type { Lead } from '../core/band/following';
import { chordOf, chordPlaces, fitOf, keepChords, movedPart, ownChordsChart, rubsAt, type ChordPlace, type GivenChord } from '../core/band/ownChords';
import type { Seats } from '../core/band/seats';
import { jobOf, partPieceId } from '../core/band/tune';
import { moveOf } from '../core/band/playing';
import type { Chart, ChartNote } from '../core/chart';
import { barIndexAtTick } from '../core/chart/time';
import type { WorldState } from '../core/island/worldState';
import { tickX } from '../core/layout/beatLane';
import { placeChords } from '../core/layout/chordLine';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { layoutForSettings } from '../core/layout/staffSettings';
import type { StaffLayout } from '../core/layout/staffTypes';
import { t } from '../core/text/strings';
import { Transport } from '../core/transport';
import { bandPace } from './adventure/bandTalk';
import { bandTitle } from './band/bandTitle';
import type { BandPlayer } from './band/BandPlayer';
import { loadMusicians, partsTaken, playTogether, scoreOf, type PartTaken } from './band/musiciansUnder';
import { RoundsHeard } from './band/RoundsHeard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { DEFAULT_THEME, StaffView } from './ui/staff/StaffView';

export interface OwnChordsData {
  tune: string;
  /** Who plays what; the student has the chords. */
  seats: Seats;
  /** Whose evening the band's page was open for. */
  host?: string;
}

/** Time before the first sound, so the audio clock, the instruments and the screen are ready. */
const LEAD_IN_MS = 600;
/** Between the title and the staff's paper, in art pixels. */
const STAFF_GAP = 3;
/** The place whose chord is awaited: a gold band over both staves, as long as the chord lasts. */
const PLACE = { fill: 0.2, edge: 0.75, over: 1.2 };

/**
 * The student gives the chords (ft_1_83 rule 7, step 4): the tune stands on the staff, a musician plays it, and at each place under
 * it the student's left hand plays a chord of their own, by which the bass and the second voice go. The band waits for each chord.
 * What was given stands on the staff the next time round. The rules are `core/band/ownChords.ts` and `chordPlay.ts`.
 */
export class OwnChordsScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override keyboardNavigation = false;
  protected override autoPlayHere = true;

  private opened!: OwnChordsData;
  private world: WorldState | null = null;
  private tune!: Chart;
  private places: readonly ChordPlace[] = [];
  private parts: readonly PartTaken[] = [];
  private hand!: ChordPlay;
  private transport!: Transport;
  private band: BandPlayer | null = null;
  private heard: RoundsHeard | null = null;
  private staff: StaffView | null = null;
  /** The last chord has sounded to its end. */
  private over = false;
  private changed = false;
  private round = 0;

  constructor() {
    super('ownChords');
  }

  init(data: OwnChordsData): void {
    this.opened = data;
    this.world = null;
    this.band = this.heard = null;
    this.changed = this.over = false;
    this.round = 0;
    const { pieces } = contextOf(this), piece = pieces.find(partPieceId(data.tune, 'tune'))!;
    this.tune = piece.chart;
    this.places = chordPlaces(piece.chart, piece.chart.chords ?? '') ?? [];
    this.parts = partsTaken(this, data.tune, data.seats).map((part) => ({ ...part, move: moveOf(part.chart, part.instrument) }));
    this.hand = this.newHand([]);
    this.transport = this.newTransport();
  }

  override create(): void {
    const { audio, profiles, keyboard } = contextOf(this), { id } = profiles.profile;
    void loadMusicians(this.parts, audio);
    void profiles.worldOf(id).then((world) => {
      if (!this.sys.isActive() || profiles.profile.id !== id) return;
      this.world = world ?? null;
      this.begin(world?.band?.chords?.[this.opened.tune] ?? []);
    });
    const stop = keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0 && this.scene.isActive() && this.world) this.pressed(event.midi);
    });
    this.input.keyboard?.on('keydown-ESC', () => this.back());
    this.onWindowKey((e) => {
      if (e.key !== ' ' || e.repeat || !this.world || this.sys.isPaused()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggle();
    });
    this.events.once('shutdown', () => {
      stop();
      contextOf(this).awaited?.(null);
      this.silence();
      this.keep();
    });
    super.create();
  }

  /** The page as it stands, for the tests. */
  get page(): { keys: readonly (readonly number[])[]; awaited: number | null; over: boolean; hears: boolean; rate: number } {
    return { keys: this.hand.keys, awaited: this.over ? null : this.hand.awaited, over: this.over, hears: this.heard !== null, rate: this.transport.rate };
  }

  private get percent(): number {
    return bandPace(this, partPieceId(this.opened.tune, 'chords'));
  }

  private newTransport(): Transport {
    return new Transport(this.tune, { tempoPercent: this.percent, countInBars: 0 });
  }

  private newHand(kept: readonly (readonly number[])[]): ChordPlay {
    const clock = this.newTransport();
    clock.start(0);
    return new ChordPlay(this.places.map(({ from, to }) => clock.timeOfTick(to)! - clock.timeOfTick(from)!), kept);
  }

  /** The tune from its start: a pick-up sounds by itself, then the band waits for the first chord. */
  private begin(kept: readonly (readonly number[])[]): void {
    const { audio } = contextOf(this);
    this.silence();
    this.keep();
    this.round += 1;
    this.over = false;
    this.hand = this.newHand(kept);
    this.transport = this.newTransport();
    this.band = playTogether({ parts: this.movedParts, percent: this.percent, loops: false, lead: () => this.lead }, this.transport, audio, null);
    if (this.places[0]!.from > 0) this.transport.start(audio.clock.nowMs() + LEAD_IN_MS);
    this.redraw();
  }

  private get lead(): Lead {
    const at = (place: number | null) => (place === null ? null : this.places[place]!.from);
    return { played: at(this.hand.given), awaited: at(this.hand.awaited) };
  }

  /** The student's chords so far; null where none was ever given. */
  private get given(): (GivenChord | null)[] {
    return this.places.map((place, i) => chordOf(this.tune.keyMap[0]!, this.hand.keys[i]!, place.leans));
  }

  /** The musicians' parts as they go with the student's chords; the tune is the tune. */
  private get movedParts(): PartTaken[] {
    const { given, places, tune } = this;
    return this.parts.map((part) => (jobOf(part.part) === 'tune' ? part : { ...part, chart: movedPart(part.chart, tune, places, given, part.part) }));
  }

  private pressed(midi: number): void {
    if (this.heard) this.silence();
    // after the end a key begins the tune anew; where the tune begins with that chord it is the first one already
    if (this.over || this.band === null) {
      this.begin(this.hand.keys);
      if (this.places[0]!.from > 0) return;
    }
    this.hand.press(midi, contextOf(this).audio.clock.nowMs());
    this.takeChord();
  }

  /** The band goes on from the chord just given. */
  private takeChord(): void {
    const now = contextOf(this).audio.clock.nowMs(), taken = this.hand.take(now);
    if (!taken) return;
    const { from } = this.places[taken.place]!;
    if (taken.first) {
      if (this.transport.started) this.transport.follow(from, now, taken.rate);
      else this.transport.startAtTick(from, now);
    }
    this.changed = true;
    this.band?.revise(scoreOf({ parts: this.movedParts, percent: this.percent }), from);
    this.band?.beat();
    this.redraw();
  }

  override update(): void {
    const now = contextOf(this).audio.clock.nowMs();
    if (this.heard) {
      if (this.heard.step(now) !== 'over') return;
      this.silence();
      this.redraw();
      return;
    }
    this.takeChord();
    const { endMs } = this.transport;
    if (this.over || !this.world || this.hand.awaited !== null || endMs === null || now < endMs) return;
    this.over = true;
    this.keep();
    this.redraw();
  }

  private silence(): void {
    this.band?.stop();
    this.heard?.stop();
    this.band = this.heard = null;
  }

  private keep(): void {
    if (!this.world || !this.changed) return;
    const { profiles } = contextOf(this), { id } = profiles.profile;
    this.changed = false;
    this.world = keepChords(this.world, this.opened.tune, this.hand.keys);
    void this.watchSave(`world:${id}`, profiles.saveWorld(id, this.world));
  }

  /** The tune in time with the student's chords on the piano, or silence. */
  private toggle(): void {
    if (this.heard) this.silence();
    else this.listen();
    this.redraw();
  }

  private listen(): void {
    const { audio } = contextOf(this);
    this.silence();
    this.over = true;
    this.keep();
    const heard = this.heard = new RoundsHeard({ own: this.ownChart, percent: this.percent, rounds: [this.movedParts] }, audio);
    void loadMusicians(this.parts, audio).then(() => {
      if (this.heard === heard) heard.begin(audio.clock.nowMs() + LEAD_IN_MS);
    });
  }

  private get ownChart(): Chart {
    return ownChordsChart(this.tune, this.places, this.hand.keys);
  }

  /** The tune over the student's chords, on two staves. */
  private get written(): Chart {
    const { tune, ownChart: own } = this, notes = [...tune.notes, ...own.notes].sort((a, b) => a.tick - b.tick);
    const midis = notes.map((n) => n.midi);
    return { ...tune, id: own.id, tracks: [...tune.tracks, ...own.tracks], notes, rests: [...tune.rests, ...own.rests].sort((a, b) => a.tick - b.tick), range: { low: Math.min(...midis), high: Math.max(...midis) } };
  }

  protected override back(): void {
    const { tune, host } = this.opened;
    startScene(this, 'band', { tune, ...(host === undefined ? {} : { host }) });
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (!this.world) return [];
    const any = this.hand.keys.some((keys) => keys.length > 0);
    return [
      { label: t(this.heard ? 'band.stop' : 'ownChords.hear'), icon: this.heard ? TOOL_ICONS.stop : TOOL_ICONS.sound, iconOnly: true, active: this.heard !== null, disabled: !any, onClick: () => this.toggle() },
      { label: t('ownChords.again'), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('ownChords.again'), main: true, onClick: () => this.begin(this.hand.keys) },
    ];
  }

  protected draw(): void {
    const { scale, height } = this.px, { profiles } = contextOf(this), { places, given } = this;
    this.sky();
    const { left, right } = this.cornerStrip;
    this.topBarTitle(bandTitle(this.tune), right - left - 4).x = left + 2;
    const awaited = this.over || this.heard || !this.world ? null : this.hand.awaited, place = awaited === null ? undefined : places[awaited];
    // the written chord's keys, for the power user's auto-player (ft_1_57.AC5)
    contextOf(this).awaited?.(place ? { keys: place.chord.tones.map((pc) => 48 + pc), id: `${this.round}:${awaited}` } : null);
    const chart = this.written, staffTop = this.cornerStrip.rows + STAFF_GAP, top = this.mainTop + staffTop * scale;
    const options = {
      viewport: { width: this.scale.width, height: Math.max(1, (Math.min(this.mainRows, height) - staffTop - 4) * scale) }, ...staffSpaceLimits(this.scale.zoom),
      chordRoom: true, staffGap: profiles.staffGap, noteNaming: profiles.noteNaming,
    };
    const layout = layoutForSettings(chart, options, profiles.staffSettings);
    const staff = this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }, []);
    const names = places.flatMap(({ from }, i) => (this.hand.keys[i]!.length > 0 ? [{ tick: from, name: this.nameOf(given[i]!) }] : [{ tick: from, name: '' }]));
    staff.setChordLine(placeChords(layout, chart, names).filter((c) => c.name !== ''));
    staff.setInks(this.inks(chart));
    if (!place) return;
    staff.showBar(barIndexAtTick(chart.bars, place.from));
    this.drawPlace(layout, chart, place, top);
  }

  private nameOf(chord: GivenChord): string {
    return chord.name ? chordText(this.tune.keyMap[0]!, chord.name, contextOf(this).profiles.noteNaming) : '';
  }

  /** What the tune rests on: its notes in green where they are the chord's, in red with the chord's own where they rub a half step apart. */
  private inks(chart: Chart): Map<number, number> {
    const { given, places } = this, { awaited } = this.hand, inks = new Map<number, number>();
    places.forEach((place, i) => {
      const chord = given[i];
      if (!chord || (awaited !== null && i >= awaited)) return;
      const fit = fitOf(chord, place.leans), within = (n: ChartNote) => n.tick >= place.from && n.tick < place.to;
      const inked = fit === 'fits' ? place.leans : fit === 'rubs' ? rubsAt(chord, place.leans, this.hand.keys[i]!) : [];
      chart.notes.forEach((n, index) => { if (within(n) && inked.includes(n.midi)) inks.set(index, fit === 'fits' ? DEFAULT_THEME.correct : DEFAULT_THEME.wrong); });
    });
    return inks;
  }

  private drawPlace(layout: StaffLayout, chart: Chart, place: ChordPlace, top: number): void {
    const bar = layout.bars[barIndexAtTick(chart.bars, place.from)]!, line = layout.systems[bar.system]!, S = layout.staffSpace;
    const next = barIndexAtTick(chart.bars, Math.min(place.to, chart.bars.at(-1)!.endTick - 1)), sameLine = layout.bars[next]!.system === bar.system && place.to < chart.bars.at(-1)!.endTick;
    const x = tickX(layout, chart, bar, place.from) - S, end = sameLine ? tickX(layout, chart, layout.bars[next]!, place.to) - S * 1.2 : line.right;
    const y = top + line.topLineY - PLACE.over * S, h = line.bottomLineY - line.topLineY + 2 * PLACE.over * S;
    const band = this.staff!.own(this.add.graphics());
    band.fillStyle(PALETTE[C.gold]!, PLACE.fill).fillRect(x, y, end - x, h).lineStyle(Math.max(1, S * 0.15), PALETTE[C.gold]!, PLACE.edge).strokeRect(x, y, end - x, h);
  }
}
