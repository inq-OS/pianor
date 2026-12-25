import { clefsOf, tickToMs } from '../core/chart';
import { spellingToMidi, staffPosition } from '../core/chart/pitch';
import { gapCharts } from '../core/learn/gaps';
import type { Bars } from '../core/learn/fourBars';
import type { GapStep } from '../core/learn/mendProgress';
import { fallenChart, mendLit, mendRound, type MendRound } from '../core/learn/mendQuest';
import { gapSlots, scrapBoxes, scrapStaffSpace } from '../core/layout/gapSlots';
import { layoutStaff } from '../core/layout/staff';
import type { NoteJudged, PlayState } from '../core/judge';
import { contextOf } from './context';
import { MARK, NO_KEYS, SHEET_EDGE, STAFF_TOP } from './quests/FourBarsScene';
import { MendQuestScene } from './quests/MendQuestScene';
import { gapSlot } from './ui/sharp/gapShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipMark } from './ui/sharp/slipShapes';
import { missMark } from './ui/sharp/transposeShapes';
import { StaffView } from './ui/staff/StaffView';

/** The scraps with the fallen notes, in art pixels: their room under the staff, the gap between them, and how much wider than tall. */
const SCRAPS = { rows: 74, gap: 16, ratio: 1.15 } as const;
/** After so many wrong keys for one missing note an arrow shows the way to it from the last of them, a long one when it is more than a step. `AX-3 provisional.` */
const WAY_HELP = 3;
const STEP = 2;

/**
 * The Mend quest, "notes fell off" (ft_1_68 rule 6): four bars of the piece sound whole while notes are missing on the staff, each
 * place an empty box. The student plays the missing ones, a right key writes its note back, and then the mended bars are played as
 * written. In the first steps three fallen notes lie under the staff, on scraps of paper, to choose from. The rules are in
 * `core/learn/mendQuest.ts` and `mendProgress.ts`; this scene draws and forwards.
 */
export class MendScene extends MendQuestScene<GapStep, MendRound> {
  /** The staff's own order of the notes: the missing ones first (`gapCharts`). */
  private place: readonly number[] = [];
  /** How many of the missing notes are back. */
  private put = 0;
  /** The fallen notes played where they do not belong. */
  private wrongKeys = new Set<number>();
  /** The missing notes sounding now, by their place. */
  private gapsLit: ReadonlySet<number> = new Set();
  /** The wrong keys for the gap asked now, and the way from the last key played to its note, in semitones. */
  private lost = { keys: 0, way: 0 };
  private slots: { note: number; lit: SharpImage }[] = [];
  private scraps: StaffView[] = [];

  constructor() {
    super('mend');
  }

  protected makeRound(step: GapStep, seed: string, last: string | undefined): MendRound {
    return mendRound(this.piece, step, seed, { last })!;
  }

  protected override startFind(): void {
    this.put = 0;
    this.wrongKeys = new Set();
    this.lost = { keys: 0, way: 0 };
    this.lit = mendLit(this.steps, this.round.step);
    this.gapsLit = new Set();
    super.startFind();
  }

  /** The staff with its gaps: the judge waits for the missing notes alone, once the keys count. */
  protected showStaff(): void {
    const { written, missing } = this.round;
    const { judged, shown, place } = gapCharts(written, missing);
    this.place = place;
    this.show({
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true, noCursor: true, asWritten: true,
      keyboard: this.open ? this.heardKeys() : NO_KEYS,
      ...(this.open ? { awaitedKeys: (step) => contextOf(this).awaited?.(step) } : {}),
      callbacks: { onJudged: (event, state) => this.answered(event, state), onCompleted: () => this.putRight() },
    });
  }

  protected firstHeardMs(): number {
    const { written, missing } = this.round;
    return tickToMs(written.tempoMap, written.notes[missing[0]!]!.tick, written.ppq);
  }

  protected askedBars(): Bars | null {
    const { written, missing } = this.round;
    const note = missing[this.put];
    return note === undefined ? null : { from: written.notes[note]!.bar, to: written.notes[note]!.bar };
  }

  protected askedUntil(): number {
    return this.round.written.bars[this.askedBars()!.to]!.endTick;
  }

  protected rightKeys(): readonly number[] {
    const note = this.round.missing[this.put];
    return note === undefined ? [] : [this.round.written.notes[note]!.midi];
  }

  protected get choices(): number {
    return this.round.missing.length;
  }

  protected get answeredNow(): number {
    return this.put;
  }

  protected override stopListening(keep?: number): void {
    this.gapsLit = new Set();
    super.stopListening(keep);
  }

  /** A key for the gap asked now: the right one writes its note back; a wrong one stands in it, and its bars sound again. */
  private answered(event: NoteJudged, state: PlayState): void {
    this.session?.feedback(event, state);
    if (event.verdict === 'correct') {
      this.put += 1;
      this.lost = { keys: 0, way: 0 };
      this.goOn(event.midi);
      return;
    }
    if (this.round.fallen.some((s) => spellingToMidi(s) === event.midi)) this.wrongKeys.add(event.midi);
    this.lit = true;
    this.lost = { keys: this.lost.keys + 1, way: this.rightKeys()[0]! - event.midi };
    this.miss(this.put, event.midi);
  }

  /** Once the arrow stands it shows the way from every key, one played along too. */
  protected override leftOut(midi: number): void {
    const [right] = this.rightKeys();
    if (this.lost.keys < WAY_HELP || right === undefined) return;
    this.lost = { ...this.lost, way: right - midi };
    this.redraw();
  }

  override update(): void {
    const now = this.soundingNow();
    if (!now || !this.lit) return;
    const at = now.map((i) => this.place[i]!);
    this.gapsLit = new Set(at.filter((i) => i >= this.put && i < this.round.missing.length));
    const standing = at.filter((i) => !this.gapsLit.has(i));
    this.session?.staffView?.setCursor(standing.length > 0 ? standing : null);
    for (const slot of this.slots) slot.lit.setVisible(this.gapsLit.has(slot.note));
  }

  protected get playBars(): Bars {
    return this.round.play;
  }

  protected override get missingNow(): readonly number[] {
    return this.phase === 'find' ? this.round.missing.map((_, i) => i).slice(this.put) : [];
  }

  /** The room of the scraps, kept through the round so the staff does not move. */
  protected override get footRows(): number {
    return this.round.fallen.length > 0 ? SCRAPS.rows : 0;
  }

  protected override clear(): void {
    super.clear();
    for (const scrap of this.scraps) scrap.destroy();
    this.scraps = [];
  }

  protected drawMarks(layer: Phaser.GameObjects.Container): void {
    this.drawSlots(layer);
    // once the bar is played there is nothing to choose any more; their room stays
    if (this.phase === 'find' && this.round.fallen.length > 0) this.drawScraps(layer);
    this.drawAgain(layer);
  }

  /** The empty places, the one asked now in blue with its `?` once a key counts, or the way to its note after `WAY_HELP` wrong keys. */
  private drawSlots(layer: Phaser.GameObjects.Container): void {
    const { layout } = this.session!, { scale } = this.px;
    this.slots = [];
    if (!layout) return;
    const helped = this.lost.keys >= WAY_HELP;
    const mark = helped ? missMark({ miss: 'too-near', up: this.lost.way > 0, far: Math.abs(this.lost.way) > STEP }, MARK) : slipMark('ask', MARK);
    for (const slot of gapSlots(layout, this.missingNow)) {
      const next = slot.note === this.put && this.open;
      const x = slot.x / scale, y = STAFF_TOP + slot.y / scale, w = slot.w / scale, h = slot.h / scale;
      const lit = new SharpImage(this, x, y, gapSlot(w, h, { next, lit: true }), new Map(), this.root.scaleX).setAlpha(0.5).setVisible(this.gapsLit.has(slot.note));
      layer.add([lit, new SharpImage(this, x, y, gapSlot(w, h, { next, lit: false }), new Map(), this.root.scaleX).setName(`gap:${slot.note}${next ? ':next' : ''}`)]);
      if (next) layer.add(new SharpImage(this, x + (w - MARK) / 2, Math.max(STAFF_TOP + SHEET_EDGE, y - MARK - 1), mark, new Map(), this.root.scaleX).setName(`mendMark:${helped ? 'way' : 'ask'}`));
      this.slots.push({ note: slot.note, lit });
    }
  }

  /** The fallen notes on their scraps under the staff: the one put back is gone from there, one played wrong has its cross. */
  private drawScraps(layer: Phaser.GameObjects.Container): void {
    const { fallen, missing, written } = this.round, { scale } = this.px;
    const { staffGap, noteNaming } = contextOf(this).profiles;
    const own = written.notes[missing[0]!]!.midi;
    const top = this.mainRows - SCRAPS.rows - 1;
    const boxes = scrapBoxes(fallen.length, { x: 0, y: top, w: this.px.width, h: SCRAPS.rows }, SCRAPS.ratio, SCRAPS.gap);
    const positions = fallen.map((s) => staffPosition(s, clefsOf(written)(written.notes[missing[0]!]!.track, written.notes[missing[0]!]!.tick)));
    const reserve = { shortestTicks: written.notes[missing[0]!]!.dur, low: Math.min(...positions), high: Math.max(...positions), widestChord: 0 };
    const staffSpace = scrapStaffSpace(boxes[0]!.w * scale, boxes[0]!.h * scale);
    fallen.forEach((spelling, i) => {
      const box = boxes[i]!, midi = spellingToMidi(spelling);
      if (midi === own && this.put > 0) return;
      const layout = layoutStaff(fallenChart(this.round, spelling), { viewport: { width: box.w * scale, height: box.h * scale }, staffSpace, staffGap, noteNaming, reserve });
      // a scrap is one note, not a piece: no time signature, no end
      this.scraps.push(new StaffView(this, { ...layout, timeSignatures: [], barlines: layout.barlines.filter((b) => b.kind === 'start') }, undefined, undefined, { x: box.x * scale, y: this.mainTop + box.y * scale }));
      if (this.wrongKeys.has(midi)) layer.add(new SharpImage(this, box.x + box.w - MARK - 4, box.y + 4, slipMark('cross', MARK), new Map(), this.root.scaleX).setName(`fallen:${i}:cross`));
    });
  }
}
