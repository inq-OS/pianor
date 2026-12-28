import { type Chart, heardMs, msToTick } from '../chart';
import type { BarCompleted, CorrectNoteJudged, JudgeEvent, NoteMissed, WrongNoteJudged } from '../judge';
import { wholePercent, type DayString } from '../contracts';
import { keepColdBars } from './coldBars';
import { droppedDays } from './practiceDays';
import { droppedMs } from './practiceTime';
import { barRuns, summarize } from './playRuns';
import { MAX_BAR_PLAYS_PER_PIECE, MAX_PLAY_SUMMARIES_PER_PIECE, type BarMiss, type BarPlay, type BarReasons, type HandBar, type PlaySummary, type PracticeLog } from './practiceLog';

/** What a play is, for the bar plays it makes (core_10). */
export interface BarPlayInfo {
  /** When the bars were finished (ISO 8601). */
  at: string;
  pieceId: string;
  mode: 'wait' | 'tempo';
  /** The speed as a percent of the written tempo. */
  tempoPercent: number;
  /** null for a whole-piece play; for a section play its first and last bar of the piece (0-based, inclusive). */
  section: { first: number; last: number } | null;
}

/** A note that was not right the first time: a late correct press, or a note that ran out of time (Tempo mode). */
type MissEvent = (CorrectNoteJudged & { firstTry: false }) | NoteMissed;
/** Every note's end in a play: pressed right (first try or later), or run out of time (Tempo mode). */
type NoteEvent = CorrectNoteJudged | NoteMissed;

/**
 * One `BarPlay` per `BarCompleted` event (core_10). Pure.
 *
 * `events` may be everything of the play so far or any chunk of it, as long as the chunk starts after the last bar it
 * records: the note events of a bar come before its `BarCompleted`, and a chunk that begins with them works. Each bar
 * takes the notes of its own bar number only; note events of bars already completed are dropped as they go by.
 *
 * `chart` is the chart that was played (the section chart for a section), so its bar numbers are the event bars and a note's
 * tick in the bar is `note.tick` minus the start of its bar. Misses are read from the chart by `noteIndex`.
 */
export function barPlaysFromEvents(events: readonly JudgeEvent[], chart: Chart, info: BarPlayInfo): BarPlay[] {
  const plays: BarPlay[] = [];
  let pending: NoteEvent[] = [];
  let wrongs: WrongNoteJudged[] = [];
  const tries = triesOf(events, chart, info.mode);

  for (const event of events) {
    if (event.type === 'NoteMissed' || (event.type === 'NoteJudged' && event.verdict === 'correct')) {
      pending.push(event);
    } else if (event.type === 'NoteJudged') {
      wrongs.push(event);
    } else if (event.type === 'BarCompleted') {
      const reasons = reasonsOf(wrongs, event.result.bar);
      plays.push({ ...barPlayOf(event, pending, tries, chart, info), ...(reasons ? { reasons } : {}) });
      // Notes of this bar and of earlier bars are used up; the rest belong to later bars.
      pending = pending.filter((note) => note.bar > event.result.bar);
      wrongs = wrongs.filter((wrong) => wrong.bar > event.result.bar);
    }
  }
  return plays;
}

/** The wrong keys of bar `bar` (of the played chart) by their reason (core_14 slice 2); undefined with none. */
export function reasonsOf(wrongs: readonly WrongNoteJudged[], bar: number): BarReasons | undefined {
  const counts: { -readonly [K in keyof BarReasons]: number } = {};
  for (const w of wrongs) if (w.bar === bar) counts[w.reason] = (counts[w.reason] ?? 0) + 1;
  return Object.keys(counts).length > 0 ? counts : undefined;
}

/**
 * When the student first tried each note with a wrong key, by the judged end of that note: the rhythm error of the first wrong
 * key pressed for it before it was played or ran out of time. The press that then puts the note right says how fast a slip is
 * mended, not how steady the rhythm is (core_12.AC2). Wait mode measures a step once, by its first key: after a wrong one no
 * other note of the step has a time (null).
 */
function triesOf(events: readonly JudgeEvent[], chart: Chart, mode: BarPlayInfo['mode']): ReadonlyMap<NoteEvent, number | null> {
  const tries = new Map<NoteEvent, number | null>();
  let step = -1;
  let tried = false;
  const open = new Map<number, number>();
  for (const e of events) {
    if (e.type !== 'NoteJudged' && e.type !== 'NoteMissed') continue;
    if (e.stepIndex !== step) {
      step = e.stepIndex;
      tried = false;
      open.clear();
    }
    if (e.type === 'NoteJudged' && e.verdict === 'wrong') {
      if (e.intervalErrorMs === undefined || open.has(e.expectedMidi)) continue;
      open.set(e.expectedMidi, e.intervalErrorMs);
      tried = true;
      continue;
    }
    const midi = chart.notes[e.noteIndex]?.midi ?? -1;
    const errorMs = open.get(midi);
    if (errorMs !== undefined) tries.set(e, errorMs);
    else if (tried && mode === 'wait') tries.set(e, null);
    open.delete(midi);
  }
  return tries;
}

const isMiss = (e: NoteEvent): e is MissEvent => e.type === 'NoteMissed' || !e.firstTry;

/** A gap this far off its written length is a pause (the student was away), no rhythm to measure. */
const PAUSE_MS = 60_000;

/**
 * The bar's notes per hand (core_12.AC2), by the hand of each note's track. In Tempo mode also the notes on time and the
 * onset deviation of every note pressed in time, turned from played milliseconds into ticks at the written tempo (the
 * played clock runs at `tempoPercent`), rounded to whole ticks. In Wait mode the interval error of each step's first key. A
 * note first tried with a wrong key is timed by that press (`tries`), also when it was never put right.
 */
function handsOf(notes: readonly NoteEvent[], tries: ReadonlyMap<NoteEvent, number | null>, chart: Chart, info: BarPlayInfo): NonNullable<BarPlay['hands']> {
  const hands: { LH?: HandBar; RH?: HandBar } = {};
  const speed = info.tempoPercent / 100;
  const seen = new Set<number>();
  for (const e of notes) {
    // One end per note: a second event for the same note (none is expected) is not counted twice.
    if (seen.has(e.noteIndex)) continue;
    seen.add(e.noteIndex);
    const note = chart.notes[e.noteIndex];
    const hand = chart.tracks.find((t) => t.id === note?.track)?.hand;
    if (note === undefined || hand === undefined || hand === null) continue;
    const h = hands[hand] ?? (info.mode === 'tempo' ? { notes: 0, firstTry: 0, onTime: 0, onsets: { n: 0, sum: 0, sumSq: 0 } } : { notes: 0, firstTry: 0 });
    const timing = e.type === 'NoteJudged' ? e.timing : undefined;
    let onTime = h.onTime;
    let onsets = h.onsets;
    let intervals = h.intervals;
    const errorMs = tries.get(e) ?? timing?.errorMs;
    if (info.mode === 'tempo' && errorMs !== undefined && onsets !== undefined) {
      const at = heardMs(chart, note.tick);
      const ticks = Math.round(msToTick(chart.tempoMap, at + errorMs * speed, chart.ppq) - note.tick);
      onsets = { n: onsets.n + 1, sum: onsets.sum + ticks, sumSq: onsets.sumSq + ticks * ticks };
    }
    if (info.mode === 'tempo' && timing?.verdict === 'on-time') onTime = (onTime ?? 0) + 1;
    // Wait mode (d069.3): the judge's interval error of the step's first key, kept per hand in whole milliseconds
    const interval = tries.has(e) ? tries.get(e)! : e.type === 'NoteJudged' ? e.intervalErrorMs : null;
    if (info.mode === 'wait' && interval !== null && Math.abs(interval) <= PAUSE_MS) {
      const ms = Math.round(interval);
      const was = intervals ?? { n: 0, sum: 0, sumSq: 0 };
      intervals = { n: was.n + 1, sum: was.sum + ms, sumSq: was.sumSq + ms * ms };
    }
    hands[hand] = {
      notes: h.notes + 1,
      firstTry: h.firstTry + (isMiss(e) ? 0 : 1),
      ...(onTime !== undefined ? { onTime } : {}),
      ...(onsets !== undefined ? { onsets } : {}),
      ...(intervals !== undefined ? { intervals } : {}),
    };
  }
  return hands;
}

function barPlayOf(event: BarCompleted, pending: readonly NoteEvent[], tries: ReadonlyMap<NoteEvent, number | null>, chart: Chart, info: BarPlayInfo): BarPlay {
  const { result } = event;
  const local = result.bar;
  const start = chart.bars[local]?.startTick;
  if (start === undefined) throw new Error(`bar ${local} is not in the chart (${chart.bars.length} bars)`);

  const seen = new Set<string>();
  const misses: BarMiss[] = [];
  const inBar = pending.filter((e) => e.bar === local);
  for (const miss of inBar.filter(isMiss)) {
    const note = chart.notes[miss.noteIndex];
    if (!note) throw new Error(`note ${miss.noteIndex} is not in the chart`);
    const key = `${note.tick}|${note.track}|${note.midi}`;
    if (seen.has(key)) continue;
    seen.add(key);
    misses.push({ tick: note.tick - start, track: note.track, midi: note.midi });
  }

  return {
    at: info.at,
    pieceId: info.pieceId,
    bar: local + (info.section?.first ?? 0),
    notes: result.notes,
    firstTry: result.firstTryCorrect,
    timing: info.mode === 'tempo' && result.timing ? Math.round(result.timing.score) : null,
    mode: info.mode,
    tempoPercent: wholePercent(info.tempoPercent),
    section: info.section,
    misses,
    ...(info.mode === 'tempo' && result.timing?.holds ? { short: result.timing.holds.short } : {}),
    hands: handsOf(inBar, tries, chart, info),
  };
}

/**
 * The log with `plays` added at the end. Returns a new log and never changes the given one. Then each piece keeps only its
 * newest `MAX_BAR_PLAYS_PER_PIECE` plays (the oldest go first); the order of what is kept is unchanged. A run of bars that began
 * at the first bar and loses its first bar to the cap is kept as one play summary first (`wholePlays`, core_12), at most
 * `MAX_PLAY_SUMMARIES_PER_PIECE` per piece, so the evaluator never loses a whole play to the cap.
 * A bar's first play of a day is kept too (`coldBars`, core_22 rule 22), each day's practice time (`droppedMs`) and each piece's days (`droppedDays`); `dayOf` turns a play's time into the player's local day.
 */
export function appendBarPlays(log: PracticeLog, plays: readonly BarPlay[], dayOf: (iso: string) => DayString): PracticeLog {
  const all = [...log.bars, ...plays];
  // only the pieces just played can be over the cap: this runs after every bar, on a log of tens of thousands
  const over = new Map(plays.map((play) => [play.pieceId, -MAX_BAR_PLAYS_PER_PIECE]));
  for (const { pieceId } of all) {
    const count = over.get(pieceId);
    if (count !== undefined) over.set(pieceId, count + 1);
  }
  const dropped = [...over].filter(([, count]) => count > 0).map(([piece]) => piece);
  if (dropped.length === 0) return { ...log, bars: all };
  const gone = new Set(all.filter(({ pieceId }) => {
    const count = over.get(pieceId) ?? 0;
    if (count > 0) over.set(pieceId, count - 1);
    return count > 0;
  }));
  const summaries: PlaySummary[] = [];
  for (const piece of dropped) {
    for (const run of barRuns(all, piece)) {
      if (gone.has(run.bars[0]!) && run.bars[0]!.bar === 0) summaries.push(summarize(run));
    }
  }
  const bars = all.filter((play) => !gone.has(play));
  const coldBars = keepColdBars(log, [...gone], dayOf);
  const wholePlays = capSummaries([...(log.wholePlays ?? []), ...summaries]);
  return { bars, droppedMs: droppedMs(log, all, gone, dayOf), droppedDays: droppedDays(log, gone, dayOf), ...(coldBars.length > 0 ? { coldBars: [...coldBars] } : {}), ...(wholePlays.length > 0 || log.wholePlays ? { wholePlays } : {}) };
}

/** The newest `MAX_PLAY_SUMMARIES_PER_PIECE` summaries of each piece, in the order they were kept. */
function capSummaries(summaries: readonly PlaySummary[]): PlaySummary[] {
  const keptPerPiece = new Map<string, number>();
  const kept: PlaySummary[] = [];
  for (let i = summaries.length - 1; i >= 0; i--) {
    const s = summaries[i]!;
    const count = keptPerPiece.get(s.pieceId) ?? 0;
    if (count >= MAX_PLAY_SUMMARIES_PER_PIECE) continue;
    keptPerPiece.set(s.pieceId, count + 1);
    kept.push(s);
  }
  return kept.reverse();
}
