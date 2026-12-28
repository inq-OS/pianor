import type Phaser from 'phaser';
import { staffSpaceLimits } from '../../../core/layout/canvasSize';
import { noteColours } from '../../../core/layout/noteColours';
import { askedBoxes, beatMarks, countSigns, lackOf, pressBoxes, rhythmStaff, rhythmX, type LaneBox } from '../../../core/layout/rhythmLane';
import { layoutStaff, type StaffLayout } from '../../../core/layout/staff';
import { handRuns, type BarHand, type BarRun, type RhythmMark, type RhythmRun } from '../../../core/rhythm';
import type { NoteNaming } from '../../../core/text/noteName';
import { motionAllowed } from '../../motion';
import { clickSign, laneSign } from '../sharp/rhythmShapes';
import { SharpImage } from '../sharp/SharpImage';
import { STAFF_FONT } from './staffFont';
import { DEFAULT_THEME, StaffView } from './StaffView';

/** The staff's share of the sheet, then where the numbers, the game's lane and the student's stand in it, by their middles. */
const SHARES = { staff: 0.56, numbers: 0.62, game: 0.74, student: 0.87 } as const;
/** The numbers stand no farther under the lowest line or note than this, in staff spaces: small notes and their lanes move together. */
const NEAR = 6;
/** The click's sign stands this far over the numbers: a share of the sheet, never more than so many staff spaces. */
const CLICKS = { share: 0.12, spaces: 3 } as const;
/** A lane's height, in staff spaces of its own. */
const LANE = 1.5;
/** The title of a piece: its middle, its size and the room it keeps, as shares of the sheet's height. */
const TITLE = { y: 0.055, size: 0.045, clear: 0.085 } as const;
/** The numbers and the lanes of a long rhythm, whose notes are small, are never smaller than this share of the sheet's height. */
const LEAST = { numbers: 0.036, lane: 0.055 } as const;
const COLOURS = {
  get right() { return noteColours().right; },
  get off() { return noteColours().mistimedWorst; },
  get wrong() { return noteColours().wrong; },
  game: DEFAULT_THEME.ink, faint: 0x8a7a5c, line: 0xe0a800,
} as const;
const colourOf = (mark: RhythmMark): number | null =>
  mark === 'open' ? null : mark === 'right' ? COLOURS.right : mark === 'missed' || mark === 'extra' ? COLOURS.wrong : COLOURS.off;

export interface RhythmBarPlace {
  /** The sheet on the screen, in its pixels. */
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly zoom: number;
  /** Screen pixels to an art pixel, the layer the lanes' signs stand on, and where in it the sheet begins, in art pixels. */
  readonly scale: number;
  readonly layer: Phaser.GameObjects.Container;
  readonly layerTop: number;
  readonly noteNaming: NoteNaming;
  /** The beats' numbers stand under the notes (ft_1_78 rule 7). */
  readonly numbers: boolean;
  /** The piece the rhythm is from, over the staff as on its sheet; left out where a note stands so high. */
  readonly title?: string | undefined;
  /** The empty boxes tell where each sound should be and how long; false: only once the bar is over, where they would read it for the student. */
  readonly boxes?: boolean;
  /** Only heard: its notes, and the lengths of what the game plays, are seen once the bar is over (a lesson's rhythm to play back). */
  readonly unseen?: boolean;
}

/**
 * A rhythm, one bar or up to four on one line, as it is heard, tapped or played (ft_1_78 rule 6): the notes on one line, or on the staff in `play`; the beats'
 * numbers; and a lane under them with each press where it came and as long as it was held, in `hear` the game's own above it. With
 * both hands each has a line and a lane, the right one's above, and in `hear` the game's playing fills the same lanes first. It
 * draws a `RhythmRun` and decides nothing, so any screen that asks a rhythm shows it alike.
 */
export class RhythmBarView {
  private readonly staff: StaffView;
  private readonly layout: StaffLayout;
  private readonly lanes: Phaser.GameObjects.Graphics;
  /** The middles of the game's lane and the student's, their height and that of the signs before them, in pixels of the sheet. */
  private readonly lane: { readonly game: number; readonly student: number; readonly height: number; readonly sign: number };
  private readonly signs: { readonly game: SharpImage | null; readonly student: readonly SharpImage[] };
  /** The hands asked, each with the middle of its lane. */
  private readonly hands: readonly { readonly run: RhythmRun; readonly y: number }[];
  /** The click over each measure, where it falls silent in some. */
  private readonly clicks: readonly (SharpImage | Phaser.GameObjects.Graphics)[];
  private readonly numbers: Phaser.GameObjects.Text[] = [];
  /** Where each hand's picture stands beside its lane, in the layer's art pixels. */
  readonly handsAt: readonly { readonly hand: BarHand; readonly x: number; readonly y: number }[];
  private readonly title: Phaser.GameObjects.Text | null = null;
  private shownMarks = '';
  /** Whether an unseen rhythm's notes are written now; null before the first drawing. */
  private written: boolean | null = null;
  private shownCount: number | null = null;
  private turn = '';

  constructor(scene: Phaser.Scene, private readonly run: BarRun, private readonly place: RhythmBarPlace) {
    const { chart, step } = run.question, { top, width, height, zoom, scale, noteNaming } = place;
    const options = { ...staffSpaceLimits(zoom), noteNaming };
    // the sheet goes on under the staff, for the lanes
    const lay = (staffHeight: number, staffSpace?: number) => layoutStaff(chart, {
      ...options, viewport: { width, height: staffHeight }, ...(staffSpace === undefined ? {} : { staffSpace }), ...rhythmStaff(run.question),
    });
    // small notes stand near their numbers and lanes: both go half way, so the sheet stays filled around its middle
    const first = lay(height * SHARES.staff), lowest = Math.max(first.systems[0]!.bottomLineY, ...first.notes.map((n) => n.y));
    const drop = Math.max(0, (height * SHARES.numbers - lowest - NEAR * first.staffSpace) / 2);
    const layout = this.layout = { ...(drop > 0 ? lay(height * SHARES.staff + 2 * drop, first.staffSpace) : first), height };
    this.staff = new StaffView(scene, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }, []);
    const S = layout.staffSpace;
    this.lane = { game: height * SHARES.game - drop, student: height * (step === 'hear' ? SHARES.student : (SHARES.game + SHARES.student) / 2) - drop, height: Math.min(Math.max(LANE * S, height * LEAST.lane), height * 0.09), sign: Math.min(LANE * S, height * 0.09) * 1.6 };
    const runs = handRuns(run), two = runs.length > 1;
    this.hands = runs.map((one, i) => ({ run: one, y: two && i === 0 ? this.lane.game : two ? height * SHARES.student - drop : this.lane.student }));
    this.lanes = scene.add.graphics().setPosition(0, top);
    if (place.numbers) {
      const size = Math.max(S * 1.25, height * LEAST.numbers), style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(size)}px`, color: DEFAULT_THEME.hint };
      // the dots are small in the font: twice as big and in the ink of the notes, they are seen between the numbers
      const dot = { ...style, fontSize: `${Math.round(2 * size)}px`, color: DEFAULT_THEME.chordName };
      for (const sign of countSigns(layout, chart)) this.numbers.push(scene.add.text(sign.x, top + height * SHARES.numbers - drop, sign.text, sign.text === '·' ? dot : style).setOrigin(0.5).setName('beatNumber'));
    }
    if (place.title !== undefined && layout.notes.every((n) => Math.min(n.y, n.stem?.y2 ?? n.y) > height * TITLE.clear)) {
      this.title = scene.add.text(width / 2, top + height * TITLE.y, place.title, { fontFamily: STAFF_FONT, fontSize: `${Math.round(height * TITLE.size)}px`, color: DEFAULT_THEME.chordName }).setOrigin(0.5).setName('pieceTitle');
    }
    const k = this.lane.sign / (12 * scale);
    const sign = (who: 'game' | 'student', y: number, side: BarHand | null = null) => {
      const image = new SharpImage(scene, 0, 0, laneSign(who, false, side), new Map(), scale, k);
      image.setPosition((rhythmX(layout, chart, 0) / scale) - 12 * k * 1.8, place.layerTop + y / scale - 6 * k).setName(`lane:${who}`);
      place.layer.add(image);
      return image;
    };
    const clicksAt = height * SHARES.numbers - drop - Math.min(height * CLICKS.share, CLICKS.spaces * S);
    this.clicks = run.question.bar.clicked === undefined ? [] : chart.bars.flatMap(({ startTick, endTick }, i) => {
      const image = new SharpImage(scene, 0, 0, clickSign(!run.silentAt(startTick)), new Map(), scale, k), from = rhythmX(layout, chart, startTick);
      image.setPosition(from / scale - 6 * k, place.layerTop + clicksAt / scale - 6 * k).setName(`click:${i}`);
      place.layer.add(image);
      // the line after it: the sign is the whole measure's
      const to = rhythmX(layout, chart, endTick, true) - S;
      const line = scene.add.graphics().setPosition(0, top).lineStyle(Math.max(1, S * 0.08), COLOURS.faint, 0.8).lineBetween(from + 9 * k * scale, clicksAt, to, clicksAt);
      return [image, line];
    });
    this.signs = { game: step === 'hear' && !two ? sign('game', this.lane.game) : null, student: this.hands.map(({ run: one, y }) => sign('student', y, two ? one.question.hand : null)) };
    this.handsAt = this.signs.student.map((image, i) => ({ hand: runs[i]!.question.hand, x: image.x - 14, y: image.y + 6 * k - 5 }));
  }

  destroy(): void {
    this.staff.destroy();
    for (const drawn of [this.lanes, this.title, ...this.numbers, ...this.clicks, this.signs.game, ...this.signs.student]) drawn?.destroy();
  }

  /** What moves: the marks of the notes, the count, the lanes and the line of now; `running` while the bar is asked, `asks` where a key is waited for to go on. */
  paint(now: number, { running, asks }: { readonly running: boolean; readonly asks: boolean }): void {
    const { run, layout, staff, lanes: g } = this, { chart } = run.question;
    if (this.place.unseen && this.written !== !running) {
      this.written = !running;
      staff.setHidden(running ? layout.notes.map((n) => n.index) : []);
      staff.setHiddenRests(running ? chart.rests.map((_, i) => i) : []);
    }
    const S = layout.staffSpace, { game, height } = this.lane, lowest = this.hands.at(-1)!.y;
    const tick = running ? run.tickAt(now) : run.length, waiting = run.waiting(now) && running;
    const marks = run.noteMarks().map(colourOf), key = marks.join();
    if (key !== this.shownMarks) {
      this.shownMarks = key;
      staff.setPaceColours(new Map(marks.flatMap((colour, i) => (colour === null ? [] : [[i, colour] as const]))));
    }
    const beat = running ? run.transport.countIn(now) : null, plays = running && run.playing(now);
    const count = beat === null || plays ? null : beat.inBar + 1;
    if (count !== this.shownCount) {
      this.shownCount = count;
      staff.setCountIn(count);
    }
    g.clear();
    this.lightSigns(now, asks ? 'start' : !running ? '' : plays || (run.question.step === 'hear' && waiting) ? 'game' : 'student');
    this.paintLanes(tick, (this.place.boxes !== false && !this.place.unseen) || !running, !this.place.unseen || !running);
    // the line keeps the beat as the click does, so it goes with it
    if (running && tick !== null && (plays || !waiting) && !run.silentAt(plays ? tick + run.length : tick)) {
      const x = rhythmX(layout, chart, plays ? tick + run.length : tick), staffTop = layout.systems[0]!.topLineY - 1.2 * S;
      g.lineStyle(Math.max(2, S * 0.16), COLOURS.line, 1).lineBetween(x, staffTop, x, (plays && this.signs.game ? game : lowest) + height * 0.8);
    }
  }

  /** The lanes' signs: whose turn it is; where a key brings the bar or the next round, a ring around the keys' sign asks for it. */
  private lightSigns(now: number, turn: 'start' | 'game' | 'student' | ''): void {
    const { signs, lanes: g } = this, asks = turn === 'start';
    if (this.turn !== turn) {
      this.turn = turn;
      signs.game?.show(laneSign('game', turn === 'game'), new Map());
      // with both hands the game plays on the same lanes: their signs tell whose turn it is
      const who = turn === 'game' && !signs.game ? 'game' : 'student';
      signs.student.forEach((image, i) => image.show(laneSign(who, turn === who || asks, this.hands.length > 1 ? this.hands[i]!.run.question.hand : null), new Map()));
    }
    if (!asks) return;
    const { height, sign: size } = this.lane, wave = motionAllowed() ? 0.5 - 0.5 * Math.cos(now / 250) : 0.5, out = height * (0.12 + 0.14 * wave);
    g.lineStyle(Math.max(3, height * 0.08), COLOURS.line, 1);
    this.hands.forEach(({ y }, i) => g.strokeRoundedRect(signs.student[i]!.x * this.place.scale - out, y - size / 2 - out, size + 2 * out, size + 2 * out, height * 0.15));
  }

  /** The lanes at `tick` of the bar: the game's in `hear`, filling as its notes sound, and each hand's with each press. */
  private paintLanes(tick: number | null, boxes: boolean, lengths: boolean): void {
    const { run, layout, lanes: g } = this, { chart } = run.question, S = layout.staffSpace, { game, height } = this.lane;
    const ends = beatMarks(layout, chart);
    const lane = (y: number, asked: readonly LaneBox[]) => {
      g.lineStyle(Math.max(1, S * 0.05), COLOURS.faint, 0.6);
      for (const x of ends) g.lineBetween(x, y - height * 0.72, x, y + height * 0.72);
      if (boxes) for (const box of asked) this.dashed(box.x, y - height / 2, box.w, height, S);
    };
    // the game's boxes fill as they sound
    const heard = (y: number, asked: readonly LaneBox[]) => {
      if (!lengths) return;
      const until = tick === null ? -Infinity : rhythmX(layout, chart, tick + run.length);
      g.fillStyle(COLOURS.game, 1);
      for (const box of asked) if (until > box.x) g.fillRoundedRect(box.x, y - height / 2, Math.min(box.w, until - box.x), height, Math.min(height, box.w) * 0.15);
    };
    for (const { run: one, y } of this.hands) {
      const asked = askedBoxes(layout, chart, one.asked());
      if (run.question.step === 'hear') {
        if (this.signs.game) {
          lane(game, asked);
          heard(game, asked);
        } else if (tick !== null && tick < 0) heard(y, asked);
      }
      lane(y, asked);
      this.paintPresses(one, y, asked, tick, lengths);
    }
  }

  /** One hand's presses on its lane, and the sounds that never came; without `lengths` the presses alone. */
  private paintPresses(run: RhythmRun, y: number, asked: readonly LaneBox[], tick: number | null, lengths: boolean): void {
    const { layout, lanes: g } = this, { chart } = this.run.question, S = layout.staffSpace, { height } = this.lane;
    // a sound that never came: a cross in its box, so it does not hang on the colour alone
    if (lengths) run.marks().forEach((mark, i) => { if (mark === 'missed') this.cross(asked[i]!.x + asked[i]!.w / 2, y, height * 0.24, COLOURS.wrong, S); });
    for (const press of pressBoxes(layout, chart, run.lane(), tick ?? 0)) {
      const colour = colourOf(press.mark)!;
      g.fillStyle(colour, 1).fillRoundedRect(press.x, y - height / 2, press.w, height, Math.min(height, press.w) * 0.15);
      // let go too soon: strokes over what is missing of the sound
      const box = asked.filter((b) => b.x <= press.x + press.w / 2).at(-1), lack = lengths && box && lackOf(box, press);
      if (lack) this.strokes(lack.x, y - height / 2, lack.w, height, colour, S);
      if (press.mark === 'extra') this.cross(press.x + press.w / 2, y, Math.min(height, press.w) * 0.24, 0xffffff, S);
      if (press.arrow !== 0) {
        // the arrow over the press points back for early, on for late
        const over = y - height * 0.95, r = height * 0.28, tip = press.x + press.arrow * 2.2 * r;
        g.fillTriangle(press.x, over - r, press.x, over + r, tip, over);
      }
    }
  }

  /** A cross `r` each way around (x, y). */
  private cross(x: number, y: number, r: number, colour: number, S: number): void {
    this.lanes.lineStyle(Math.max(2, S * 0.14), colour, 1).lineBetween(x - r, y - r, x + r, y + r).lineBetween(x - r, y + r, x + r, y - r);
  }

  /** Slanted strokes that fill a box. */
  private strokes(x: number, y: number, w: number, h: number, colour: number, S: number): void {
    const g = this.lanes.lineStyle(Math.max(2, S * 0.12), colour, 1);
    for (let at = h / 2; at + h / 2 <= w; at += h * 0.55) g.lineBetween(x + at - h * 0.3, y + h * 0.9, x + at + h * 0.3, y + h * 0.1);
  }

  /** A box in dashes: where a sound should be. */
  private dashed(x: number, y: number, w: number, h: number, S: number): void {
    const g = this.lanes, dash = S * 0.35, gap = S * 0.22;
    g.lineStyle(Math.max(1, S * 0.08), COLOURS.faint, 1);
    for (let at = 0; at < w; at += dash + gap) for (const side of [y, y + h]) g.lineBetween(x + at, side, x + Math.min(w, at + dash), side);
    for (let at = 0; at < h; at += dash + gap) for (const side of [x, x + w]) g.lineBetween(side, y + at, side, y + Math.min(h, at + dash));
  }
}
