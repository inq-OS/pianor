import { tickToMs, type Chart } from '../core/chart';
import { spellingToMidi, staffPosition } from '../core/chart/pitch';
import { sliceChart } from '../core/chart/section';
import { gapCharts } from '../core/learn/gaps';
import type { Bars } from '../core/learn/fourBars';
import { afterMendRound, mendCounts, type MendStep } from '../core/learn/mendProgress';
import { fallenChart, mendLit, mendRound, mendSteps, type MendRound } from '../core/learn/mendQuest';
import { afterMiss, type RowProgress } from '../core/learn/rowQuest';
import { SIDE_QUEST_RULES } from '../core/learn/sideQuests';
import { gapSlots, scrapBoxes, scrapStaffSpace } from '../core/layout/gapSlots';
import { layoutStaff } from '../core/layout/staff';
import type { NoteJudged, PlayState } from '../core/judge';
import { contextOf } from './context';
import { FourBarsScene, LISTEN_AFTER_MS, MARK, NO_KEYS, SHEET_EDGE, STAFF_TOP, type QuestKind } from './quests/FourBarsScene';
import { gapSlot } from './ui/sharp/gapShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipMark } from './ui/sharp/slipShapes';
import { StaffView } from './ui/staff/StaffView';

/** The scraps with the fallen notes, in art pixels: their room under the staff, the gap between them, and how much wider than tall. */
const SCRAPS = { rows: 74, gap: 16, ratio: 1.15 } as const;
/** With no key for so long the bars of the gap sound again by themselves, so the hands stay on the piano; this often, then it is quiet (ms, times). */
const REMIND = { afterMs: 5000, times: 3 } as const;

/**
 * The Mend quest, "notes fell off" (ft_1_68 rule 6): four bars of the piece sound whole while notes are missing on the staff, each
 * place an empty box. The student plays the missing ones, a right key writes its note back, and then the mended bars are played as
 * written. In the first steps three fallen notes lie under the staff, on scraps of paper, to choose from. The rules are in
 * `core/learn/mendQuest.ts` and `mendProgress.ts`; this scene draws and forwards.
 */
export class MendScene extends FourBarsScene<MendStep, MendRound> {
  protected readonly quest: QuestKind = { id: 'mend', pay: 'mend', listen: 'mend.listen', need: () => SIDE_QUEST_RULES.mendRow };
  /** The staff's own order of the notes: the missing ones first (`gapCharts`). */
  private place: readonly number[] = [];
  /** How many of the missing notes are back, and which of them had a wrong key first. */
  private put = 0;
  private missed = new Set<number>();
  /** The fallen notes played where they do not belong. */
  private wrongKeys = new Set<number>();
  /** The keys count: from the first missing note heard, so nothing is guessed before there was something to hear. */
  private open = false;
  private heardGap: Phaser.Time.TimerEvent | null = null;
  /** The bars with the gap sound again after a wrong key, or after no key, unless the next key comes first; how often since the last key. */
  private hearAgain: Phaser.Time.TimerEvent | null = null;
  private reminded = 0;
  /** Where what sounds now starts in the round, in ticks. */
  private soundsFrom = 0;
  /** The missing notes sounding now. */
  private sounding: ReadonlySet<number> = new Set();
  private slots: { note: number; lit: SharpImage }[] = [];
  private scraps: StaffView[] = [];

  constructor() {
    super('mend');
  }

  protected stepsOf(piece: Chart): MendStep[] {
    return mendSteps(piece);
  }

  protected makeRound(step: MendStep, seed: string, last: string | undefined): MendRound {
    return mendRound(this.piece, step, seed, last)!;
  }

  protected startFind(): void {
    this.put = 0;
    this.missed = new Set();
    this.wrongKeys = new Set();
    this.lit = mendLit(this.steps, this.round.step);
    this.open = false;
    this.reminded = 0;
    this.sounding = new Set();
    this.showGaps();
  }

  /** The staff with its gaps: the judge waits for the missing notes alone, once the keys count. */
  private showGaps(): void {
    const { written, missing } = this.round;
    const { judged, shown, place } = gapCharts(written, missing);
    this.place = place;
    this.show({
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      keyboard: this.open ? contextOf(this).keyboard : NO_KEYS,
      ...(this.open ? { awaitedKeys: (step) => contextOf(this).awaited?.(step) } : {}),
      callbacks: { onJudged: (event, state) => this.answered(event, state), onCompleted: () => this.mended() },
    });
  }

  protected listen(): void {
    const { written, missing } = this.round;
    this.soundsFrom = 0;
    // a hidden tab stops the timer below, not the sound
    this.playOut(written, () => { this.openGaps(); this.remind(); });
    this.heardGap?.remove();
    const first = written.notes[missing[0]!]!;
    this.heardGap = this.open ? null : this.time.delayedCall(tickToMs(written.tempoMap, first.tick, written.ppq) + LISTEN_AFTER_MS, () => this.openGaps());
  }

  protected override stopListening(keep?: number): void {
    this.heardGap?.remove();
    this.heardGap = null;
    this.hearAgain?.remove();
    this.hearAgain = null;
    this.sounding = new Set();
    super.stopListening(keep);
  }

  private openGaps(): void {
    if (this.open || this.phase !== 'find') return;
    this.open = true;
    this.showGaps();
    this.redraw();
  }

  /** A key for the gap asked now, heard alone and not the round over it: the right one writes its note back; a wrong one stands in it, and its bars sound again. */
  private answered(event: NoteJudged, state: PlayState): void {
    this.reminded = 0;
    this.session?.feedback(event, state);
    if (event.verdict === 'correct') {
      this.put += 1;
      this.stopListening(event.midi);
      this.remind();
      return;
    }
    const { missing, fallen } = this.round, before = mendCounts(missing.length, this.missed.size);
    this.missed.add(this.put);
    if (before && !mendCounts(missing.length, this.missed.size)) this.keep(afterMiss(this.progress));
    if (fallen.some((s) => spellingToMidi(s) === event.midi)) this.wrongKeys.add(event.midi);
    this.lit = true;
    this.stopListening(event.midi);
    this.hearAgain = this.listenSoon(LISTEN_AFTER_MS * 2, () => this.hearGap());
  }

  /** The bar of the gap asked now, with the one before it for the ear to start from. */
  private hearGap(): void {
    const { written, missing } = this.round;
    const { bar } = written.notes[missing[this.put]!]!, from = Math.max(0, bar - 1);
    this.soundsFrom = written.bars[from]!.startTick;
    this.playOut(sliceChart(written, from, bar), () => this.remind());
  }

  /** The gap asked now sounds again if no key comes, a few times. */
  private remind(): void {
    if (this.reminded >= REMIND.times || this.put >= this.round.missing.length) return;
    this.hearAgain?.remove();
    this.hearAgain = this.listenSoon(REMIND.afterMs, () => { this.reminded += 1; this.hearGap(); });
  }

  /** Every note is back: their bars are played, at once so a quick student's next key is judged; not inside the judge's own call. */
  private mended(): void {
    this.time.delayedCall(0, () => { if (this.phase === 'find' && this.put === this.round.missing.length) this.startBars(); });
  }

  override update(): void {
    const lit = this.phase === 'find' && this.lit ? this.listenAlong?.changed() : undefined;
    if (!lit) return;
    // what sounds may be some of the bars only: each note by its moment in the round
    const at = new Set(lit.map((i) => this.soundingNote(i)).filter((i) => i >= 0).map((i) => this.place[i]!));
    this.sounding = new Set([...at].filter((i) => i >= this.put && i < this.round.missing.length));
    const standing = [...at].filter((i) => !this.sounding.has(i));
    this.session?.staffView?.setCursor(standing.length > 0 ? standing : null);
    for (const slot of this.slots) slot.lit.setVisible(this.sounding.has(slot.note));
  }

  /** The note of `written` that the `i`th of what sounds is. */
  private soundingNote(i: number): number {
    const { written } = this.round;
    return i + written.notes.findIndex((n) => n.tick >= this.soundsFrom);
  }

  protected get playBars(): Bars {
    return this.round.play;
  }

  protected outcome(): { counted: boolean; asked: string } {
    return { counted: mendCounts(this.round.missing.length, this.missed.size), asked: this.round.gap };
  }

  protected afterRound(progress: RowProgress<MendStep>, counted: boolean, asked: string): RowProgress<MendStep> {
    return afterMendRound(progress, this.round.step, counted, asked);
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
    const box = this.again ? this.placeBox(this.playBars) : null;
    if (box) layer.add(new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, slipMark('again', MARK), new Map(), this.root.scaleX).setName('mendMark:again'));
  }

  /** The empty places, the one asked now in blue with its `?` once a key counts. */
  private drawSlots(layer: Phaser.GameObjects.Container): void {
    const { layout } = this.session!, { scale } = this.px;
    this.slots = [];
    if (!layout) return;
    for (const slot of gapSlots(layout, this.missingNow)) {
      const next = slot.note === this.put && this.open;
      const x = slot.x / scale, y = STAFF_TOP + slot.y / scale, w = slot.w / scale, h = slot.h / scale;
      const lit = new SharpImage(this, x, y, gapSlot(w, h, { next, lit: true }), new Map(), this.root.scaleX).setAlpha(0.5).setVisible(this.sounding.has(slot.note));
      layer.add([lit, new SharpImage(this, x, y, gapSlot(w, h, { next, lit: false }), new Map(), this.root.scaleX).setName(`gap:${slot.note}${next ? ':next' : ''}`)]);
      if (next) layer.add(new SharpImage(this, x + (w - MARK) / 2, Math.max(STAFF_TOP + SHEET_EDGE, y - MARK - 1), slipMark('ask', MARK), new Map(), this.root.scaleX).setName('mendMark:ask'));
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
    const positions = fallen.map((s) => staffPosition(s, written.tracks[0]!.clef));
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
