import { midiToSpelling } from '../core/chart/pitch';
import { noteLabel } from '../core/text/noteName';
import { MARK } from '../core/text/marks';
import { t } from '../core/text/strings';
import { SESSION_MAX_INTERVAL, newEarSession, type EarSession } from '../core/trainer/earSession';
import { intervalLabel } from '../core/trainer/trainerItems';
import { contextOf } from './context';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { PixelScene } from './ui/pixel/PixelScene';
import { CANCELLED, closeOverlay, settleOverlay, type OverlayOutcome } from './scenes';

/** The ear trainer's custom session box (ft_1_10.AC15): the keys to train, the intervals of one, growth and the quiz. */
export interface EarSessionData {
  /** What the box starts from: the saved session, or null for a fresh one. */
  session: EarSession | null;
}

const DIM_ALPHA = 0.8;
/** The picker's keys: C3 to C6, the range the ear levels use (ft_1_10 table). */
export const PICK_LOW = 48;
export const PICK_HIGH = 84;
const WHITE = new Set([0, 2, 4, 5, 7, 9, 11]);
const WHITE_W = 12;
const WHITE_H = 14;
const BLACK_W = 8;
const BLACK_H = 12;
const PAD = 6;
const ROW_GAP = 3;
const CELL_H = 12;
const CELL_W = 23;

/**
 * The box over the ear trainer where the student builds a session (ft_1_10.AC15): a small keyboard to tick the notes (the
 * piano's own keys tick them too), under it the intervals of the note last touched, then growth (after N), the quiz and the
 * shown interval. Start keeps the session and starts it; Steps goes back to the trainer's steps. The box only edits the
 * session: it saves it to the profile and returns, the trainer acts on it.
 */
export class EarSessionScene extends PixelScene {
  protected override framed = false;
  protected override keyboardNavigation = true;
  /** The notes are ticked by their own keys, so only the other things stand on notes (ft_1_90 rule 12). */
  protected override pianoTargets(): PianoTarget[] {
    const all = super.pianoTargets(), cells = all.slice(this.keyCells, this.intervalsEnd), others = all.slice(this.intervalsEnd);
    // Start and Steps, made last, come first; what is set may be set one after another
    return [...others.slice(-2), ...[...others.slice(0, -2), ...cells].map((target) => ({ ...target, stays: true }))];
  }
  /** How many buttons are the keys of the box's keyboard: the first ones made. */
  private keyCells = 0;
  private intervalsEnd = 0;
  protected override sharpText = true;
  private session!: EarSession;
  /** The note whose intervals show, the last one touched. */
  private focus: number | null = null;
  private unsubscribe: (() => void) | null = null;

  constructor() {
    super('earSession');
  }

  init(data: { session: EarSession | null }): void {
    this.session = data.session ?? newEarSession([60, 64, 67]);
    this.focus = this.session.notes[0]?.midi ?? null;
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => {
      this.unsubscribe?.();
      settleOverlay('earSession', CANCELLED, this);
    });
    // the piano's keys tick notes here
    this.unsubscribe = contextOf(this).keyboard.onNote((e) => {
      if (e.kind === 'on' && e.velocity > 0 && this.scene.isActive() && e.midi >= PICK_LOW && e.midi <= PICK_HIGH) this.toggle(e.midi);
    });
    this.playsPiano({});
    super.create();
  }

  protected override back(): void {
    closeOverlay(this, 'earSession', 'cancel');
  }

  private finish(result: OverlayOutcome<'earSession'>): void {
    closeOverlay(this, 'earSession', result);
  }

  private has(midi: number): boolean {
    return this.session.notes.some((n) => n.midi === midi);
  }

  /** Tick or untick a note; the last one cannot be unticked. A ticked note joins the pool at its end (growth takes the pool in the order ticked). */
  private toggle(midi: number): void {
    if (this.has(midi)) {
      if (this.session.notes.length === 1) return;
      this.session = { ...this.session, notes: this.session.notes.filter((n) => n.midi !== midi) };
      if (this.focus === midi) this.focus = this.session.notes[this.session.notes.length - 1]?.midi ?? null;
    } else {
      this.session = { ...this.session, notes: [...this.session.notes, { midi, intervals: [] }] };
      this.focus = midi;
    }
    this.redraw();
  }

  private toggleInterval(semitones: number): void {
    if (this.focus === null) return;
    this.session = {
      ...this.session,
      notes: this.session.notes.map((n) => {
        if (n.midi !== this.focus) return n;
        const intervals = n.intervals.includes(semitones) ? n.intervals.filter((i) => i !== semitones) : [...n.intervals, semitones];
        return { ...n, intervals };
      }),
    };
    this.redraw();
  }

  private set(change: Partial<EarSession>): void {
    this.session = { ...this.session, ...change };
    this.redraw();
  }

  private async start(): Promise<void> {
    const { profiles } = contextOf(this);
    await this.watchSave(`profile:${profiles.profile.id}`, profiles.updateEarSession(this.session));
    this.finish('start');
  }

  private name(midi: number): string {
    const spelling = midiToSpelling(midi);
    return `${noteLabel(spelling, contextOf(this).profiles.noteNaming)}${spelling.octave}`;
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0, 0));
    const whites = Array.from({ length: PICK_HIGH - PICK_LOW + 1 }, (_, i) => PICK_LOW + i).filter((m) => WHITE.has(m % 12));
    const keysWidth = whites.length * WHITE_W;
    const panelWidth = Math.min(width - 8, Math.max(keysWidth, 13 * CELL_W) + 2 * PAD);
    const left = Math.floor((width - panelWidth) / 2);
    const top = 4;
    const panelHeight = height - 8;
    const panel = new PixelImage(this, left, top, panelBitmap(panelWidth, panelHeight, 'panel'));
    this.root.add(panel);
    const x0 = left + Math.floor((panelWidth - keysWidth) / 2);
    let y = top + PAD;

    // the keys: black keys above, white keys below, as on a piano; ticked ones lit
    const keyY = y + BLACK_H + 1;
    whites.forEach((midi, i) => {
      this.cell(x0 + i * WHITE_W + WHITE_W / 2, keyY + WHITE_H / 2, WHITE_W - 1, WHITE_H, midi % 12 === 0 ? `${this.name(midi)}` : noteLabel(midiToSpelling(midi), contextOf(this).profiles.noteNaming), this.has(midi), () => this.toggle(midi));
    });
    for (let midi = PICK_LOW; midi <= PICK_HIGH; midi += 1) {
      if (WHITE.has(midi % 12)) continue;
      const before = whites.indexOf(midi - 1);
      this.cell(x0 + (before + 1) * WHITE_W, y + BLACK_H / 2, BLACK_W, BLACK_H, '', this.has(midi), () => this.toggle(midi), true);
    }
    this.keyCells = this.buttons.length;
    y = keyY + WHITE_H + ROW_GAP + 2;

    // the intervals of the focused note: 0 is the note alone, down on the first row, up on the second
    if (this.focus !== null) {
      const note = this.session.notes.find((n) => n.midi === this.focus);
      this.label(left + PAD, y, this.name(this.focus), C.gold);
      y += 10;
      const down = Array.from({ length: SESSION_MAX_INTERVAL }, (_, i) => -(SESSION_MAX_INTERVAL - i));
      const up = Array.from({ length: SESSION_MAX_INTERVAL + 1 }, (_, i) => i);
      const rowX = (n: number) => left + Math.floor((panelWidth - n * CELL_W) / 2);
      [down, up].forEach((row) => {
        row.forEach((semitones, i) => {
          const label = semitones === 0 ? '1' : intervalLabel(semitones);
          this.cell(rowX(row.length) + i * CELL_W + CELL_W / 2, y + CELL_H / 2, CELL_W - 1, CELL_H, label, note?.intervals.includes(semitones) ?? false, () => this.toggleInterval(semitones));
        });
        y += CELL_H + 1;
      });
    }
    y += ROW_GAP;
    this.intervalsEnd = this.buttons.length;

    // growth (after N), then the quiz, the shown interval and the given first note
    const g = this.session.grow;
    const toggle = (x: number, w: number, label: string, on: boolean, change: () => void) => {
      // the tick says it is on, not the colour alone
      this.button({ x, y: y + 7, width: w, height: 14, label: on ? `${MARK.right} ${label}` : label, look: 'tab', labelWidth: w - 4, onClick: change }).setActive(on);
    };
    toggle(left + PAD + 62, 124, t('ear.session.grow'), g.on, () => this.set({ grow: { ...g, on: !g.on } }));
    this.button({ x: left + PAD + 140, y: y + 7, width: 14, height: 14, label: '-', onClick: () => this.set({ grow: { ...g, after: Math.max(1, g.after - 1) } }) });
    this.label(left + PAD + 150, y + 3, String(g.after), g.on ? C.white : C.gold, { sharp: true });
    this.button({ x: left + PAD + 172, y: y + 7, width: 14, height: 14, label: '+', onClick: () => this.set({ grow: { ...g, after: Math.min(50, g.after + 1) } }) });
    y += 17;
    const w3 = Math.floor((panelWidth - 2 * PAD - 4) / 3);
    toggle(left + PAD + w3 / 2, w3, t('ear.session.root'), this.session.rootGiven, () => this.set({ rootGiven: !this.session.rootGiven }));
    toggle(left + PAD + w3 * 1.5 + 2, w3, t('ear.session.quiz'), this.session.quiz, () => this.set({ quiz: !this.session.quiz }));
    toggle(left + PAD + w3 * 2.5 + 4, w3, t('ear.session.show'), this.session.showInterval, () => this.set({ showInterval: !this.session.showInterval }));
    y += 17;

    const bottom = top + panelHeight - PAD - 14;
    this.button({ x: left + panelWidth - PAD - 50, y: bottom + 7, width: 100, height: 14, label: t('ear.session.start'), main: true, onClick: () => void this.start() });
    this.button({ x: left + PAD + 50, y: bottom + 7, width: 100, height: 14, label: t('ear.session.steps'), onClick: () => this.finish('steps') });
  }

  /** A key or a cell of the box: a button with its lit state. */
  private cell(x: number, y: number, width: number, height: number, label: string, lit: boolean, onClick: () => void, black = false): void {
    const b = this.button({ x, y, width, height, label, look: black ? 'button' : 'tab', keepCase: true, sharp: true, labelWidth: width, onClick });
    b.setActive(lit);
  }
}
