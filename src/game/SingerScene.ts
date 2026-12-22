import type { NoteJudged, PlayState } from '../core/judge';
import { DEFAULT_DURATION_HELP } from '../core/layout/durationHelp';
import { gapSlots } from '../core/layout/gapSlots';
import { voiceBands } from '../core/layout/voiceBand';
import { gapCharts } from '../core/learn/gaps';
import { afterMiss, rowShown, stepNow } from '../core/learn/rowQuest';
import { afterSingerRound, moveMiss, nextSingerRound, outOfVoice, roundKey, singerCounts, singerPage, SINGER_OPEN, SINGER_RULES, type ChosenRound, type SingerStep, type SingerTune } from '../core/singer';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { watchKeyBash } from './practice/bashDoor';
import { ListenAlong } from './practice/ListenAlong';
import { PlaySession } from './practice/PlaySession';
import { LISTEN_AFTER_MS, MARK, SHEET_EDGE, STAFF_TOP } from './quests/FourBarsScene';
import { startScene } from './scenes';
import { ICONS } from './ui/pixel/iconArt';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { gapSlot } from './ui/sharp/gapShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { missMark, singerFace, type MissMark, type SingerFace } from './ui/sharp/singerShapes';
import { slipMark, slipRow } from './ui/sharp/slipShapes';

/** The count's line, and a tick of its row, in art pixels. */
const COUNT_Y = 4;
const TICK = 7;
/** The singer's face by a line, and its gap over the staff, in art pixels. */
const FACE = 15;
const FACE_GAP = 2;
/** How far the clef reaches over its staff, in staff spaces: the face stands over it, clear of the notes. */
const CLEF_TOP = 1.7;
const PURPLE = PALETTE[C.purple]!;
const BAND = { fill: 0.22, edge: 0.8 } as const;
/** A written note the voice does not reach. */
const OUT_OF_VOICE = 0x9a9aa6;
/** The line that can be sung sounds once the last note was heard; after a round any key brings the next one, once the singer was heard to begin, so no stray key cuts it off (ms). */
const SING_AFTER_MS = 900;
const NEXT_AFTER_MS = 4000;
/** With no key for so long the written line sounds again by itself, so the hands stay on the piano; this often, then it is quiet (ms, times). */
const REMIND = { afterMs: 8000, times: 2 } as const;
/** The widest step of a scale, in semitones: a key farther off gets the long arrow. */
const A_STEP = 2;
const STEP_CELL = { w: 16, h: 16 };

/**
 * The singer (ft_1_72), the sore throat of the ailments: four bars of a tune the student knows stand over the same bars where the
 * voice can sing them today, with notes missing there. A violet band over both lines shows the keys the voice reaches. The student
 * plays the missing notes; each right key writes its note; at the end the singer's line sounds whole. The rules are in
 * `core/singer/`; this scene draws and forwards.
 */
export class SingerScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override autoPlayHere = true;

  private round!: ChosenRound;
  private step!: SingerStep;
  /** The step the student picked on the strip, until its row clears it; null: the first not cleared. */
  private picked: SingerStep | null = null;
  private page!: ReturnType<typeof singerPage>;
  /** Where each note of the page stands in the staff's own order, the missing ones first (`gapCharts`). */
  private place: readonly number[] = [];
  private session: PlaySession | null = null;
  private listenAlong: ListenAlong | null = null;
  private phase: 'play' | 'over' = 'play';
  /** How many of the missing notes are back, which had a wrong key first, and what the last wrong key missed. */
  private put = 0;
  private missed = new Set<number>();
  private miss: MissMark | null = null;
  /** The right keys of the round, for its pay. */
  private line: { notes: number[]; ms: number[]; misses: number } = { notes: [], ms: [], misses: 0 };
  /** What sounds now: the written line, or the singer's. */
  private sounds: 'written' | 'singer' = 'written';
  private ended: { row: number; xp: number } | null = null;
  private overAtMs = 0;
  private rounds = 0;
  /** The written line sounds again unless a key comes first, and how often it has since the last one. */
  private hearAgain: Phaser.Time.TimerEvent | null = null;
  private reminded = 0;
  private tunes: SingerTune[] = [];

  constructor() {
    super('singer');
  }

  override create(): void {
    const { keyboard, pieces, profiles } = contextOf(this);
    this.picked = null;
    this.tunes = pieces.list().map((p) => ({ chart: p.chart, level: p.level, learned: profiles.learningRecords[p.chart.id]?.learnedAt !== undefined }));
    if (!this.newRound()) {
      this.leave();
      return;
    }
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave());
    const unsubscribe = keyboard.onNote((event) => {
      if (event.kind !== 'on' || event.velocity === 0 || !this.scene.isActive()) return;
      if (this.phase === 'over' && performance.now() - this.overAtMs >= NEXT_AFTER_MS) this.next();
    });
    this.events.once('shutdown', () => {
      unsubscribe();
      this.listenAlong?.stop();
      this.listenAlong = null;
      this.session?.destroy();
      this.session = null;
    });
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  /** The next round of the step now; false when no tune serves any step (a build with no pieces). */
  private newRound(): boolean {
    const { profiles } = contextOf(this), progress = profiles.singerProgress;
    this.rounds += 1;
    const now = this.picked ?? SINGER_OPEN.find((s) => s.id === stepNow(SINGER_OPEN.map((o) => o.id), progress))!;
    const who = { level: profiles.progress.level.level, inHand: profiles.chosenInHand ?? null, last: progress.last };
    for (const step of [now, ...SINGER_OPEN.filter((s) => s !== now)]) {
      const round = nextSingerRound(this.tunes, who, step, `${Date.now().toString(36)}-${this.rounds}`);
      if (!round) continue;
      this.step = step;
      this.start(round);
      return true;
    }
    return false;
  }

  private start(round: ChosenRound): void {
    this.listenAlong?.stop();
    this.round = round;
    this.page = singerPage(round);
    this.phase = 'play';
    this.put = 0;
    this.missed = new Set();
    this.miss = null;
    this.line = { notes: [], ms: [], misses: 0 };
    this.ended = null;
    const { judged, shown, place } = gapCharts(this.page.chart, this.page.asked);
    this.place = place;
    this.session?.destroy();
    this.session = new PlaySession(this, {
      chart: judged, section: { whole: shown, first: 0 }, shown: { chart: shown, faint: [] }, gaps: true,
      hints: { noteNames: false, fingers: false },
      keyboard: contextOf(this).keyboard,
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: { onJudged: (event, state) => this.answered(event, state), onCompleted: () => this.finish() },
    });
    this.reminded = 0;
    // the tune as it is written sounds first, so what is moved is a tune and not keys; a key ends it
    this.hearSoon(LISTEN_AFTER_MS);
  }

  /** The written line sounds after a moment, unless a key comes first. */
  private hearSoon(afterMs: number): void {
    this.hearAgain?.remove();
    this.hearAgain = this.time.delayedCall(afterMs, () => { if (this.phase === 'play' && !this.listenAlong?.isPlaying) this.playLine('written'); });
  }

  /** Nothing sounds and no key comes: the written line again, a few times. */
  private remind(): void {
    if (this.phase !== 'play' || this.reminded >= REMIND.times) return;
    this.reminded += 1;
    this.hearSoon(REMIND.afterMs);
  }

  /** A key for the note asked now: the right one writes it; a wrong one stands in its place with the sign of what it missed. */
  private answered(event: NoteJudged, state: PlayState): void {
    this.session?.feedback(event, state);
    const { round, line } = this, asked = round.asked[this.put]!;
    if (event.verdict === 'correct') {
      this.put += 1;
      this.miss = null;
      line.notes.push(event.midi);
      line.ms.push(event.timeMs);
    } else {
      const { profiles } = contextOf(this), before = singerCounts(round.asked, this.missed);
      this.missed.add(asked);
      line.misses += 1;
      this.miss = this.missOf(asked, event.midi);
      // the round will not count: leaving it now does not save the row
      if (before && !singerCounts(round.asked, this.missed)) void profiles.saveSinger(afterMiss(profiles.singerProgress));
    }
    this.stopSound(event.midi);
    this.reminded = 0;
    this.remind();
  }

  private missOf(index: number, played: number): MissMark | null {
    const { written, moved, home } = this.round;
    const miss = moveMiss(written, moved, index, played), note = moved.notes[index]!;
    if (miss === null) return null;
    if (miss === 'sign') return { miss, alter: note.spelling.alter };
    return { miss, up: miss === 'old-place' ? home.semitones > 0 : note.midi > played, far: Math.abs(note.midi - played) > A_STEP };
  }

  /** Every note is there: the round is counted, kept and paid, and the singer sings. */
  private finish(): void {
    const { profiles } = contextOf(this), { round, step, line } = this;
    const progress = profiles.singerProgress, counted = singerCounts(round.asked, this.missed);
    const next = afterSingerRound(progress, step.id, counted, roundKey(round));
    // a step picked by hand is played until its row is whole, then the next one not cleared comes
    if (counted && next.row === 0) this.picked = null;
    void profiles.saveSinger(next);
    this.ended = { row: rowShown(progress, counted), xp: profiles.linePay()(`singer:${roundKey(round)}`, line) };
    this.phase = 'over';
    this.overAtMs = performance.now();
    this.session?.stop();
    this.redraw();
    this.time.delayedCall(SING_AFTER_MS, () => { if (this.phase === 'over' && this.round === round) this.playLine('singer'); });
  }

  private next(): void {
    if (this.newRound()) this.redraw();
    else this.leave();
  }

  /** The written line, or the singer's own, from its first bar. */
  private playLine(which: 'written' | 'singer'): void {
    const { piano, clock } = contextOf(this).audio;
    const chart = which === 'written' ? this.round.written : this.round.moved;
    this.sounds = which;
    this.hearAgain?.remove();
    this.listenAlong ??= new ListenAlong(piano, clock);
    this.listenAlong.start(chart, 100, () => { this.stopSound(); this.remind(); });
    this.redraw();
  }

  /** Silence what sounds, but for the key `keep` the student has just struck. */
  private stopSound(keep?: number): void {
    this.listenAlong?.stop(keep);
    this.redraw();
  }

  /** The notes light up on their own line as they sound. */
  override update(): void {
    const lit = this.listenAlong?.changed();
    if (!lit) return;
    const from = this.sounds === 'written' ? 0 : this.page.movedFrom;
    this.session?.staffView?.setCursor(lit.length > 0 ? lit.map((i) => this.place[from + i]!) : null);
  }

  /** The missing notes still to play, by their index on the staff. */
  private get missing(): number[] {
    return this.round.asked.map((_, i) => i).slice(this.put);
  }

  protected draw(): void {
    this.sky();
    const { session } = this;
    if (!session) return;
    this.drawCount();
    const { scale } = this.px;
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels } = contextOf(this).profiles;
    // the two lines stand one over the other, bar under bar
    session.drawStaff({ top: this.mainTop + STAFF_TOP * scale, width: this.scale.width, height: Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale) }, {
      staffSettings: { lines: 'all', barsPerLine: 4 }, staffGap, noteNaming, barNumberSettings, chordLabels,
      // a helper drawn where a note is missing would tell it
      durationHelp: this.missing.length > 0 ? DEFAULT_DURATION_HELP : durationHelp,
    });
    const view = session.staffView;
    view?.setHidden(this.missing);
    view?.setCursor(null);
    view?.setInks(new Map(outOfVoice(this.round.written.notes, this.round.voice).map((i) => [this.place[i]!, OUT_OF_VOICE])));
    this.listenAlong?.relight();
    this.drawMarks(this.overStaff().setName('singerMarks'));
  }

  /** The step, the row toward clearing it, and after a round its XP. */
  private drawCount(): void {
    const { width } = this.px;
    const step = this.markLine(width / 2 - 24, COUNT_Y, [TOOL_ICONS.steps, displayText(t('sight.count', { n: SINGER_OPEN.indexOf(this.step) + 1, of: SINGER_OPEN.length }))], C.white);
    const row = slipRow(this.ended?.row ?? contextOf(this).profiles.singerProgress.row, SINGER_RULES.row, TICK);
    const x = step.x + step.width + 6;
    this.root.add(new SharpImage(this, x, COUNT_Y, row, new Map(), this.root.scaleX).setName('questRow'));
    if (this.ended && this.ended.xp > 0) this.markLine(x + row.width + 24, COUNT_Y, [displayText(t('sight.xp', { xp: this.ended.xp }))], C.white);
  }

  /** The voice's band and the singer's face on both lines, the empty places, and over the one asked now its `?` or what the last key missed. */
  private drawMarks(layer: Phaser.GameObjects.Container): void {
    const { layout } = this.session!, { scale } = this.px;
    if (!layout) return;
    const image = (x: number, y: number, icon: ConstructorParameters<typeof SharpImage>[3], name: string) => layer.add(new SharpImage(this, x, y, icon, new Map(), this.root.scaleX).setName(name));
    const bands = this.add.graphics();
    layer.add(bands);
    for (const band of voiceBands(layout, this.page.chart, this.round.voice)) {
      const x = band.x / scale, y = STAFF_TOP + band.y / scale, w = band.w / scale, h = band.h / scale;
      bands.fillStyle(PURPLE, BAND.fill).fillRect(x, y, w, h);
      bands.lineStyle(0.5, PURPLE, BAND.edge).lineBetween(x, y, x + w, y).lineBetween(x, y + h, x + w, y + h);
      const face: SingerFace = band.system === 0 ? 'hoarse' : this.phase === 'play' ? 'waiting' : 'singing';
      const { topLineY } = layout.systems[band.system]!;
      image(Math.min(...layout.staffLines.map((l) => l.x1)) / scale, Math.max(STAFF_TOP + SHEET_EDGE, STAFF_TOP + (topLineY - CLEF_TOP * layout.staffSpace) / scale - FACE - FACE_GAP), singerFace(face, FACE), `singerFace:${face}`);
    }
    for (const slot of gapSlots(layout, this.missing)) {
      const next = slot.note === this.put;
      const x = slot.x / scale, y = STAFF_TOP + slot.y / scale, w = slot.w / scale, h = slot.h / scale;
      image(x, y, gapSlot(w, h, { next, lit: false }), `gap:${slot.note}${next ? ':next' : ''}`);
      if (next) image(x + (w - MARK) / 2, y - MARK - 1, this.miss ? missMark(this.miss, MARK) : slipMark('ask', MARK), `singerMark:${this.miss?.miss ?? 'ask'}`);
    }
  }

  protected override stripActions(): ToolbarItem[] {
    const listening = this.listenAlong?.isPlaying === true, over = this.phase === 'over';
    const now = SINGER_OPEN.indexOf(this.step) + 1;
    const pick = (step: SingerStep) => {
      const { profiles } = contextOf(this);
      // another step's rounds make a row of their own
      if (step !== this.step) void profiles.saveSinger(afterMiss(profiles.singerProgress));
      this.picked = step;
      this.next();
    };
    const steps: ToolbarItem = {
      label: displayText(t('singer.stepTip')), value: String(now), icon: TOOL_ICONS.steps, tooltip: t('singer.stepTip'), onClick: () => undefined, wheel: false,
      menu: { items: () => SINGER_OPEN.map((step, i) => ({ label: String(i + 1), active: step === this.step, tooltip: t('singer.stepTip'), onPick: () => pick(step) })), cell: STEP_CELL, columns: SINGER_OPEN.length },
    };
    const label = t(listening ? 'slip.stop' : over ? 'singer.sing' : 'singer.listen');
    const listen: ToolbarItem = { label: displayText(label), icon: listening ? TOOL_ICONS.stop : ICONS.ear, iconOnly: true, tooltip: label, onClick: () => (listening ? this.stopSound() : this.playLine(over ? 'singer' : 'written')) };
    const next: ToolbarItem = { label: displayText(t('slip.next')), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('slip.next'), disabled: !over, main: true, onClick: () => this.next() };
    return [steps, listen, next];
  }

  private leave(): void {
    startScene(this, 'profile');
  }
}
