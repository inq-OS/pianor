/**
 * "The boat round" as a game (ft_1_86): the student and the fisherman play one tune from one page, he one phrase behind and
 * an octave lower; somebody else may join in, two phrases behind and an octave higher; at last the student plays both, one in each hand. Who enters when, what each of them plays, when his
 * notes wait for the student's, and what counts is decided here; the screen sounds and draws. Pure.
 */
import { buildBars, PPQ, pulsesPerBar, pulseTicks, ticksPerBar, type Chart, type ChartNote, type Meter } from '../chart/index.ts';
import { midiOf, spellingOf } from '../lastword/index.ts';
import { OCTAVE, type Phrase } from './tune.ts';

/** How the boat goes. */
export interface BoatStep {
  readonly id: string;
  /** The clock stands while the student looks for a note, or never stands. */
  readonly clock: 'waits' | 'sails';
  /** Who plays the tune's first phrase alone. */
  readonly first: 'student' | 'boat';
  /** The student plays both parts, the left hand an octave lower: first the right hand leads by a phrase, on the second page the left. */
  readonly hands?: 2;
  /** A third voice joins in, another character's: only where one stands by who can play. */
  readonly third?: true;
}

/** From the easiest: the boat waits, the boat sails on, the boat sails first and the student comes in behind it, a third voice joins in, and the student sails it alone. The names are kept in the round log. */
export const BOAT_STEPS: readonly BoatStep[] = [
  { id: 'waits', clock: 'waits', first: 'student' },
  { id: 'sails', clock: 'sails', first: 'student' },
  { id: 'behind', clock: 'sails', first: 'boat' },
  { id: 'three', clock: 'sails', first: 'student', third: true },
  { id: 'both-hands', clock: 'waits', first: 'student', hands: 2 },
];

/** `AX-3 provisional:` how often the tune goes round, the phrases with nothing amiss (of eight) that move on to the next step, and the slowest and fastest pace of the boat in quarters a minute; `slowestBeats`: the fewest beats, whatever the meter, for a slower one is felt no more. */
export const BOAT_RULES = { laps: 2, toMoveOn: 6, slowest: 50, fastest: 88, slowestBeats: 40 } as const;

/** The name of its rounds in the round log (core_24 rule 6). */
export const BOAT_ROUND = 'boat-round';

/** The tune a round is played from: a made one, in 4/4 and C, or one people sing (`sung.ts`). All its phrases are whole bars and equally long. */
export interface RoundPage {
  readonly phrases: readonly Phrase[];
  readonly meter?: Meter;
  readonly fifths?: number;
  readonly title?: string;
  readonly titles?: Readonly<Record<string, string>>;
}

const meterOf = ({ meter = { num: 4, den: 4 } }: Pick<RoundPage, 'meter'>): Meter => meter;
const EIGHTH = PPQ / 2;
/** How far behind the first the second voice comes: a phrase. */
export const phraseTicks = ({ phrases }: RoundPage): number => phrases[0]!.lengths.reduce((sum, length) => sum + length, 0) * EIGHTH;

/** What a round can ask now: the student's hands play together, and somebody stands by for the third voice. */
export interface BoatMay { readonly bothHands?: boolean; readonly third?: boolean }

/**
 * The step to ask now, from the rounds kept: the first one not yet done, and none before one that was asked, so a lost round
 * never goes back. The third voice is asked whenever somebody is there for it, also after the student has played both parts.
 * With every step done the two that crown it, those that can be asked, come by turns.
 */
export function boatStepAfter(rounds: readonly { readonly kind: string; readonly step: string; readonly counted: boolean }[], { bothHands = false, third = false }: BoatMay = {}): BoatStep {
  const asked = rounds.filter(({ kind }) => kind === BOAT_ROUND), last = (step: BoatStep) => asked.map((r) => r.step).lastIndexOf(step.id);
  const steps = BOAT_STEPS.filter((s) => (bothHands || s.hands === undefined) && (third || s.third === undefined));
  const furthest = Math.max(...BOAT_STEPS.map((s, i) => (last(s) >= 0 ? i : 0)));
  const done = (step: BoatStep) => asked.some((r) => r.step === step.id && r.counted) || (step.third === undefined && BOAT_STEPS.indexOf(step) < furthest);
  const crowns = steps.filter((s) => s.third || s.hands);
  return steps.find((s) => !done(s)) ?? (crowns.length > 0 ? crowns : steps.slice(-1)).reduce((oldest, s) => (last(s) < last(oldest) ? s : oldest));
}

interface Written { readonly tick: number; readonly dur: number; readonly step: number; readonly left?: true }
const written = ({ phrases }: Pick<RoundPage, 'phrases'>): Written[] => {
  let tick = 0;
  return phrases.flatMap((phrase) => phrase.steps.map((step, i) => {
    const note = { tick, dur: phrase.lengths[i]! * EIGHTH, step };
    tick += note.dur;
    return note;
  }));
};

const pageTicks = (tune: RoundPage): number => tune.phrases.length * phraseTicks(tune);

const later = (notes: readonly Written[], by: number): Written[] => notes.map((n) => ({ ...n, tick: n.tick + by }));
const inLeft = (notes: readonly Written[]): Written[] => notes.map((n) => ({ ...n, step: n.step - OCTAVE, left: true }));

/** What stands on the page of a lap: the tune; for both hands the tune in one, and in the other all of it that still fits, a phrase later. */
function lapNotes(tune: RoundPage, step: BoatStep | null, lap: number): Written[] {
  const lead = written(tune);
  if (step?.hands !== 2) return lead;
  const behind = later(written({ phrases: tune.phrases.slice(0, -1) }), phraseTicks(tune));
  return (lap % 2 === 0 ? [...lead, ...inLeft(behind)] : [...inLeft(lead), ...behind]).sort((a, b) => a.tick - b.tick || a.step - b.step);
}

const RIGHT = { id: 'RH', role: 'play', hand: 'RH', clef: 'treble' } as const, LEFT = { id: 'LH', role: 'play', hand: 'LH', clef: 'bass' } as const;

function chartOf(tune: RoundPage, written: readonly Written[], length: number, bpm: number): Chart {
  const meter = meterOf(tune), bar = ticksPerBar(meter);
  const notes: ChartNote[] = written.map(({ tick, dur, step, left }) => ({
    tick, dur, midi: midiOf(step), spelling: spellingOf(step), track: left ? LEFT.id : RIGHT.id, voice: 1, bar: Math.floor(tick / bar),
  }));
  const bars = buildBars([{ tick: 0, ...meter }], length / bar), midis = notes.map((n) => n.midi);
  const tracks = [RIGHT, LEFT].filter((track) => notes.some((n) => n.track === track.id));
  // a hand that waits a bar has its rest written where the other plays
  const rests = tracks.length < 2 ? [] : tracks.flatMap(({ id }) => bars.flatMap((_, i) => (notes.some((n) => n.track === id && n.bar === i) ? [] : [{ tick: i * bar, dur: bar, track: id, voice: 1, bar: i }])));
  return {
    schemaVersion: 2, id: BOAT_ROUND, contentVersion: 1, title: tune.title ?? 'The boat round', ...(tune.titles ? { titles: { ...tune.titles } } : {}), level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm }], meterMap: [{ tick: 0, ...meter }], keyMap: [{ tick: 0, fifths: tune.fifths ?? 0, mode: 'major' }],
    tracks, notes, rests, bars, phrases: [{ name: 'round', startBar: 0, endBar: bars.length - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** The page both read: the tune once; for both hands the page of that lap. */
export const pageChart = (tune: RoundPage, bpm: number, step: BoatStep | null = null, lap = 0): Chart => chartOf(tune, lapNotes(tune, step, lap), pageTicks(tune), bpm);

/** The page played first, alone: the tune, for both hands in the left. */
export const aloneChart = (tune: RoundPage, step: BoatStep, bpm: number): Chart => chartOf(tune, step.hands === 2 ? inLeft(written(tune)) : written(tune), pageTicks(tune), bpm);

/** The page's laps, begun at `from`. */
const lapsFrom = (tune: RoundPage, from: number): number[] => Array.from({ length: BOAT_RULES.laps }, (_, lap) => from + lap * pageTicks(tune));
const studentFrom = (tune: RoundPage, step: BoatStep): number => (step.first === 'boat' ? phraseTicks(tune) : 0);
const boatFrom = (tune: RoundPage, step: BoatStep): number => (step.first === 'boat' ? 0 : phraseTicks(tune));

/** Where the third voice comes in: a phrase after the boat. */
const thirdFrom = (tune: RoundPage): number => 2 * phraseTicks(tune);

/** Where the round is over: the one who began ends first, and who came in last plays the last phrase alone; both hands end with their page. */
export const roundTicks = (tune: RoundPage, step: BoatStep): number => BOAT_RULES.laps * pageTicks(tune) + (step.hands === 2 ? 0 : step.third ? thirdFrom(tune) : phraseTicks(tune));

const studentWritten = (tune: RoundPage, step: BoatStep): Written[] => lapsFrom(tune, studentFrom(tune, step)).flatMap((start, lap) => later(lapNotes(tune, step, lap), start));

/** What the student plays in the round: every lap of the page, after the boat's first phrase where it leads. */
export const studentChart = (tune: RoundPage, step: BoatStep, bpm: number): Chart => chartOf(tune, studentWritten(tune, step), roundTicks(tune, step), bpm);

/** A note the boat plays. */
export interface BoatNote { readonly tick: number; readonly end: number; readonly midi: number }

/** What the boat plays: the same, one phrase after the student an octave lower, or one phrase before an octave higher, so the notes that sound together are the same ones; nothing where the student has both hands. */
export function boatNotes(tune: RoundPage, step: BoatStep): BoatNote[] {
  if (step.hands === 2) return [];
  const octave = step.first === 'boat' ? OCTAVE : -OCTAVE;
  return lapsFrom(tune, boatFrom(tune, step)).flatMap((start) => written(tune).map((n) => ({ tick: start + n.tick, end: start + n.tick + n.dur, midi: midiOf(n.step + octave) })));
}

/** What the third voice plays, for its instrument: every lap of the page, two phrases after the student and an octave higher. */
export const thirdChart = (tune: RoundPage, step: BoatStep, bpm: number): Chart =>
  chartOf(tune, lapsFrom(tune, thirdFrom(tune)).flatMap((start) => written(tune).map((n) => ({ ...n, tick: start + n.tick, step: n.step + OCTAVE }))), roundTicks(tune, step), bpm);

/** Where on the page who came in at `from` is: at its beginning before that, null once they are through. */
const onPageSince = (tune: RoundPage, from: number, tick: number): number | null => {
  const into = tick - from, page = pageTicks(tune);
  if (into <= 0) return 0;
  return into >= BOAT_RULES.laps * page ? null : into % page;
};

/** The same for the third voice; `begun` once it plays. */
export const thirdOnPage = (tune: RoundPage, tick: number): { readonly at: number | null; readonly begun: boolean } => ({ at: onPageSince(tune, thirdFrom(tune), tick), begun: tick >= thirdFrom(tune) });

/** Where on the page the boat is at a tick of the round, with the student where they have both hands: at its beginning before it starts, null once it is through. */
export const boatOnPage = (tune: RoundPage, step: BoatStep, tick: number): number | null => onPageSince(tune, step.hands === 2 ? 0 : boatFrom(tune, step), tick);

/** The beats said over the student's first note (1 to 4, in 6/8 its two), in the bar before it: the count-in, or the bar before they come in behind the boat; 0 before that bar, null from the note on. */
export function countAt(tune: RoundPage, step: BoatStep, tick: number): number | null {
  const left = studentFrom(tune, step) - tick, meter = meterOf(tune);
  if (left <= 0) return null;
  return left > ticksPerBar(meter) ? 0 : pulsesPerBar(meter) - Math.ceil(left / pulseTicks(meter)) + 1;
}

/** The beats of the round, from the count-in's first, that are not clicked: while the boat leads, all but the student's count. */
export function clicksOf(tune: RoundPage, step: BoatStep): { readonly beats: number; readonly silent: readonly number[] } {
  const meter = meterOf(tune), bar = pulsesPerBar(meter), lead = studentFrom(tune, step) / pulseTicks(meter);
  return { beats: bar + lead, silent: Array.from({ length: Math.max(0, lead - bar) }, (_, i) => bar + i) };
}

/** The lap of the page and the note on it that note `note` of the student's round is. */
export function onPage(tune: RoundPage, step: BoatStep, note: number): { lap: number; note: number } {
  const notes = lapNotes(tune, step, 0).length;
  return { lap: Math.floor(note / notes), note: note % notes };
}

/** The phrase of the round, from 0 over all laps, that the student's note `note` is in. */
export const phraseOf = (tune: RoundPage, step: BoatStep, note: number): number => Math.floor((studentWritten(tune, step)[note]!.tick - studentFrom(tune, step)) / phraseTicks(tune));

/** Whether the student may look for a note as long as they like with nothing amiss: the first of a page they have not seen. */
export function mayLook(tune: RoundPage, step: BoatStep, note: number): boolean {
  const at = onPage(tune, step, note);
  return step.hands === 2 && at.lap > 0 && at.note === 0;
}

export const roundPhrases = (tune: RoundPage): number => BOAT_RULES.laps * tune.phrases.length;

/** How many of the phrases of a round must have nothing amiss for the next step: the same share where they are not eight. */
export const enoughOf = (phrases: number): number => Math.ceil((BOAT_RULES.toMoveOn * phrases) / 8);

/** The bars on a line of the page: four, or a phrase where that is longer, so each voice comes in at a line's beginning, right under the one before it. */
export const barsALine = (tune: RoundPage): number => Math.max(4, phraseTicks(tune) / ticksPerBar(meterOf(tune)));
/** The lines of the page. */
export const linesOf = (tune: RoundPage): number => pageTicks(tune) / ticksPerBar(meterOf(tune)) / barsALine(tune);

/** What the boat does now. */
export interface BoatSound { readonly kind: 'on' | 'off'; readonly midi: number; readonly tick: number }

/**
 * The boat's notes as the round goes on. While the student is still looked for at `awaited`, nothing at or after that tick
 * sounds and what sounds is held, so the two always strike a note together and the harmony never runs ahead. A note that was
 * over before it could sound (the student came in early and the clock jumped to them) is left out, never struck late in a heap.
 */
export class BoatVoice {
  private readonly sounds: readonly BoatSound[];
  private next = 0;

  constructor(notes: readonly BoatNote[]) {
    // on one tick a key is let go before the next is struck
    this.sounds = notes.flatMap(({ tick, end, midi }) => [{ kind: 'on' as const, midi, tick }, { kind: 'off' as const, midi, tick: end }])
      .sort((a, b) => a.tick - b.tick || (a.kind === b.kind ? 0 : a.kind === 'off' ? -1 : 1));
  }

  /** What begins and ends up to `tick` that has not yet. */
  upTo(tick: number, awaited: number | null): BoatSound[] {
    const from = this.next;
    while (this.next < this.sounds.length && this.sounds[this.next]!.tick <= tick && (awaited === null || this.sounds[this.next]!.tick < awaited)) this.next += 1;
    const due = this.sounds.slice(from, this.next);
    return due.filter((s, i) => (s.kind === 'on' ? !due.some((o, k) => k > i && o.kind === 'off' && o.midi === s.midi) : !due.some((o, k) => k < i && o.kind === 'on' && o.midi === s.midi)));
  }

  /** Whether its first note was struck. */
  get begun(): boolean {
    return this.next > 0;
  }

  /** Whether a note of the boat sounds now. */
  get sounding(): boolean {
    return this.sounds.slice(0, this.next).reduce((on, s) => on + (s.kind === 'on' ? 1 : -1), 0) > 0;
  }

  get over(): boolean {
    return this.next === this.sounds.length;
  }
}

/** The boat's pace in quarters a minute: the student's own when they played the tune alone (the middle of their gaps between notes), within its bounds. */
export function paceOf(presses: readonly { readonly tick: number; readonly timeMs: number }[], tune: Pick<RoundPage, 'meter'> = {}): number {
  const slowest = Math.max(BOAT_RULES.slowest, (BOAT_RULES.slowestBeats * pulseTicks(meterOf(tune))) / PPQ);
  const paces = presses.slice(1).flatMap((p, i) => {
    const ms = p.timeMs - presses[i]!.timeMs, beats = (p.tick - presses[i]!.tick) / PPQ;
    return ms > 0 && beats > 0 ? [(beats * 60000) / ms] : [];
  }).sort((a, b) => a - b);
  const middle = paces[Math.floor(paces.length / 2)] ?? slowest;
  return Math.round(Math.min(BOAT_RULES.fastest, Math.max(slowest, middle)));
}

/** What the round log keeps: the phrases played, those with nothing amiss (no wrong key, no note missed, the boat never kept waiting), the wrong keys. */
export function boatRoundOf(step: BoatStep, played: number, amiss: ReadonlySet<number>, wrong: number, left: boolean): { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: true } {
  const right = Array.from({ length: played }, (_, i) => i).filter((i) => !amiss.has(i)).length;
  return { kind: BOAT_ROUND, step: step.id, of: played, right, wrong, counted: !left && right >= enoughOf(played), ...(left ? { left: true as const } : {}) };
}
