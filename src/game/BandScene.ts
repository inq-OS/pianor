import { bandMembers } from '../core/band/persuade';
import { STUDENT, jobAt, keepRoom, seat, seatsOf, sittersFor, type Member, type Seats, type Sitter } from '../core/band/seats';
import { jobOf, partPieceId, type Job, type PartId } from '../core/band/tune';
import { characterKnown } from '../core/character/character';
import type { Chart } from '../core/chart';
import type { WorldState } from '../core/island/worldState';
import { bandPageLayout, rollDashes, rollX, type BandLine } from '../core/layout/bandPage';
import { rectCentre } from '../core/layout/rect';
import { pieceLearned } from '../core/learn/route';
import { MARK } from '../core/text/marks';
import { pieceTitle } from '../core/text/pieceTitle';
import { t } from '../core/text/strings';
import { Transport } from '../core/transport';
import { bandPace } from './adventure/bandTalk';
import { CHARACTERS, MUSICIANS } from './adventure/scenesData';
import { lineText } from './adventure/sceneScript';
import type { BandPlayer } from './band/BandPlayer';
import { loadMusicians, partsTaken, playTogether, type PartTaken } from './band/musiciansUnder';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelScene, type MenuItem, type ToolbarItem } from './ui/pixel/PixelScene';
import { talkColour } from './ui/pixel/talkArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';

export interface BandData {
  /** The tune to open on; absent: the one the student left. */
  tune?: string;
}

/** Time before the first sound, so the audio clock, the instruments and the screen are ready. */
const LEAD_IN_MS = 300;
const TUNE_CELL = { w: 150, h: 14 };
const SITTER_CELL = { w: 104, h: 16 };
/** A job nobody has: its notes are only hinted at. */
const NOBODY_ALPHA = 0.22;

/**
 * The student's band in their room (ft_1_83, slice 2): a tune, its four jobs as four lines of notes, and who does each. The
 * student gives the jobs, hears the band play, and goes to the practice screen to play their own part with it. The musicians are
 * heard and named here, never seen: the room stays private (d354).
 */
export class BandScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override keyboardNavigation = true;

  private opened: BandData = {};
  private world: WorldState | null = null;
  private members: readonly Member[] = [];
  private tunes: readonly string[] = [];
  private tune = '';
  private seats: Seats = {};
  /** The student plays the fuller part of their job. */
  private full = false;
  /** The band as it plays the tune once to be heard; null in silence. */
  private heard: { player: BandPlayer; transport: Transport } | null = null;
  private now: Phaser.GameObjects.Graphics | null = null;
  private lines: readonly BandLine[] = [];

  constructor() {
    super('band');
  }

  init(data?: BandData): void {
    this.opened = data ?? {};
    this.world = null;
    this.heard = null;
    this.members = [];
    this.seats = {};
  }

  override create(): void {
    const { profiles, pieces } = contextOf(this), { id } = profiles.profile;
    this.tunes = pieces.bandTunes();
    this.tune = this.known(this.opened.tune) ?? this.tunes[0] ?? '';
    void profiles.worldOf(id).then((world) => {
      if (!world || !this.sys.isActive() || profiles.profile.id !== id) return;
      this.world = world;
      this.members = bandMembers(world).flatMap(({ character, job }) => {
        const musician = MUSICIANS.get(character);
        return musician ? [{ character, jobs: musician.jobs, job }] : [];
      });
      const room = world.band?.room;
      this.seats = seatsOf(room?.seats, this.members);
      this.tune = this.known(this.opened.tune) ?? this.known(room?.tune) ?? this.tune;
      this.full = room?.full === true;
      void loadMusicians(this.taken, contextOf(this).audio);
      this.redraw();
    });
    this.onWindowKey((e) => {
      if (e.key !== ' ' || e.repeat || this.menuOpen || this.sys.isPaused()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggle();
    });
    this.events.once('shutdown', () => this.silence());
    super.create();
  }

  private known(tune: string | undefined): string | undefined {
    return tune !== undefined && this.tunes.includes(tune) ? tune : undefined;
  }

  /** The page as it stands, for the tests. */
  get page(): { tune: string; seats: Seats; full: boolean; playing: boolean } {
    return { tune: this.tune, seats: this.seats, full: this.full, playing: this.heard !== null };
  }

  private get job(): Job {
    return jobAt(this.seats, STUDENT) ?? 'tune';
  }

  /** The student's part as a piece. */
  private get ownPart(): string {
    return partPieceId(this.tune, this.full ? `${this.job}-full` : this.job);
  }

  private get taken(): PartTaken[] {
    return partsTaken(this, this.tune, this.seats);
  }

  private chartOf(part: string): Chart | undefined {
    return contextOf(this).pieces.find(part)?.chart;
  }

  private learned(part: string): boolean {
    const { profiles } = contextOf(this), chart = this.chartOf(part);
    return chart !== undefined && pieceLearned(chart, profiles.learnProgressOf(part), profiles.learnSettings);
  }

  private titleOf(tune: string): string {
    const title = pieceTitle(this.chartOf(partPieceId(tune, 'tune'))!), end = title.lastIndexOf(': ');
    return end < 0 ? title : title.slice(0, end);
  }

  private nameOf(who: Sitter | null): string {
    if (who === null) return t('band.nobody');
    if (who === STUDENT) return t('band.you');
    const def = CHARACTERS.get(who);
    if (!def || !this.world || !characterKnown(this.world.flags, who)) return t('character.unknown');
    return def.name.kind === 'generated' ? def.id : lineText(def.name.name);
  }

  /** Another tune, another arrangement or part: drawn, kept, and heard anew where it was sounding. */
  private change(next: { tune?: string; seats?: Seats; full?: boolean }): void {
    const sounding = this.heard !== null;
    this.silence();
    this.tune = next.tune ?? this.tune;
    this.seats = next.seats ?? this.seats;
    this.full = next.full ?? this.full;
    if (this.world) {
      const { profiles } = contextOf(this), { id } = profiles.profile;
      this.world = keepRoom(this.world, { tune: this.tune, seats: this.seats, ...(this.full ? { full: true } : {}) });
      void this.watchSave(`world:${id}`, profiles.saveWorld(id, this.world));
    }
    if (sounding) this.listen();
    this.redraw();
  }

  private toggle(): void {
    if (this.heard) this.silence();
    else this.listen();
    this.redraw();
  }

  /** The whole band plays the tune once, the student's part on the piano: how the arrangement sounds, before it is played. */
  private listen(): void {
    const chart = this.chartOf(this.ownPart), { audio } = contextOf(this);
    if (!chart) return;
    const { taken } = this, percent = this.pace, transport = new Transport(chart, { tempoPercent: percent, countInBars: 0 });
    void loadMusicians(taken, audio).then(() => {
      if (this.heard?.transport === transport) transport.start(audio.clock.nowMs() + LEAD_IN_MS);
    });
    this.heard = { transport, player: playTogether({ parts: taken, own: chart, percent, loops: false }, transport, audio, null) };
  }

  private silence(): void {
    this.heard?.player.stop();
    this.heard = null;
  }

  private get pace(): number {
    return bandPace(this, this.ownPart);
  }

  protected override back(): void {
    startScene(this, 'profile');
  }

  protected override clear(): void {
    this.now = null;
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.tunes.length === 0) return [];
    const own = this.ownPart, fromSong = { bandTune: this.tune, seats: this.seats };
    const tunes = (): MenuItem[] => this.tunes.map((tune) => ({ label: this.titleOf(tune), keepCase: true, active: tune === this.tune, onPick: () => this.change({ tune }) }));
    return [
      { label: t('band.tunes'), icon: TOOL_ICONS.songs, iconOnly: true, tooltip: t('band.tunes'), menu: { cell: TUNE_CELL, columns: 1, items: tunes }, onClick: () => undefined },
      { label: t('band.full'), icon: TOOL_ICONS.steps, iconOnly: true, active: this.full, onClick: () => this.change({ full: !this.full }) },
      { label: t(this.heard ? 'band.stop' : 'band.hear'), icon: this.heard ? TOOL_ICONS.stop : TOOL_ICONS.sound, iconOnly: true, active: this.heard !== null, onClick: () => this.toggle() },
      ...(contextOf(this).flags.learn ? [{ label: t('band.learn'), icon: TOOL_ICONS.learn, iconOnly: true, onClick: () => startScene(this, 'practice', { chartId: own, learn: true, oneOff: true, fromSong }) }] : []),
      { label: t('band.play'), icon: TOOL_ICONS.play, iconOnly: true, main: true, onClick: () => startScene(this, 'practice', { chartId: own, percent: this.pace, fromSong }) },
    ];
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    if (this.tunes.length === 0) return;
    const layout = bandPageLayout({ width, rows: this.mainRows, top: this.cornerStrip.rows + 1 });
    this.parchmentCard(layout.card);
    this.inkWriting = true;
    const { left, right } = this.cornerStrip;
    this.topBarTitle(this.titleOf(this.tune), right - left - 4).x = left + 2;
    this.lines = layout.lines;
    const parts = new Map<Job, PartId>(this.taken.map(({ part }) => [jobOf(part), part]));
    const ink = this.add.graphics();
    this.root.add(ink);
    for (const { job, who, roll } of layout.lines) {
      const sitter = this.seats[job] ?? null, own = sitter === STUDENT, part = own ? this.ownPart : partPieceId(this.tune, parts.get(job) ?? job);
      const button = this.button({
        ...rectCentre(who), label: `${this.nameOf(sitter)}${own && this.learned(part) ? ` ${MARK.right}` : ''}`, sublabel: t(`band.job.${job}`), keepCase: true, look: 'ink', inkBox: true, inkFilled: true,
        tooltip: t('band.who'), onClick: () => this.openSitters(button, job),
      });
      button.setActive(own);
      ink.lineStyle(0.75, PALETTE[C.ink]!, 0.5).strokeRect(roll.x, roll.y, roll.w, roll.h);
      const chart = this.chartOf(part);
      if (!chart) continue;
      const colour = own || sitter === null ? C.ink : talkColour('character', sitter);
      ink.fillStyle(PALETTE[colour]!, sitter === null ? NOBODY_ALPHA : 1);
      for (const dash of rollDashes(chart, roll)) {
        ink.fillRect(dash.x, dash.y, dash.w, dash.h);
        // a musician's color is light, made for the night of a talk: an ink rim holds it on the parchment
        if (!own && sitter !== null) ink.lineStyle(0.6, PALETTE[C.ink]!, 1).strokeRect(dash.x, dash.y, dash.w, dash.h);
      }
    }
    this.now = this.add.graphics();
    this.root.add(this.now);
  }

  private openSitters(anchor: { rect: { x: number; y: number; width: number; height: number } }, job: Job): void {
    const now = this.seats[job] ?? null;
    this.openMenu(anchor, sittersFor(this.seats, job, this.members).map((who) => ({
      label: this.nameOf(who), keepCase: true, active: who === now, onPick: () => this.change({ seats: seat(this.seats, job, who, this.members) }),
    })), { cell: SITTER_CELL, columns: 1 });
  }

  override update(time: number): void {
    super.update(time);
    const { heard, now } = this, chart = heard ? this.chartOf(this.ownPart) : undefined;
    now?.clear();
    if (!heard || !chart) return;
    const at = contextOf(this).audio.clock.nowMs(), { songStartMs, endMs } = heard.transport;
    if (songStartMs === null || at < songStartMs) return;
    if (at >= endMs!) {
      this.heard = null;
      this.redraw();
      return;
    }
    const tick = heard.transport.tickAt(at)!;
    now?.lineStyle(1, PALETTE[C.red]!, 1);
    for (const { roll } of this.lines) {
      const x = rollX(chart, tick, roll);
      now?.lineBetween(x, roll.y, x, roll.y + roll.h);
    }
  }
}
