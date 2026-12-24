import { CIRCLE_SCALE_BARS, chooseKey, circleHit, onHub, circleLayout, circlePanelLayout, keyAt, moveStep, otherSpelling, stepOfKey, tickKeys, tonicStep, withFlat, type CircleKey, type CircleLayout, type CircleRing, type CircleStep, type CircleTarget } from '../core/layout/circleOfFifths';
import { frameCorners } from '../core/layout/frame';
import { pitchClass } from '../core/chart/pitch';
import { rectCentre } from '../core/layout/rect';
import { keyName, keyTonic } from '../core/editor/key';
import { language } from '../core/text/language';
import { circleChordLayout, circleScaleLayout } from '../core/trainer/staffFrame';
import { chordCellName, chordOnWheel, chordWheelHit, chordWheelLayout, onSeventh, type ChordWheelCell, type ChordWheelLayout } from '../core/layout/chordWheel';
import { keyChordChart } from '../core/trainer/keyChords';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { scaleChart } from '../core/trainer/scaleChart';
import { t } from '../core/text/strings';
import type { NoteNaming } from '../core/text/noteName';
import { contextOf } from './context';
import { CANCELLED, closeOverlay, settleOverlay } from './scenes';
import { recolor } from './ui/pixel/bitmap';
import { paintWheel, WHEEL_MARGIN } from './ui/pixel/circleArt';
import { paintChordWheel } from './ui/pixel/chordWheelArt';
import { STAFF_FONT } from './ui/staff/staffFont';
import { ICONS } from './ui/pixel/iconArt';
import { ACCIDENTAL_ICONS, signatureIcon } from './ui/pixel/lengthArt';
import { C, css, PALETTE } from './ui/pixel/palette';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { BAR_BUTTON_HEIGHT } from './ui/pixel/playBars';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';

/** What the circle is opened with: the key of the piece on screen (rule 3), or none (the note-name trainer). */
export interface CircleData {
  key?: CircleKey | null;
  /** Opened to choose the piece's key (the piece maker): a tick per spelling hands the key back. */
  choose?: boolean;
}

/** How dark the paused screen under the overlay gets, in the room's dusk (as Kiur's door, art-direction rule 26). */
const DIM_ALPHA = 0.7;
/** One note of the scale as the game plays it: about 100 beats a minute (AX-3 provisional). */
const NOTE_MS = 600;
/** One chord of the chord wheel's row as the game plays it: a little longer than a scale's note, so each is heard (AX-3 provisional). */
const CHORD_MS = 900;
const VELOCITY = 80;

/**
 * The circle of fifths (ft_1_28): an overlay (d070) over the paused practice screen, note-name trainer or piece maker. Twelve
 * keys round a wheel, majors outside, their relative minors inside, the count of sharps or flats beyond. It is interactive:
 * a click on a key, or the arrows, chooses it; its name, its key signature and its scale stand on a
 * staff beside the wheel, and the game plays the scale with the cursor on each note. A key played on the piano chooses the
 * key with that tonic on the ring that is chosen. The piece's key is marked. Opened to choose (the piece maker, rule 8), a tick
 * for each spelling of the chosen step hands that key back; otherwise the overlay only shows, and it saves nothing.
 */
export class CircleOfFifthsScene extends PixelScene {
  protected override framed = false;
  /** The application layer (d338): the key's name, the helm's names and counts and the buttons' words in the sharp text. */
  protected override sharpText = true;
  private pieceKey: CircleKey | null = null;
  private choosing = false;
  private selected: { step: number; ring: CircleRing } = { step: 0, ring: 'major' };
  private layout: CircleLayout | null = null;
  private staff: StaffView | null = null;
  private timers: Phaser.Time.TimerEvent[] = [];
  private sounding: number[] = [];
  /** The keys held on the piano now, for the chord wheel to name the chord they make. */
  private held = new Set<number>();
  /** The key chosen now and whether its scale is playing (read by the end-to-end test). */
  selectedKey: CircleKey = { fifths: 0, mode: 'major' };
  playing = false;
  /** The chord wheel (ft_1_48): on after a press on the hub, the chosen key's chords framed on the wheel; and its chord lit. */
  chordView = false;
  litChord: ChordWheelCell | null = null;
  /** Whether the chord lit sounds as its seventh (its label pressed, or played on the piano). */
  litSeventh = false;
  /** The chord wheel as drawn now, for a press to find its cell. */
  private wheel: ChordWheelLayout | null = null;
  /** The chord wheel's words, in the shipped clear font over the picture (d288), destroyed with each redraw. */
  private wheelTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('circle');
  }

  init(data: CircleData): void {
    this.pieceKey = data.key ?? null;
    this.choosing = data.choose ?? false;
    this.selected = this.pieceKey ? { step: stepOfKey(this.pieceKey), ring: this.pieceKey.mode } : { step: 0, ring: 'major' };
    this.selectedKey = this.pieceKey ?? { fifths: 0, mode: 'major' };
    this.playing = false;
    // AX-3 provisional: the circle opens on the scale every time; the hub turns the chords on
    this.chordView = false;
    this.litChord = null;
    this.litSeventh = false;
    this.held = new Set();
  }

  /** The chord wheel's cells for the chosen key (where they stand does not matter here: their chords do). */
  private get chords(): readonly ChordWheelCell[] {
    return chordWheelLayout({ cx: 0, cy: 0, radius: 1 }, this.selectedKey).cells;
  }

  /** The cell of the key's chord on scale step `degree` (1 the tonic). */
  private cellOf(degree: number): ChordWheelCell {
    return this.chords.find((c) => c.role === 'window' && c.chord!.degree === degree)!;
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => {
      this.stopScale();
      settleOverlay('circle', CANCELLED, this);
    });
    // the keys are this overlay's own while it is open: the arrows, Enter and Esc stop here, ahead of the computer keyboard's piano
    this.onWindowKey((e) => this.onKey(e));
    this.events.once('shutdown', contextOf(this).keyboard.onNote((event) => {
      // the keys held are kept whatever the view, so a key pressed before the hub and let go after never stays held
      const down = event.kind === 'on' && event.velocity > 0;
      if (down) this.held.add(event.midi);
      else this.held.delete(event.midi);
      if (this.chordView) {
        if (down) this.onChordKey();
        return;
      }
      // a played tonic takes the spelling with fewer signs, or the piece's, and never switches the spelling (only a click or an arrow does)
      if (event.kind === 'on' && event.velocity > 0) this.choose(keyAt(tonicStep(pitchClass(event.midi), this.selected.ring), this.selected.ring, this.piecePrefer), false);
    }));
    // a played key chooses a key of the circle, so the notes are called and shown as on a screen that plays (ft_1_90)
    this.playsPiano({ held: () => this.stopScale() });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length > 0) return;
      const x = (pointer.x - this.root.x) / this.px.scale;
      const y = (pointer.y - this.root.y) / this.px.scale;
      if (this.chordView && this.wheel) {
        // on the chord wheel a framed or marked cell plays its chord (its seventh from the seventh's label); a cell outside
        // the frame turns the wheel to its key; the hub turns the chords off
        const hit = chordWheelHit(this.wheel, x, y);
        if (hit === 'hub') this.toggleChords();
        else if (hit?.chord) this.playChord(hit, onSeventh(hit, x, y));
        else if (hit?.key) this.choose(hit.key, true);
        return;
      }
      if (!this.layout) return;
      if (onHub(this.layout, x, y)) {
        this.toggleChords();
        return;
      }
      const hit = circleHit(this.layout, x, y);
      if (hit) this.go(hit);
    });
    super.create();
  }

  /** The buttons, the hub and the other ring; the keys of the circle themselves are played. The door does what Close does. */
  protected override pianoTargets(): PianoTarget[] {
    const all = super.pianoTargets().filter(({ name }) => name !== t('ui.back'));
    const wheel = this.wheel ?? this.layout;
    if (!wheel) return all;
    const { cx, cy } = wheel, side = 16, box = (x: number, y: number) => ({ x: x - side / 2, y: y - side / 2, width: side, height: side });
    const spot = (name: string, rect: PianoTarget['rect'], press: () => void): PianoTarget => ({ name, rect, smallTagAt: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, press, point: () => undefined });
    const hub = spot(t('ui.hint.chords'), box(cx, cy), () => this.toggleChords());
    if (this.chordView || !this.layout) return [...all, hub];
    const { radii } = this.layout, { step, ring } = this.selected, other = ring === 'major' ? 'minor' : 'major';
    const r = other === 'major' ? (radii.minor + radii.major) / 2 : (radii.hub + radii.minor) / 2, angle = (step / 12) * 2 * Math.PI;
    const key = keyAt(step, other, this.piecePrefer);
    return [...all, hub, spot(keyName(key.fifths, key.mode, contextOf(this).profiles.noteNaming), box(cx + r * Math.sin(angle), cy - r * Math.cos(angle)), () => this.go({ step, ring: other }))];
  }

  protected override back(): void {
    this.close();
  }

  private close(): void {
    this.stopScale();
    closeOverlay(this, 'circle', 'closed');
  }

  /** Sets the piece's key to this one (opened to choose): the piece maker takes it as an edit. */
  private take(key: CircleKey): void {
    this.stopScale();
    closeOverlay(this, 'circle', key);
  }

  private onKey(e: KeyboardEvent): void {
    const { step, ring } = this.selected;
    const act: Record<string, () => void> = {
      Escape: () => this.close(),
      ArrowLeft: () => this.go({ step: moveStep(step, -1), ring }),
      ArrowRight: () => this.go({ step: moveStep(step, 1), ring }),
      // up on the major ring (or down on the minor) again switches a two-spelling step's spelling, as a second click does
      ArrowUp: () => this.go({ step, ring: 'major' }),
      ArrowDown: () => this.go({ step, ring: 'minor' }),
      Enter: () => this.playScale(),
      ' ': () => this.playScale(),
      // the hub's press from the keyboard (ft_1_48 rule 1): the circle and the chord wheel turn like two pages
      PageDown: () => this.toggleChords(),
      PageUp: () => this.toggleChords(),
    };
    const action = act[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) action();
  }

  /** The fifths counts whose spelling the wheel shows where a step has two: the key chosen, then the piece's key. */
  private get prefer(): number[] {
    return [this.selectedKey.fifths, ...this.piecePrefer];
  }

  /** The piece's key, whose spelling a newly chosen step takes where it has two (rule 3). */
  private get piecePrefer(): number[] {
    return this.pieceKey ? [this.pieceKey.fifths] : [];
  }

  /** A click or an arrow: chooses the key it lands on (`chooseKey`, the spelling switching on a second press) and plays its scale. */
  private go(target: CircleTarget): void {
    this.choose(chooseKey(this.selectedKey, target, this.piecePrefer), true);
  }

  /** Switches the chosen key to its other spelling (the button by its name, "also G♭") and plays its scale. */
  private swap(): void {
    const other = otherSpelling(this.selectedKey);
    if (other) this.choose(other, true);
  }

  /** The hub pressed: the chord wheel on (the key's chords framed and played) or off (the scale again, in silence). */
  private toggleChords(): void {
    this.stopScale();
    this.chordView = !this.chordView;
    this.litChord = this.chordView ? this.cellOf(1) : null;
    this.litSeventh = false;
    this.redraw();
    if (this.chordView) this.playScale();
  }

  /**
   * A framed or marked cell pressed: its chord sounds (its seventh, from the seventh's label) and its cell lights; a chord of
   * the key's own has the cursor on it on the staff.
   */
  private playChord(cell: ChordWheelCell, seventh: boolean): void {
    this.stopScale();
    this.litChord = cell;
    this.litSeventh = seventh;
    this.redraw();
    this.soundChord(seventh ? cell.chord!.seventh.midi : cell.chord!.midi, 0, CHORD_MS);
    this.playing = true;
    this.staff?.setCursor(cell.role === 'window' ? chordNotes(cell.chord!.degree - 1) : null);
    this.timers.push(this.time.delayedCall(CHORD_MS, () => this.endPlay()));
  }

  /**
   * A key played on the chord wheel: when the keys held make one of the framed or marked chords or its seventh, in any
   * inversion, its cell lights (and the cursor, for the key's own). Nothing sounds from the game and nothing is judged; a
   * single key does not choose a key while the chord wheel is on.
   */
  private onChordKey(): void {
    const found = chordOnWheel(this.chords, [...this.held]);
    if (!found) return;
    this.stopScale();
    this.litChord = found.cell;
    this.litSeventh = found.seventh;
    this.redraw();
    this.staff?.setCursor(found.cell.role === 'window' ? chordNotes(found.cell.chord!.degree - 1) : null);
  }

  /** Choose a key: its name, signature and scale are drawn; `play` plays the scale (a click or an arrow, not a key the student played). */
  private choose(key: CircleKey, play: boolean): void {
    this.stopScale();
    this.selected = { step: stepOfKey(key), ring: key.mode };
    this.selectedKey = key;
    if (this.chordView) {
      this.litChord = this.cellOf(1);
      this.litSeventh = false;
    }
    this.redraw();
    if (play) this.playScale();
  }

  /** Sound `midi` together from `at` for `length` ms on the game's piano. */
  private soundChord(midi: readonly number[], at: number, length: number): void {
    const piano = contextOf(this).audio.piano;
    this.timers.push(this.time.delayedCall(at, () => midi.forEach((m) => { piano.noteOn(m, VELOCITY); this.sounding.push(m); })));
    this.timers.push(this.time.delayedCall(at + length - 40, () => midi.forEach((m) => piano.noteOff(m))));
  }

  /** The wheel drawn again with the chord now lit (the scene's whole picture: the staff keeps its place and size). */
  private repaintWheel(): void {
    this.redraw();
  }

  private endPlay(): void {
    this.playing = false;
    this.sounding = [];
    this.staff?.setCursor(null);
  }

  /** The chord wheel's row: the key's chords one after another, I to vii° and I again, each lit on the wheel as it sounds. */
  private playChords(): void {
    this.stopScale();
    const chart = keyChordChart(this.selectedKey.fifths, this.selectedKey.mode);
    this.playing = true;
    for (let k = 0; k * 3 < chart.notes.length; k++) {
      this.soundChord(chart.notes.slice(k * 3, k * 3 + 3).map((n) => n.midi), k * CHORD_MS, CHORD_MS);
      this.timers.push(this.time.delayedCall(k * CHORD_MS, () => {
        this.litChord = this.cellOf((k % 7) + 1);
        this.litSeventh = false;
        this.repaintWheel();
        this.staff?.setCursor(chordNotes(k));
      }));
    }
    this.timers.push(this.time.delayedCall((chart.notes.length / 3) * CHORD_MS, () => this.endPlay()));
  }

  /** The chosen key's scale, one note at a time, with the cursor on the note that sounds; on the chord wheel, its chords. */
  private playScale(): void {
    if (this.chordView) {
      this.playChords();
      return;
    }
    this.stopScale();
    const piano = contextOf(this).audio.piano;
    const notes = scaleChart(this.selectedKey.fifths, this.selectedKey.mode).notes;
    this.playing = true;
    notes.forEach((note, k) => {
      this.timers.push(this.time.delayedCall(k * NOTE_MS, () => {
        piano.noteOn(note.midi, VELOCITY);
        this.sounding.push(note.midi);
        this.staff?.setCursor([k]);
      }));
      this.timers.push(this.time.delayedCall((k + 1) * NOTE_MS - 40, () => piano.noteOff(note.midi)));
    });
    this.timers.push(this.time.delayedCall(notes.length * NOTE_MS, () => {
      this.playing = false;
      this.sounding = [];
      this.staff?.setCursor(null);
    }));
  }

  private stopScale(): void {
    this.timers.forEach((timer) => timer.remove(false));
    this.timers = [];
    const piano = contextOf(this).audio.piano;
    this.sounding.forEach((midi) => piano.noteOff(midi));
    this.sounding = [];
    this.playing = false;
    this.staff?.setCursor(null);
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    const { profiles } = contextOf(this);
    const naming = profiles.noteNaming;
    // the paused screen stays visible, in shade, toolbar included
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0, 0));

    // beside the wheel: the chosen key's name, a Listen button, and its scale on a staff with its signature
    const title = keyName(this.selectedKey.fifths, this.selectedKey.mode, naming);
    // keepCase: the key's name is written as on the circle, the small letter of a minor key included
    const heading = this.sceneText(0, 0, title, { color: C.ink, keepCase: true });
    // opened to choose (rule 8): a tick with the signature for each spelling of the step chosen, sharps first; two where the
    // step has two (F sharp or G flat), so every one of the fifteen signatures can be set
    const ticks = (this.choosing ? tickKeys({ step: this.selected.step, mode: this.selectedKey.mode }) : []).map((key) => {
      const { fifths } = key;
      const name = keyName(fifths, key.mode, naming);
      // C major and a minor have no signs to show: a tick says the same
      const picture = fifths === 0 ? TOOL_ICONS.tick : signatureIcon(fifths);
      return { key, name, picture, width: Math.max(22, picture.width + 8) };
    });
    // a key with two spellings has a switch to the other by its name ("also G♭"), so the second spelling is never hidden
    const other = otherSpelling(this.selectedKey);
    const otherShort = other && keyTonic(other.fifths, other.mode, naming, language());
    const otherTitle = other && keyName(other.fifths, other.mode, naming);
    const swapLabel = otherShort === null ? null : t('circle.also', { key: otherShort });
    const layout = circlePanelLayout({ width, rows: this.mainRows }, {
      heading: { w: heading.width, h: heading.height }, swap: swapLabel === null ? null : swapWidth(naming, (label) => this.textWidth(label)),
      ticks: ticks.map((tick) => tick.width), wheelMargin: WHEEL_MARGIN, button: { w: 22, h: BAR_BUTTON_HEIGHT },
    });
    this.parchmentCard(layout.panel);

    // the wheel on the left, as big as the panel's height allows
    const { cx, cy, radius } = layout.wheel;
    if (this.chordView) this.drawChordWheel({ cx, cy, radius }, naming);
    else this.drawCircle({ cx, cy, radius }, naming);

    heading.setPosition(layout.heading.x, layout.heading.y).setScale(layout.heading.scale);
    this.root.add(heading);
    this.button({ ...rectCentre(layout.listen), label: t('circle.listen'), icon: ICONS.ear, iconOnly: true, onClick: () => this.playScale() });
    this.button({ ...rectCentre(layout.close), label: t('circle.close'), icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('circle.close'), onClick: () => this.close() });
    // the door over the screen's own Back, at full brightness over the shade: it works here, and closes the overlay as Esc does
    const door = frameCorners(width).back;
    this.button({ ...rectCentre({ ...door, y: door.y - this.root.y / scale }), label: t('ui.back'), picture: ICONS.quit, tooltip: t('circle.close'), onClick: () => this.close() });
    if (layout.swap && swapLabel !== null && otherTitle !== null) {
      // keepCase: the key's name keeps its small letter for a minor and its flat sign
      this.button({ ...rectCentre(layout.swap), label: swapLabel, keepCase: true, tooltip: t('circle.alsoTip', { key: otherTitle }), onClick: () => this.swap() });
    }
    ticks.forEach((tick, i) => {
      const label = t('circle.use', { key: tick.name });
      this.button({ ...rectCentre(layout.ticks[i]!), label, icon: tick.picture, iconOnly: true, tooltip: label, onClick: () => this.take(tick.key) });
    });

    // one staff for every key, so choosing another key never moves or resizes it
    const room = layout.staff;
    const staffOptions = {
      viewport: { width: room.w * scale, height: room.h * scale }, ...staffSpaceLimits(this.scale.zoom), barsPerLine: CIRCLE_SCALE_BARS, staffGap: profiles.staffGap, noteNaming: naming,
    };
    // on the chord wheel the staff shows the key's chords, each with its numeral under it, in place of the scale
    const staffLayout = this.chordView
      ? circleChordLayout(this.selectedKey.fifths, this.selectedKey.mode, staffOptions)
      : circleScaleLayout(this.selectedKey.fifths, this.selectedKey.mode, staffOptions);
    this.staff = new StaffView(this, staffLayout, undefined, { noteNames: this.chordView, fingers: false }, { x: this.root.x + room.x * scale, y: this.root.y + room.y * scale });
  }

  /** The circle of fifths' helm with its names and counts. */
  private drawCircle(area: { cx: number; cy: number; radius: number }, naming: NoteNaming): void {
    const circle = circleLayout(area, naming, this.prefer);
    this.layout = circle;
    this.wheel = null;
    const marked = this.pieceKey ? stepOfKey(this.pieceKey) : null;
    const wheel = paintWheel(circle, { selected: { ...this.selected, fifths: this.selectedKey.fifths }, marked });
    this.root.add(new PixelImage(this, area.cx - (wheel.width - 1) / 2, area.cy - (wheel.height - 1) / 2, wheel));
    for (const step of circle.steps) {
      this.name(step.major, step.majorAt, C.ink, this.dimmed(step));
      this.name(step.minor, step.minorAt, C.featherStreak);
      this.signs(step.signs, step.signAt);
    }
  }

  /**
   * The chord wheel (ft_1_48): the helm regrown with the key at the top, and its words in the shipped clear font (d288): a
   * framed or marked cell's seventh, name and numeral, the other cells' names, the key's count on its plate.
   */
  private drawChordWheel(area: { cx: number; cy: number; radius: number }, naming: NoteNaming): void {
    const wheel = chordWheelLayout(area, this.selectedKey);
    this.wheel = wheel;
    this.layout = null;
    const pieceOffset = this.pieceKey ? ((2 * (stepOfKey(this.pieceKey) - wheel.top)) % 24 + 24) % 24 : null;
    const lit = this.litChord ? { kind: this.litChord.kind, offset: this.litChord.offset } : null;
    const picture = paintChordWheel(wheel, { lit, marked: pieceOffset === null ? null : pieceOffset > 12 ? pieceOffset - 24 : pieceOffset });
    this.root.add(new PixelImage(this, area.cx - (picture.width - 1) / 2, area.cy - (picture.height - 1) / 2, picture));
    for (const cell of wheel.cells) {
      if (cell.role) {
        const strong = cell.role === 'window' ? (cell.kind === 'major' ? C.ink : C.featherStreak) : C.redDark;
        this.wheelText(chordCellName(cell, naming), cell.nameAt, 7, strong, true);
        this.wheelText(cell.numeral!, cell.numeralAt!, 5, C.redDark, true);
        if (cell.seventhAt) {
          // the seventh's suffix alone, as the root is the name under it: maj7, m7, 7, m7b5
          const seventh = cell.chord!.seventh.suffix;
          const sounding = this.litChord?.kind === cell.kind && this.litChord.offset === cell.offset && this.litSeventh;
          this.wheelText(seventh, cell.seventhAt, 4, sounding ? C.ink : C.brown, sounding);
        }
      } else {
        this.wheelText(chordCellName(cell, naming), cell.nameAt, 6, C.brown, false);
      }
    }
    const fifths = this.selectedKey.fifths;
    this.wheelText(`${Math.abs(fifths)}${fifths > 0 ? '#' : fifths < 0 ? 'b' : ''}`, wheel.keyPlateAt, 5, C.ink, true);
  }

  /** One word of the chord wheel, its middle at `at` (art pixels), `size` art pixels high, in the shipped staff font. */
  private wheelText(value: string, at: { x: number; y: number }, size: number, color: number, bold: boolean): void {
    const scale = this.px.scale;
    const text = this.add.text(this.root.x + at.x * scale, this.root.y + at.y * scale, value, {
      fontFamily: STAFF_FONT, fontStyle: bold ? 'bold' : 'normal', fontSize: `${Math.round(size * scale)}px`, color: css(color),
    }).setOrigin(0.5);
    this.wheelTexts.push(text);
  }

  /** On the chosen two-spelling step, which of its two major names is not the spelling chosen (drawn dim), or none. */
  private dimmed(step: CircleStep): number | null {
    if (step.fifths.length < 2 || step.index !== this.selected.step) return null;
    const at = step.fifths.indexOf(this.selectedKey.fifths);
    return at < 0 ? null : 1 - at;
  }

  /** A key's name with its middle at `at`, as written (`keepCase`: a minor's small letter); two spellings one above the other, a row apart (the helm's major ring is 15 rows deep), the line `dim` in mid brown, legible but second. */
  private name(value: string, at: { x: number; y: number }, color: number, dim: number | null = null): void {
    const lines = value.split('/');
    lines.forEach((line, i) => {
      const text = this.sceneText(0, 0, withFlat(line), { color: i === dim ? C.brown : color, keepCase: true });
      text.setPosition(Math.round(at.x - text.width / 2), Math.round(at.y - 3 + (i - (lines.length - 1) / 2) * 8));
      this.root.add(text);
    });
  }

  /** The count of sharps or flats on its brass plate: the number and the sign, both counts at the bottom side by side; a 0 for C major and a minor, so no plate is empty. */
  private signs(signs: readonly { count: number; alter: number }[], at: { x: number; y: number }): void {
    const parts = signs.map((sign) => ({
      digit: this.sceneText(0, 0, String(sign.count), { color: C.ink, keepCase: true }),
      icon: sign.alter === 0 ? null : recolor(sign.alter > 0 ? ACCIDENTAL_ICONS.sharp : ACCIDENTAL_ICONS.flat, { [C.white]: C.ink }),
    }));
    const gap = 4;
    const width = (part: (typeof parts)[number]) => part.digit.width + (part.icon ? 1 + part.icon.width : 0);
    const total = parts.reduce((w, part) => w + width(part), 0) + gap * Math.max(0, parts.length - 1);
    let left = Math.round(at.x - total / 2);
    const top = Math.round(at.y - 3);
    for (const { digit, icon } of parts) {
      digit.setPosition(left, top);
      this.root.add(digit);
      if (icon) this.iconImage(left + digit.width + 1, top, icon);
      left += width({ digit, icon }) + gap;
    }
  }

  protected override clear(): void {
    this.wheelTexts.forEach((text) => text.destroy());
    this.wheelTexts = [];
    this.staff?.destroy();
    this.staff = null;
    this.layout = null;
  }
}

/** The notes of the chord wheel staff's chord `k` (three to a chord, in the row's order), for the cursor. */
function chordNotes(k: number): number[] {
  return [3 * k, 3 * k + 1, 3 * k + 2];
}

/**
 * The switch's width, the same for every key ("also G♭", "also F♯", "also c♯", ...): as wide as its widest label, so the
 * piece maker's ticks after it stand still when the label changes.
 */
function swapWidth(naming: NoteNaming, measure: (label: string) => number): number {
  const widths = [-7, -6, -5, 5, 6, 7].flatMap((fifths) => (['major', 'minor'] as const).map((mode) => measure(t('circle.also', { key: keyTonic(fifths, mode, naming, language()) }))));
  return Math.max(...widths) + 10;
}

/** The wheel button that opens the circle (rule 1), the same on the toolbar and in the band's slots. */
export function circleItem(onClick: () => void): ToolbarItem {
  return { label: t('circle.open'), icon: TOOL_ICONS.circle, iconOnly: true, tooltip: t('circle.open'), onClick };
}
