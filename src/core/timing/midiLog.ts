/**
 * The MIDI timing log (ft_Y_27 rule 1): every raw MIDI message the keyboard sends, with the time the browser stamped it, the
 * time our handler ran and its song time, beside what the judge made of each key (the awaited key, and in Tempo mode the
 * time it was due). Read later, it separates the system's steady delay from the player's own timing.
 *
 * Off by default (an admin setting). Off, `midi` costs one test of `on` and returns, like a print behind `#ifdef DEBUG`, and
 * no memory is taken. On, rows go into columns of typed arrays allocated once, a ring that never grows, so a message costs a
 * few stores and no allocation. The MIDI clock (0xF8, about 45 a second) and active sensing (0xFE) are counted, not kept
 * as rows: the spread of the clock's intervals is the USB and browser jitter on its own. Pure: the io layer passes the times.
 */
import type { JudgeEvent } from '../judge/types';

/** What a row is. */
export const ROW_KIND = { midi: 0, correct: 1, wrong: 2, missed: 3 } as const;
export type RowKind = (typeof ROW_KIND)[keyof typeof ROW_KIND];

/** How many rows the ring keeps: about 360 KB, a long session of play (a busy minute is a few hundred keys). */
export const MIDI_LOG_CAPACITY = 8192;

/** A MIDI clock interval longer than this means the clock stopped: the next interval starts a fresh run. */
export const CLOCK_GAP_MS = 100;

const MIDI_CLOCK = 0xf8;
/** Float columns of a row: stamp, handled, song, expected, bar. */
const TIME_COLUMNS = 5;
const ACTIVE_SENSING = 0xfe;

/**
 * One row. `b0`, `b1`, `b2` are the raw bytes of a MIDI row; on a judge row `b1` is the key played (0 for a missed note) and
 * `b2` the key awaited. Times are in ms: `stampMs` and `handledMs` on the browser's clock (`performance.now()`), `songMs` and
 * `expectedMs` on the song clock; a time not known is NaN.
 */
export interface LogRow {
  kind: RowKind;
  b0: number;
  b1: number;
  b2: number;
  stampMs: number;
  handledMs: number;
  songMs: number;
  expectedMs: number;
  /** On a judge row, the bar of the note (0-based, of the chart played); NaN on a MIDI row. */
  bar: number;
}

/** Running numbers of a stream of evenly spaced messages (Welford's mean and variance, no storage). */
export interface IntervalStats {
  count: number;
  intervals: number;
  meanMs: number | null;
  sdMs: number | null;
  minMs: number | null;
  maxMs: number | null;
}

/** One session (one piece played, start to end) as it is saved and exported. */
export interface LogSession {
  label: string;
  /**
   * What the session was played in, as short text: the screen, the piece, the mode and its settings, the game's version, the
   * keyboard's name (ft_Y_27 rule 1), so a log read later needs nothing beside it.
   */
  context: Record<string, string>;
  /** Wall-clock start, ms since the epoch: only to order and name sessions. */
  startedAt: number;
  rows: LogRow[];
  /** Rows the ring overwrote before the session ended (a session longer than the ring). */
  lost: number;
  clock: IntervalStats;
  activeSensing: IntervalStats;
}

class Intervals {
  count = 0;
  private n = 0;
  private mean = 0;
  private m2 = 0;
  private min = Infinity;
  private max = -Infinity;
  private last = NaN;

  constructor(private readonly gapMs: number) {}

  add(stampMs: number): void {
    this.count++;
    const d = stampMs - this.last;
    this.last = stampMs;
    if (!(d >= 0) || d > this.gapMs) return;
    this.n++;
    const delta = d - this.mean;
    this.mean += delta / this.n;
    this.m2 += delta * (d - this.mean);
    if (d < this.min) this.min = d;
    if (d > this.max) this.max = d;
  }

  stats(): IntervalStats {
    const has = this.n > 0;
    return {
      count: this.count, intervals: this.n,
      meanMs: has ? this.mean : null, sdMs: this.n > 1 ? Math.sqrt(this.m2 / (this.n - 1)) : null,
      minMs: has ? this.min : null, maxMs: has ? this.max : null,
    };
  }
}

/** What a play session tells the log (`PlaySession`): its start, each judge event and its end. */
export interface PlayTimingLog {
  begin(label: string, context?: Record<string, string>): void;
  judged(event: JudgeEvent): void;
  end(): void;
  /** A screen opens (`key`): its keys are kept as a session of their own until it closes or a piece starts on it. */
  screen?(key: string): void;
  /** The screen `key` closes. */
  leave?(key: string): void;
}

export class MidiTimingLog {
  /** Whether the log records. Tested first by every call; false until `enable`. */
  on = false;
  private kind: Uint8Array = new Uint8Array(0);
  private bytes: Uint8Array = new Uint8Array(0);
  private times: Float64Array = new Float64Array(0);
  /** Rows written since the page started; row `n` sits at `n % capacity`. */
  private written = 0;
  private sessionStart: number | null = null;
  private sessionLabel = '';
  private sessionContext: Record<string, string> = {};
  private sessionStartedAt = 0;
  private clock = new Intervals(CLOCK_GAP_MS);
  private sensing = new Intervals(Number.POSITIVE_INFINITY);

  constructor(readonly capacity = MIDI_LOG_CAPACITY, private readonly wallNow: () => number = Date.now) {}

  /** Starts recording; the columns are allocated here, once. */
  enable(): void {
    if (this.kind.length === 0) {
      this.kind = new Uint8Array(this.capacity);
      this.bytes = new Uint8Array(this.capacity * 3);
      this.times = new Float64Array(this.capacity * TIME_COLUMNS);
    }
    this.on = true;
  }

  /** A raw message from the keyboard: its bytes, the browser's stamp, when the handler ran, and its song time. */
  midi(b0: number, b1: number, b2: number, stampMs: number, handledMs: number, songMs: number): void {
    if (!this.on) return;
    if (b0 === MIDI_CLOCK) {
      this.clock.add(stampMs);
      return;
    }
    if (b0 === ACTIVE_SENSING) {
      this.sensing.add(stampMs);
      return;
    }
    this.put(ROW_KIND.midi, b0, b1, b2, stampMs, handledMs, songMs, NaN, NaN);
  }

  /** What the judge made of a key: right (with its due time in Tempo mode), wrong (with the key awaited), or a note missed. */
  judged(event: JudgeEvent): void {
    if (!this.on) return;
    if (event.type === 'NoteJudged') {
      if (event.verdict === 'correct') {
        const due = event.timing ? event.timeMs - event.timing.errorMs : NaN;
        this.put(ROW_KIND.correct, 0, event.midi, event.midi, NaN, NaN, event.timeMs, due, event.bar);
      } else this.put(ROW_KIND.wrong, 0, event.midi, event.expectedMidi, NaN, NaN, event.timeMs, NaN, event.bar);
    } else if (event.type === 'NoteMissed') this.put(ROW_KIND.missed, 0, 0, event.midi, NaN, NaN, event.timeMs, NaN, event.bar);
  }

  /** A session starts (a piece is played): an open one ends first, unsaved. */
  begin(label: string, context: Record<string, string> = {}): void {
    if (!this.on) return;
    this.sessionStart = this.written;
    this.sessionLabel = label;
    this.sessionContext = { ...context };
    this.sessionStartedAt = this.wallNow();
    this.clock = new Intervals(CLOCK_GAP_MS);
    this.sensing = new Intervals(Number.POSITIVE_INFINITY);
  }

  /** The session ends: its rows and numbers, or null when none was open (or the log is off). */
  end(): LogSession | null {
    if (!this.on || this.sessionStart === null) return null;
    const from = Math.max(this.sessionStart, this.written - this.capacity);
    const session: LogSession = {
      label: this.sessionLabel, context: this.sessionContext, startedAt: this.sessionStartedAt, rows: this.rowsFrom(from),
      lost: from - this.sessionStart, clock: this.clock.stats(), activeSensing: this.sensing.stats(),
    };
    this.sessionStart = null;
    return session;
  }

  /** The rows still in the ring, oldest first. */
  rows(): LogRow[] {
    return this.rowsFrom(Math.max(0, this.written - this.capacity));
  }

  private rowsFrom(from: number): LogRow[] {
    const out: LogRow[] = [];
    for (let n = from; n < this.written; n++) {
      const i = n % this.capacity;
      out.push({
        kind: this.kind[i] as RowKind, b0: this.bytes[i * 3]!, b1: this.bytes[i * 3 + 1]!, b2: this.bytes[i * 3 + 2]!,
        stampMs: this.times[i * TIME_COLUMNS]!, handledMs: this.times[i * TIME_COLUMNS + 1]!, songMs: this.times[i * TIME_COLUMNS + 2]!,
        expectedMs: this.times[i * TIME_COLUMNS + 3]!, bar: this.times[i * TIME_COLUMNS + 4]!,
      });
    }
    return out;
  }

  private put(kind: RowKind, b0: number, b1: number, b2: number, stampMs: number, handledMs: number, songMs: number, expectedMs: number, bar: number): void {
    const i = this.written % this.capacity;
    this.kind[i] = kind;
    this.bytes[i * 3] = b0;
    this.bytes[i * 3 + 1] = b1;
    this.bytes[i * 3 + 2] = b2;
    const t = i * TIME_COLUMNS;
    this.times[t] = stampMs;
    this.times[t + 1] = handledMs;
    this.times[t + 2] = songMs;
    this.times[t + 3] = expectedMs;
    this.times[t + 4] = bar;
    this.written++;
  }
}
