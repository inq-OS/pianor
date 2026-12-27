/**
 * The marks the game shows while the student plays, in place of sentences (d312): a count is a number pair, a judgement a
 * mark (an octave off is 8, a next-door key ½, a wrong letter only its arrow, early ◀, late ▶), a lap ↻, a tempo ♩, a change →. They
 * are the same in every language, so they need no string key. Each character has a glyph in the pixel font. Where there
 * is a staff the judgement is drawn on it (the played key's ghost note); these are for the screens and lines without one,
 * and for the numbers by the staff. Pure: no DOM, no engine.
 */
import { midiToSpelling } from '../chart/pitch.ts';
import type { WrongReason } from '../judge/types.ts';
import { noteLabel, type NoteNaming } from './noteName.ts';

export const MARK = {
  right: '✓',
  wrong: '✗',
  /** The played key was higher (▲) or lower (▼) than the awaited one; also a tempo that rose. */
  up: '▲',
  down: '▼',
  early: '◀',
  late: '▶',
  /** A change from one value to the next (a tempo from 60 to 66): an arrow, never ▶, which reads as play. */
  to: '→',
  lap: '↻',
  /** Student and band swap their parts here (ft_1_81 rule 18). */
  swap: '⇄',
  /** Back on the beat after a slip (ft_1_67 rule 7). */
  recovered: '↶',
  /** How many times a thing was done: "×4" tries. */
  times: '×',
  tempo: '♩',
  octave: '8',
  half: '½',
  whole: '1',
  atLeast: '≥',
} as const;

/** A count against its total: "3/5". */
export function countMark(right: number, total: number): string {
  return `${right}/${total}`;
}

/** What came right of all there was, the result of a round: "✓4/4". The ✓ keeps it from reading as a time signature, which "4/4" alone does. */
export function rightMark(right: number, total: number): string {
  return `${MARK.right}${countMark(right, total)}`;
}

/** Mistakes counted: "✗4" (ft_1_67 rule 10); beside a stage's symbol "4/4 ×2" read as music. */
export function missesMark(n: number): string {
  return `${MARK.wrong}${n}`;
}

/** A time beside the one to come down to, in seconds: "3.2 → 1.8 s" (core_22 rule 23). */
export function timeToMark(ms: number, toMs: number): string {
  const s = (of: number) => (of / 1000).toFixed(1);
  return `${s(ms)} ${MARK.to} ${s(toMs)} s`;
}

/** What came right and how many would do, of all there was: "✓16 → 18/20" (core_22 rule 23). */
export function rightToMark(right: number, goal: number, total: number): string {
  return `${MARK.right}${right} ${MARK.to} ${countMark(goal, total)}`;
}

/** How many times: "×4". */
export function timesMark(n: number): string {
  return `${MARK.times}${n}`;
}

/**
 * A Performance run's numbers (ft_1_67 rule 7): its steps right of the steps judged "48/50", and with a slip that had a step
 * after it the slips recovered "48/50 ↶2/2".
 */
export function performanceMark(numbers: { right: number; judged: number; recovered: number; recoverable: number }): string {
  const right = countMark(numbers.right, numbers.judged);
  return numbers.recoverable > 0 ? `${right} ${MARK.recovered}${countMark(numbers.recovered, numbers.recoverable)}` : right;
}

/** Why a key was wrong, as a mark: an octave off "8▲", the key next door "½▼", another letter only the arrow "▲". */
export function pitchMark(reason: WrongReason, direction: 'higher' | 'lower'): string {
  const arrow = direction === 'higher' ? MARK.up : MARK.down;
  if (reason === 'wrong-octave') return `${MARK.octave}${arrow}`;
  if (reason === 'neighbour-key') return `${MARK.half}${arrow}`;
  return arrow;
}

/** A wrong key as the judge gives it: the key played, the awaited key, the reason and which way the played key lay. */
export interface Miss {
  readonly midi: number;
  readonly expectedMidi: number;
  readonly reason: WrongReason;
  readonly direction: 'higher' | 'lower';
}

/**
 * A wrong key where there is no staff to draw it on (the ear trainer, the exchange): the awaited note's name with ✓, the played
 * one's with ✗, then the reason's mark, so the arrow always says where the played key was against a named note:
 * "E✓ F✗ ½▲". An octave off names the letter once, as both keys have it: "C✓ 8▲".
 */
export function missMark(miss: Miss, naming: NoteNaming): string {
  const name = (midi: number) => noteLabel(midiToSpelling(midi), naming);
  const reason = pitchMark(miss.reason, miss.direction);
  if (miss.reason === 'wrong-octave') return `${name(miss.expectedMidi)}${MARK.right} ${reason}`;
  return `${name(miss.expectedMidi)}${MARK.right} ${name(miss.midi)}${MARK.wrong} ${reason}`;
}

/** A key played that the answer does not have: "C#✗". */
export function notInMark(note: string): string {
  return `${note}${MARK.wrong}`;
}

/** A lap of a section: "↻3". */
export function lapMark(n: number): string {
  return `${MARK.lap}${n}`;
}

/**
 * The note a tempo is marked in (d332, core_09.AC74): the beat of the meter, as printed scores mark it. `beatQuarters` is one
 * beat in quarters (`beatQuarters` of `chart/time`): ♩ a quarter, ♩· a dotted quarter (6/8, 9/8, 12/8), a half note (2/2), ♪ an
 * eighth (3/8).
 */
export function tempoNote(beatQuarters = 1): string {
  if (beatQuarters === 1.5) return `${MARK.tempo}·`;
  if (beatQuarters === 2) return '\u{1D15E}'; // a half note, one code point (the font draws it)
  if (beatQuarters === 0.5) return '♪';
  return MARK.tempo;
}

/** A tempo kept in quarter beats a minute, counted in beats of `beatQuarters` quarters: 90 is 60 in 6/8 (d332). */
export function beatTempo(quarterBpm: number, beatQuarters = 1): number {
  return Math.round(quarterBpm / beatQuarters);
}

/**
 * A tempo in beats per minute, in the note of the beat (core_09.AC74): "♩72", "♩·60" in 6/8 from 90 quarters a minute, with
 * ▲ when it has just stepped up. A number is in quarter BPM, as kept; a string is shown as it is.
 */
export function tempoMark(bpm: number | string, rose = false, beatQuarters = 1): string {
  const value = typeof bpm === 'number' ? beatTempo(bpm, beatQuarters) : bpm;
  return `${tempoNote(beatQuarters)}${value}${rose ? MARK.up : ''}`;
}

/** The tempo of what sounds and the one coming next: "♩60→65"; "♩60" while it stays. */
export function nextTempoMark(bpm: number, next = bpm, beatQuarters = 1): string {
  const [from, to] = [beatTempo(bpm, beatQuarters), beatTempo(next, beatQuarters)];
  return from === to ? tempoMark(bpm, false, beatQuarters) : `${tempoMark(bpm, false, beatQuarters)}${MARK.to}${to}`;
}

/** A metronome mark as printed over a score, "♩ = 84" (ft_1_35 rule 15: the Tempo layer's pass tempo), in the beat's note. */
export function metronomeMarkText(quarterBpm: number, beatQuarters = 1): string {
  return `${tempoNote(beatQuarters)} = ${beatTempo(quarterBpm, beatQuarters)}`;
}

/** What a section practised came to, a chip each: its laps, its clean laps and the tempo from and to, "↻4" "✓2" "♩60→66" (in the beat's note). */
export function sectionLogChips(log: { laps: number; clean: number; from: number; to: number }, beatQuarters = 1): string[] {
  return [lapMark(log.laps), `${MARK.right}${log.clean}`, `${tempoNote(beatQuarters)}${beatTempo(log.from, beatQuarters)}${MARK.to}${beatTempo(log.to, beatQuarters)}`];
}

/** A run of bars: "3-6". */
export function barsMark(first: number, last: number): string {
  return first === last ? String(first) : `${first}-${last}`;
}

/** A number of semitones with its sign, as a piano's Transpose shows it (ft_1_89): "+2", "−3". */
export function shiftMark(semitones: number): string {
  return semitones > 0 ? `+${semitones}` : `−${-semitones}`;
}

/** A mark a student may not know yet, taught once per player with its word the first time it is shown (d312). */
export type TaughtMark = 'octave' | 'half' | 'shift';

/** The tip that names each taught mark the first time a player sees it: a tooltip's words, said once. */
export const MARK_TIP_KEYS = { octave: 'marks.octaveTip', half: 'marks.halfTip', shift: 'marks.shiftTip' } as const;

/** The taught marks a judgement shows: a wrong octave's 8, a neighbour key's ½ (a wrong letter has only its arrow). */
export function taughtMarkOf(reason: WrongReason): TaughtMark | null {
  if (reason === 'wrong-octave') return 'octave';
  if (reason === 'neighbour-key') return 'half';
  return null;
}
