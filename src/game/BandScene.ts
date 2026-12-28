import { bandGain } from '../core/backing/book';
import { hasOwnChords } from '../core/band/ownChords';
import { ROUNDS, flipRound, restsIn, roundsOf, seatsInRound, type Rests } from '../core/band/rounds';
import { STUDENT, jobAt, keepRoom, playedSeats, seat, sittersFor, type Member, type Seats, type Sitter } from '../core/band/seats';
import { JOB_PLACE, jobOf, partPieceId, type Job } from '../core/band/tune';
import { characterKnown } from '../core/character/character';
import type { Chart } from '../core/chart';
import type { WorldState } from '../core/island/worldState';
import { bandPageLayout, rollDashes, rollX, type BandLine } from '../core/layout/bandPage';
import { rectCentre } from '../core/layout/rect';
import { pieceLearned } from '../core/learn/route';
import { MARK, lapMark } from '../core/text/marks';
import { t } from '../core/text/strings';
import { handOf } from '../core/band/bothHands';
import { bandPace } from './adventure/bandTalk';
import { eveningAhead, kindOfTune, ownKeys, roomSet } from './adventure/bandWishes';
import { CHARACTERS } from './adventure/scenesData';
import { lineText } from './adventure/sceneScript';
import { bothWithOwn } from './band/bothWithOwn';
import { bandTitle } from './band/bandTitle';
import { loadMusicians, partsTaken, type OwnKeys, type PartTaken } from './band/musiciansUnder';
import { RoundsHeard } from './band/RoundsHeard';
import { contextOf } from './context';
import { dayString } from '../io/teacher/teacherDesk';
import { startScene } from './scenes';
import { C, PALETTE } from './ui/pixel/palette';
import type { PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene, type MenuItem, type ToolbarItem } from './ui/pixel/PixelScene';
import { talkColour } from './ui/pixel/talkArt';
import type { Bitmap } from './ui/pixel/bitmap';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { SharpImage } from './ui/sharp/SharpImage';
import { chairShape, eveningPlate, kindShape, type EveningAhead } from './ui/sharp/wishShapes';

export interface BandData {
  /** The tune to open on; absent: the one the student left. */
  tune?: string;
  /** Whose evening the band is set up for: the host who sent the student here. */
  host?: string;
}

/** Time before the first sound, so the audio clock, the instruments and the screen are ready. */
const LEAD_IN_MS = 300;
const TUNE_CELL = { w: 178, h: 14 };
/** Two columns: a dozen tunes under one another are higher than the screen, and the menu opens off it. */
const TUNE_COLUMNS = 2;
/** The switch of the student's fuller part, at the end of their own line's button. */
const FULL = { w: 22, gap: 3 };
/** The switch beside it that adds the chords for the other hand: as wide as its two hands ask. */
const BOTH_W = 26;
const SITTER_CELL = { w: 104, h: 16 };
/** A job nobody has: its notes are only hinted at. */
const NOBODY_ALPHA = 0.22;
/** The student's rounds: a pale tint with no frame, for they play in all and there is nothing to press. */
const OWN_ROUND = { fill: 0.16, text: 0.75 };
/** Between the tune's title and the evening ahead. */
const AHEAD_GAP = 6;
/** From a musician's chair to the end of its button. */
const CHAIR_PAD = 5;
/** A round a musician rests in. */
const RESTS_ALPHA = 0.45;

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
  /** The save is read: until then the page is empty, so no press meets a band that is not there yet. */
  private ready = false;
  private members: readonly Member[] = [];
  private tunes: readonly string[] = [];
  private tune = '';
  private seats: Seats = {};
  /** The rounds in which a job is silent. */
  private rests: Rests = {};
  /** The student plays the fuller part of their job. */
  private full = false;
  /** The student gives the beat (rule 7, step 3); else the band keeps it. */
  private leads = false;
  /** The student who has the tune plays the chords with it (step 5); whoever sits on them rests. */
  private both = false;
  /** The band goes by the chords the student gave a tune, where it can (step 4). */
  private ownChords = false;
  /** The band as it plays the rounds of the tune to be heard; null in silence. */
  private heard: RoundsHeard | null = null;
  /** The notes on the lines, painted anew as a round begins. */
  private notes: Phaser.GameObjects.Graphics | null = null;
  private now: Phaser.GameObjects.Graphics | null = null;
  private lines: readonly BandLine[] = [];
  /** The jobs that are not the student's, for the help. */
  private othersParts: PixelButton[] = [];

  constructor() {
    super('band');
  }

  init(data?: BandData): void {
    this.opened = data ?? {};
    this.world = null;
    this.ready = false;
    this.heard = null;
    this.members = [];
    this.seats = {};
    this.rests = {};
    this.leads = this.ownChords = this.both = false;
  }

  override create(): void {
    const { audio, profiles, pieces } = contextOf(this), { id } = profiles.profile;
    audio.band.setVolume(bandGain(profiles.backings));
    this.tunes = pieces.bandTunes();
    this.tune = this.known(this.opened.tune) ?? this.tunes[0] ?? '';
    void profiles.worldOf(id).then((world) => {
      if (!this.sys.isActive() || profiles.profile.id !== id) return;
      this.ready = true;
      this.world = world ?? null;
      const room = roomSet(this, this.world);
      this.members = room.members;
      this.seats = room.seats;
      this.tune = this.known(this.opened.tune) ?? room.tune;
      this.full = room.full;
      this.rests = room.rests;
      this.leads = room.leads;
      this.ownChords = room.ownChords;
      this.both = room.both;
      void loadMusicians(this.taken, contextOf(this).audio);
      this.redraw();
    });
    this.onWindowKey((e) => {
      if (e.key !== ' ' || e.repeat || this.menuOpen || !this.ready || this.sys.isPaused()) return;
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
  get page(): { tune: string; seats: Seats; full: boolean; rests: Rests; leads: boolean; ownChords: boolean; both: boolean; playing: boolean; round: number | null } {
    return { tune: this.tune, seats: this.seats, both: this.playsBoth, full: this.full, rests: this.rests, leads: this.leads, ownChords: this.ownKeys !== undefined, playing: this.heard !== null, round: this.heard?.round ?? null };
  }

  private get job(): Job {
    return jobAt(this.seats, STUDENT) ?? 'tune';
  }

  /** Tune and chords are the student's, a hand for each. */
  private get playsBoth(): boolean {
    return this.both && this.job === 'tune';
  }

  /** The seats as they are played: with both hands the chords are the student's too. */
  private get played(): Seats {
    return playedSeats(this.seats, this.both);
  }

  /** The student's part as a piece. */
  private get ownPart(): string {
    const { job, full } = this;
    if (this.playsBoth) return partPieceId(this.tune, full ? 'both-full' : 'both');
    return partPieceId(this.tune, full ? `${job}-full` : job);
  }

  /** What the student plays: their part, with both hands over their own chords where the band goes by those. */
  private get ownChart(): Chart | undefined {
    const { ownKeys: keys } = this, chart = this.chartOf(this.ownPart);
    return chart && this.playsBoth && keys ? bothWithOwn(this, chart, this.tune, keys) : chart;
  }

  private get taken(): PartTaken[] {
    return partsTaken(this, this.tune, this.played, undefined, this.ownKeys);
  }

  /** The student's own chords the band goes by now. */
  private get ownKeys(): OwnKeys | undefined {
    return ownKeys(this.world, this.tune, this.seats, this.ownChords);
  }

  private chartOf(part: string): Chart | undefined {
    return contextOf(this).pieces.find(part)?.chart;
  }

  private learned(part: string): boolean {
    const { profiles } = contextOf(this), chart = this.chartOf(part);
    return chart !== undefined && pieceLearned(chart, profiles.learnProgressOf(part), profiles.learnSettings);
  }

  private titleOf(tune: string): string {
    return bandTitle(this.chartOf(partPieceId(tune, 'tune'))!);
  }

  /** The kind of a tune as its picture, for the list of tunes: what a host wishes for is found there. */
  private kindOf(tune: string): Pick<MenuItem, 'beside'> {
    const kind = kindOfTune(this, tune);
    return kind ? { beside: kindShape(kind) } : {};
  }

  private nameOf(who: Sitter | null): string {
    if (who === null) return t('band.nobody');
    if (who === STUDENT) return t('band.you');
    const def = CHARACTERS.get(who);
    if (!def || !this.world || !characterKnown(this.world.flags, who)) return t('character.unknown');
    return def.name.kind === 'generated' ? def.id : lineText(def.name.name);
  }

  /** Another tune, another arrangement or part: drawn, kept, and heard anew where it was sounding. */
  private change(next: { tune?: string; seats?: Seats; full?: boolean; rests?: Rests; ownChords?: boolean; both?: boolean }): void {
    const sounding = this.heard !== null;
    this.silence();
    this.tune = next.tune ?? this.tune;
    this.seats = next.seats ?? this.seats;
    this.full = next.full ?? this.full;
    this.rests = next.rests ?? this.rests;
    this.ownChords = next.ownChords ?? this.ownChords;
    this.both = next.both ?? this.both;
    this.keepPage();
    if (sounding) this.listen();
    this.redraw();
  }

  /** Who gives the beat; what sounds here goes on, for it is heard without the student. */
  private lead(on: boolean): void {
    this.leads = on;
    this.keepPage();
    this.redraw();
  }

  private keepPage(): void {
    if (this.world) {
      const { profiles } = contextOf(this), { id } = profiles.profile;
      this.world = keepRoom(this.world, { tune: this.tune, seats: this.seats, ...(this.full ? { full: true } : {}), ...(Object.keys(this.rests).length > 0 ? { rests: this.rests } : {}), ...(this.leads ? { leads: true } : {}), ...(this.ownChords ? { ownChords: true } : {}), ...(this.both ? { both: true } : {}) });
      void this.watchSave(`world:${id}`, profiles.saveWorld(id, this.world));
    }
  }

  private toggle(): void {
    if (this.heard) this.silence();
    else this.listen();
    this.redraw();
  }

  /** The whole band plays the tune in its rounds, the student's part on the piano: how the arrangement sounds, before it is played. */
  private listen(): void {
    const chart = this.ownChart, { audio } = contextOf(this);
    if (!chart) return;
    const rounds = Array.from({ length: roundsOf(this.played, this.rests) }, (_, round) => partsTaken(this, this.tune, seatsInRound(this.played, this.rests, round), undefined, this.ownKeys));
    const heard = this.heard = new RoundsHeard({ own: chart, percent: this.pace, rounds }, audio);
    void loadMusicians(this.taken, audio).then(() => {
      if (this.heard === heard) heard.begin(audio.clock.nowMs() + LEAD_IN_MS);
    });
  }

  private silence(): void {
    this.heard?.stop();
    this.heard = null;
  }

  private get pace(): number {
    return bandPace(this, this.ownPart);
  }

  /** Back from the settings the page is on the tune it was left on. */
  protected override settingsReturnData(): BandData {
    return { ...this.opened, tune: this.tune };
  }

  protected override back(): void {
    startScene(this, 'profile');
  }

  protected override clear(): void {
    this.now = this.notes = null;
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (!this.ready || this.tunes.length === 0) return [];
    const own = this.ownPart, { host } = this.opened, { ownKeys: chords } = this, fromSong = { bandTune: this.tune, seats: this.played, rests: this.rests, ...(this.leads ? { leads: true as const } : {}), ...(chords ? { chords } : {}), ...(host === undefined ? {} : { host }) };
    const tunes = (): MenuItem[] => this.tunes.map((tune) => ({ label: this.titleOf(tune), ...this.kindOf(tune), keepCase: true, active: tune === this.tune, onPick: () => this.change({ tune }) }));
    return [
      { label: t('band.tunes'), icon: TOOL_ICONS.songs, iconOnly: true, tooltip: t('band.tunes'), menu: { cell: TUNE_CELL, columns: TUNE_COLUMNS, items: tunes }, onClick: () => undefined },
      { label: t(this.heard ? 'band.stop' : 'band.hear'), icon: this.heard ? TOOL_ICONS.stop : TOOL_ICONS.sound, iconOnly: true, active: this.heard !== null, onClick: () => this.toggle() },
      // with nobody on the other parts there is nobody to follow
      ...(this.taken.length > 0 ? [{ label: t('band.leads'), icon: TOOL_ICONS.bandFollows, iconOnly: true, tooltip: t('band.leads'), active: this.leads, onClick: () => this.lead(!this.leads) }] : []),
      // the student has the chords and somebody the tune: they may be chords of their own (rule 7, step 4)
      ...(this.job === 'chords' && this.taken.some((part) => jobOf(part.part) === 'tune') ? [{ label: t('ownChords.open'), icon: TOOL_ICONS.chordLine, iconOnly: true, tooltip: t('ownChords.open'), offered: this.world?.band?.chords === undefined, onClick: () => startScene(this, 'ownChords', { tune: this.tune, seats: this.seats, ...(host === undefined ? {} : { host }) }) }] : []),
      // the student has the tune, and gave it chords before: the others play those, or the written ones
      ...(this.job === 'tune' && (this.taken.length > 0 || this.playsBoth) && hasOwnChords(this.world, this.tune) ? [{ label: t('band.ownChords'), icon: TOOL_ICONS.bandChords, iconOnly: true, tooltip: t('band.ownChords'), active: this.ownChords, onClick: () => this.change({ ownChords: !this.ownChords }) }] : []),
      ...(contextOf(this).flags.learn ? [{ label: t('band.learn'), icon: TOOL_ICONS.learn, iconOnly: true, offered: !this.learned(own), onClick: () => startScene(this, 'practice', { chartId: own, learn: true, oneOff: true, fromSong }) }] : []),
      { label: t('band.play'), icon: TOOL_ICONS.play, main: true, onClick: () => startScene(this, 'practice', { chartId: own, percent: this.pace, fromSong }) },
    ];
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    return { ...super.helpAreas(), part: this.othersParts.map((b) => b.screenRect()) };
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    if (!this.ready || this.tunes.length === 0) return;
    const { played } = this, resting = this.members.filter((m) => jobAt(played, m.character) === null);
    const layout = bandPageLayout({ width, rows: this.mainRows, top: this.cornerStrip.rows + 1 }, resting.length, this.taken.length > 0 ? ROUNDS : 0);
    this.parchmentCard(layout.card);
    this.inkWriting = true;
    const { left, right } = this.cornerStrip;
    const today = dayString(new Date(contextOf(this).flags.sky.now ?? Date.now())), ahead = this.world && eveningAhead(this, this.world, today, this.opened.host), plate = ahead ? this.drawAhead(ahead, right) : 0;
    this.topBarTitle(this.titleOf(this.tune), right - left - 4 - plate).x = left + 2;
    this.lines = layout.lines;
    this.othersParts = [];
    const ink = this.add.graphics();
    this.root.add(ink);
    for (const { job, who, roll, rounds } of layout.lines) {
      const sitter = played[job] ?? null, own = sitter === STUDENT, leads = own && job === this.job, switches = !leads ? 0 : FULL.w + FULL.gap + (job === 'tune' ? BOTH_W + FULL.gap : 0);
      const button = this.button({
        ...rectCentre({ ...who, w: who.w - switches }), look: 'ink', inkBox: true, inkFilled: true, keepCase: true, icon: TOOL_ICONS.unfolded,
        // a job nobody has is only itself, for no name stands on it
        ...(sitter === null ? { label: t(`band.job.${job}`) } : { label: `${this.nameOf(sitter)}${own && this.learned(this.ownPart) ? ` ${MARK.right}` : ''}`, sublabel: t(`band.job.${job}`) }),
        tooltip: t('band.who'), onClick: () => this.openSitters(button, job),
      });
      button.setActive(own);
      if (!own) this.othersParts.push(button);
      if (ahead && sitter !== null && !own) this.drawChair(who, sitter, ahead.come.includes(sitter));
      if (leads) {
        // from the line's end inward: the fuller part, and beside the tune the chords for the other hand
        const add = (x: number, w: number, label: string, icon: Bitmap, on: boolean, onClick: () => void) => this.button({
          ...rectCentre({ ...who, x: who.x + who.w - x, w }), look: 'ink', inkBox: true, inkFilled: true, label, icon, iconOnly: true, tooltip: label, onClick,
        }).setActive(on);
        add(FULL.w, FULL.w, t('band.full'), TOOL_ICONS.triad, this.full, () => this.change({ full: !this.full }));
        if (job === 'tune') add(FULL.w + FULL.gap + BOTH_W, BOTH_W, t('band.both'), TOOL_ICONS.handsPair, this.playsBoth, () => this.change({ both: !this.both }));
      }
      if (sitter !== null) this.drawRounds(job, rounds, own, ink);
      ink.lineStyle(0.75, PALETTE[C.ink]!, 0.5).strokeRect(roll.x, roll.y, roll.w, roll.h);
    }
    this.notes = this.add.graphics();
    this.root.add(this.notes);
    this.paintNotes(this.notes);
    this.now = this.add.graphics();
    this.root.add(this.now);
    resting.forEach((member, i) => {
      const jobs = member.jobs.filter((job) => sittersFor(this.seats, job, this.members).includes(member.character));
      const button = this.button({
        ...rectCentre(layout.resting[i]!), label: this.nameOf(member.character), keepCase: true, look: 'ink', inkBox: true, tooltip: t('band.resting'),
        // the one job it can do is the student's, and no other is free for them
        disabled: jobs.length === 0, onClick: () => this.openJobs(button, member.character, jobs),
      });
    });
  }

  /** The evening a host waits for, left of the gear: what it wishes for and which of it this band brings; gives the width it takes. */
  private drawAhead(ahead: EveningAhead, right: number): number {
    const plate = eveningPlate(ahead);
    this.root.add(new SharpImage(this, right - plate.width, (this.cornerStrip.rows - plate.height) / 2, plate, new Map(), this.root.scaleX).setName('eveningAhead'));
    this.takeTop(right - plate.width, plate.width);
    return plate.width + AHEAD_GAP;
  }

  /** On the line of a musician, whether it comes to the evening ahead: its chair, or one crossed out where the seats are taken. */
  private drawChair(who: BandLine['who'], character: string, comes: boolean): void {
    const chair = chairShape(talkColour('character', character), !comes);
    this.root.add(new SharpImage(this, who.x + who.w - chair.width - CHAIR_PAD, who.y + (who.h - chair.height) / 2, chair, new Map(), this.root.scaleX).setName(`${comes ? 'comes' : 'stays'}:${character}`));
  }

  /** The notes of each line, in the color of whoever has it: faint where nobody does, and while its musician rests in the round heard. */
  private paintNotes(ink: Phaser.GameObjects.Graphics): void {
    const parts = new Map(this.taken.map(({ part, chart }) => [jobOf(part), chart])), { ownChart, played, playsBoth } = this;
    ink.clear();
    for (const { job, roll } of this.lines) {
      const sitter = played[job] ?? null, own = sitter === STUDENT, chart = own ? (ownChart && playsBoth ? { ...ownChart, notes: handOf(ownChart, JOB_PLACE[job].hand) } : ownChart) : (parts.get(job) ?? this.chartOf(partPieceId(this.tune, job)));
      if (!chart) continue;
      const silent = sitter === null || (!own && this.heard !== null && restsIn(this.rests, job, this.heard.round)), light = !own && !silent;
      ink.fillStyle(PALETTE[light ? talkColour('character', sitter) : C.ink]!, silent ? NOBODY_ALPHA : 1).lineStyle(0.6, PALETTE[C.ink]!, 1);
      for (const dash of rollDashes(chart, roll)) {
        ink.fillRect(dash.x, dash.y, dash.w, dash.h);
        // a musician's color is light, made for the night of a talk: an ink rim holds it on the parchment
        if (light) ink.strokeRect(dash.x, dash.y, dash.w, dash.h);
      }
    }
  }

  /** The rounds of a line (rule 7, step 2): filled where the musician plays, pressed to send it to rest or call it in. The student plays in all, so theirs are only shown. */
  private drawRounds(job: Job, cells: BandLine['rounds'], own: boolean, ink: Phaser.GameObjects.Graphics): void {
    cells.forEach((cell, round) => {
      if (own) {
        ink.fillStyle(PALETTE[C.ink]!, OWN_ROUND.fill).fillRect(cell.x, cell.y, cell.w, cell.h);
        const mark = lapMark(round + 1), text = this.sceneText(cell.x + (cell.w - this.textWidth(mark)) / 2, cell.y + cell.h / 2, mark, { color: C.ink }), [line] = text.lineBoxes();
        this.root.add(text.setAlpha(OWN_ROUND.text).setY(cell.y + (cell.h - (line?.height ?? 0)) / 2));
        return;
      }
      const plays = !restsIn(this.rests, job, round), n = String(round + 1);
      const button = this.button({
        ...rectCentre(cell), label: lapMark(round + 1), look: 'ink', inkBox: true, inkFilled: true, tooltip: t(plays ? 'band.roundPlays' : 'band.roundRests', { n }),
        onClick: () => this.change({ rests: flipRound(this.rests, job, round) }),
      });
      button.setActive(plays);
      if (!plays) button.setAlpha(RESTS_ALPHA);
    });
  }

  /** The jobs of a musician who rests: picked, it takes one. */
  private openJobs(anchor: { rect: { x: number; y: number; width: number; height: number } }, character: string, jobs: readonly Job[]): void {
    this.openMenu(anchor, jobs.map((job) => ({
      label: t(`band.job.${job}`), keepCase: true, onPick: () => this.change({ seats: seat(this.seats, job, character, this.members), ...(job === 'chords' ? { both: false } : {}) }),
    })), { cell: SITTER_CELL, columns: 1 });
  }

  private openSitters(anchor: { rect: { x: number; y: number; width: number; height: number } }, job: Job): void {
    const now = this.played[job] ?? null;
    this.openMenu(anchor, sittersFor(this.seats, job, this.members).map((who) => ({
      label: this.nameOf(who), keepCase: true, active: who === now,
      // somebody else on the chords leaves the student the tune alone
      onPick: () => { if (who !== now) this.change({ seats: seat(this.seats, job, who, this.members), ...(job === 'chords' ? { both: false } : {}) }); },
    })), { cell: SITTER_CELL, columns: 1 });
  }

  override update(time: number): void {
    super.update(time);
    const { heard, now } = this, chart = heard ? this.chartOf(this.ownPart) : undefined;
    now?.clear();
    if (!heard || !chart) return;
    const at = contextOf(this).audio.clock.nowMs(), step = heard.step(at);
    if (step === 'over') {
      // the page is drawn anew without the band, once no menu is open over it
      if (this.menuOpen) return;
      this.heard = null;
      this.redraw();
      return;
    }
    if (step === 'next' && this.notes) this.paintNotes(this.notes);
    const tick = heard.transport.tickAt(at);
    if (tick === null || tick < 0) return;
    now?.lineStyle(1, PALETTE[C.red]!, 1);
    const { played } = this, sounding = seatsInRound(played, this.rests, heard.round);
    for (const { job, roll, rounds } of this.lines) {
      const x = rollX(chart, tick, roll), cell = rounds[heard.round];
      if (sounding[job] !== undefined) now?.lineBetween(x, roll.y, x, roll.y + roll.h);
      if (cell && played[job] !== undefined && roundsOf(played, this.rests) > 1) now?.strokeRect(cell.x - 0.5, cell.y - 0.5, cell.w + 1, cell.h + 1);
    }
  }
}
