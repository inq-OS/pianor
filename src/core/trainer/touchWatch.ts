/**
 * Touch over a whole piece (ft_1_60 slice 2): the keys of a pass and the judge's events in, each chart note's touch out. A
 * right note's press is the last press of its key before the judge matched it, its release the next release of that key (a
 * key pressed again with no release between closes it). A note's slot runs from its step's first press to the first press of
 * the step where it ends (a chord's keys and both hands share the step), so a half note under quarters is judged against
 * its own length; a note that ends on a rest or at the piece's end gets its written beats at the pass's usual time per beat.
 * A tied note is judged once, over its whole chain. The bands and guards are `touch.ts`'s. Pure: no DOM, no engine.
 */
import type { Chart } from '../chart/schema.ts';
import { tiedEnds, tieLinks } from '../chart/ties.ts';
import type { JudgeEvent, NoteEvent } from '../judge/types.ts';
import { TOUCH_RULES, judgeTouch, type NoteTouch, type Touch, type TouchRules } from './touch.ts';

/** One chart note as played: its key's press and release (null while down). */
export interface PlayedKey {
  pressMs: number;
  releaseMs: number | null;
}

/** The keys of one pass and the notes they were judged right for. */
export class TouchWatch {
  /** Per chart note, its key as played; null until the judge matched it. */
  private readonly played: (PlayedKey | null)[];
  /** Per key, its last press and release (null while down). */
  private readonly keys = new Map<number, { onMs: number; offMs: number | null }>();
  /** Per key, the chart notes its last press was matched to, until its release: several when a short piano's key plays more. */
  private readonly down = new Map<number, number[]>();
  /** When each wrong key went down, in time order. */
  private readonly wrongs: number[] = [];
  private over = false;

  /** `keyOf`: the key a note is played on, another than its own on a short piano (ft_1_89 rule 7). */
  constructor(readonly chart: Chart, private readonly keyOf: (midi: number) => number = (midi) => midi) {
    this.played = chart.notes.map(() => null);
  }

  /** A key event of the pass, before the judge hears it. Returns whether a note's hold became known. */
  key(event: NoteEvent): boolean {
    const release = event.kind === 'off' || event.velocity === 0;
    const notes = this.down.get(event.midi);
    if (release) {
      const k = this.keys.get(event.midi);
      if (k && k.offMs === null) k.offMs = event.timeMs;
      this.down.delete(event.midi);
      return this.release(notes, event.timeMs);
    }
    // a key's last press only: the judge reports a right note at once, before the key can be pressed again
    this.keys.set(event.midi, { onMs: event.timeMs, offMs: null });
    // a key pressed again with no release between (a lost note-off): its note was held until now
    this.down.delete(event.midi);
    return this.release(notes, event.timeMs);
  }

  /** The notes a key was matched to end now. Returns whether one was still held. */
  private release(notes: readonly number[] | undefined, timeMs: number): boolean {
    const held = notes?.filter((i) => this.played[i]!.releaseMs === null) ?? [];
    for (const i of held) this.played[i]!.releaseMs = timeMs;
    return held.length > 0;
  }

  /** The key pressed for a note the judge tells of. */
  private pressedFor(midi: number): number {
    const key = this.keyOf(midi);
    return this.keys.has(key) ? key : midi;
  }

  /** The judge's events: a right note takes its key's last press (and its release, when the judge came after it). */
  judged(events: readonly JudgeEvent[]): void {
    for (const e of events) {
      if (e.type === 'PieceCompleted') this.over = true;
      if (e.type === 'NoteJudged' && e.verdict === 'wrong') {
        const at = this.keys.get(this.pressedFor(e.midi))?.onMs;
        if (at !== undefined && at !== this.wrongs.at(-1)) this.wrongs.push(at);
      }
      if (e.type !== 'NoteJudged' || e.verdict !== 'correct' || this.played[e.noteIndex]) continue;
      const key = this.pressedFor(e.midi);
      const k = this.keys.get(key);
      if (!k) continue;
      this.played[e.noteIndex] = { pressMs: k.onMs, releaseMs: k.offMs };
      if (k.offMs === null) this.down.set(key, [...(this.down.get(key) ?? []), e.noteIndex]);
    }
  }

  get done(): boolean {
    return this.over;
  }

  /** Every chart note's touch against `asked` (one touch, or one per chart note; null: that note is not asked). */
  touches(asked: Touch | readonly (Touch | null)[], rules: TouchRules = TOUCH_RULES): (NoteTouch | null)[] {
    return pieceTouches(this.chart, this.played, asked, this.over, rules, this.wrongs);
  }

  /** The pass's usual time per beat so far (ms); null before it is known. */
  get paceMs(): number | null {
    return pieceFrame(this.chart, this.played, TOUCH_RULES).usual;
  }

  /** The live fill of the notes whose keys are down now (`pieceLive`). */
  live(nowMs: number, beatMs: number | null = null): Map<number, number> {
    return this.over ? new Map<number, number>() : pieceLive(this.chart, this.played, nowMs, beatMs);
  }
}

/** The pass's usual time per beat (ms): the median of the slots per written beat whose end step was played; null with none. */
function usualBeatMs(slots: readonly { ms: number; beats: number }[], rules: TouchRules): number | null {
  const perBeat = slots.filter((s) => s.ms > rules.slipMs && s.beats > 0).map((s) => s.ms / s.beats).sort((a, b) => a - b);
  if (perBeat.length === 0) return null;
  const mid = Math.floor(perBeat.length / 2);
  return perBeat.length % 2 === 1 ? perBeat[mid]! : (perBeat[mid - 1]! + perBeat[mid]!) / 2;
}

/** What a pass's notes are judged against: the steps' first presses, each note's end tick and the usual time per beat. */
function pieceFrame(chart: Chart, played: readonly (PlayedKey | null)[], rules: TouchRules) {
  // only the played tracks make steps, as the judge's (`buildSteps`); an accompaniment's notes are never pressed
  const playTracks = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  const links = tieLinks(chart, playTracks);
  // the first press of every step (onset tick), and which ticks are a step's
  const stepPress = new Map<number, number>();
  const onsets = new Set<number>();
  /** Whether the judge waits for a press of this note: on a played track, and not tied over from an earlier one. */
  const awaited = (i: number) => !links.continuations.has(i) && playTracks.has(chart.notes[i]!.track);
  chart.notes.forEach((n, i) => {
    if (!awaited(i)) return;
    onsets.add(n.tick);
    const p = played[i];
    if (p) stepPress.set(n.tick, Math.min(stepPress.get(n.tick) ?? Infinity, p.pressMs));
  });
  const ends = tiedEnds(chart, links);
  const slots: { ms: number; beats: number }[] = [];
  chart.notes.forEach((n, i) => {
    const start = stepPress.get(n.tick);
    const end = stepPress.get(ends[i]!);
    if (start !== undefined && end !== undefined && !links.continuations.has(i)) slots.push({ ms: end - start, beats: (ends[i]! - n.tick) / chart.ppq });
  });
  const usual = usualBeatMs(slots, rules);
  return { links, stepPress, onsets, ends, usual, awaited };
}

/**
 * Each chart note's touch: null while not played or not known yet, `paused` for a pause to read or a slip. `done`: the pass
 * is over, so a note whose end step was never played is judged on the usual time per beat. `wrongs`: when wrong keys went
 * down; one pressed for the step where a note ends, every key before it found, counts as `judgeTouch` says.
 */
export function pieceTouches(chart: Chart, played: readonly (PlayedKey | null)[], asked: Touch | readonly (Touch | null)[], done: boolean, rules: TouchRules = TOUCH_RULES, wrongs: readonly number[] = []): (NoteTouch | null)[] {
  const { links, stepPress, onsets, ends, usual, awaited } = pieceFrame(chart, played, rules);
  return chart.notes.map((n, i) => {
    const p = played[i];
    const want = typeof asked === 'string' ? asked : asked[i] ?? null;
    if (!p || want === null || links.continuations.has(i)) return null;
    const beats = (ends[i]! - n.tick) / chart.ppq;
    const start = stepPress.get(n.tick)!;
    const endPress = stepPress.get(ends[i]!);
    const endIsStep = onsets.has(ends[i]!);
    let slot: number;
    if (endPress !== undefined) slot = endPress - start;
    else if ((!endIsStep || done) && usual !== null) slot = usual * beats;
    else return null;
    if (endPress !== undefined && slot <= rules.slipMs) return { kind: 'paused' };
    // still down when the next step came: an overlap; else not known yet
    if (p.releaseMs === null && endPress === undefined) return null;
    // the hold runs from the step's first press, as the slot does: a touch is when the key comes up within its step's
    // slot, so a chord key pressed a little late is judged by its release, not by its own shorter hold
    const held = p.releaseMs === null ? null : p.releaseMs - start;
    let wrong: number | undefined;
    if (endPress !== undefined && wrongs.length > 0) {
      // every key of the note's own step and of the steps under it comes first: a wrong key while one of them is still
      // looked for (or was never found) is not the one after this note
      let from = -Infinity;
      chart.notes.forEach((m, j) => {
        if (m.tick < n.tick || m.tick >= ends[i]! || !awaited(j)) return;
        // a key written in both hands at once is judged for one of its notes only
        const found = played[j] ?? played.find((q, k) => q !== null && chart.notes[k]!.tick === m.tick && chart.notes[k]!.midi === m.midi);
        from = Math.max(from, found?.pressMs ?? Infinity);
      });
      wrong = wrongs.find((ms) => ms > from + rules.slipMs && ms < endPress);
    }
    return judgeTouch(want, held, slot, wrong === undefined ? null : wrong - start, endPress !== undefined && usual !== null ? rules.pauseFactor * usual * beats : Infinity, rules);
  });
}

/**
 * While keys are down, how far each one's note is through its expected slot (ft_1_60 rule 7, the live fill): from its
 * step's first press to now, over its written beats at `beatMs` (the click's beat) or else the pass's usual time per beat.
 * Only a note whose end step is not pressed yet; none before the usual time per beat is known (the first notes).
 */
export function pieceLive(chart: Chart, played: readonly (PlayedKey | null)[], nowMs: number, beatMs: number | null = null, rules: TouchRules = TOUCH_RULES): Map<number, number> {
  const { links, stepPress, ends, usual } = pieceFrame(chart, played, rules);
  const out = new Map<number, number>();
  const beat = beatMs ?? usual;
  if (beat === null || beat <= 0) return out;
  chart.notes.forEach((n, i) => {
    const p = played[i];
    if (!p || p.releaseMs !== null || links.continuations.has(i) || stepPress.has(ends[i]!)) return;
    const start = stepPress.get(n.tick);
    if (start === undefined) return;
    out.set(i, Math.max(0, (nowMs - start) / (beat * ((ends[i]! - n.tick) / chart.ppq))));
  });
  return out;
}

