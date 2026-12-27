/**
 * The touch trainer's round (ft_1_60 slice 1): a five-finger line marked with the touch asked (portato: dots under one slur;
 * staccato: dots; legato: one slur), played in Wait mode at the student's own pace. The keys are judged for pitch as in any
 * piece; how long each right key was held is judged for touch (`touch.ts`). No lives: a wrong key is shown and the cursor
 * waits, as in practice. The round pays once, when it ends or is left: the chart's score by the share of notes played with the
 * asked touch and by the tempo's evenness, less what it has paid before (like a scale, ft_1_29). Pure: no DOM, no engine.
 */
import type { Articulation } from '../chart/articulations.ts';
import type { Chart, ChartNote } from '../chart/schema.ts';
import { spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import { WaitMode } from '../judge/wait.ts';
import type { NoteEvent, PlayState, WrongReason } from '../judge/types.ts';
import { payScore } from '../progression/payRuler.ts';
import { flatExercisePay, type ExercisePay, type ExerciseWorth } from '../progression/exercisePay.ts';
import { shapeFull, steadinessOf, steadinessShare } from '../progression/trainerReward.ts';
import { beatTimes, type Onset } from './evenness.ts';
import { beatMs, lineTouches, touchCount, TOUCH_RULES, type NoteTouch, type Touch, type TouchNote } from './touch.ts';

/** The touches the trainer asks so far: the ones the staff can mark (tenuto and staccatissimo need their marks, slice 3). */
export const TRAINER_TOUCHES = ['portato', 'staccato', 'legato'] as const satisfies readonly Touch[];
export type TrainerTouch = (typeof TRAINER_TOUCHES)[number];
export type TouchHand = 'RH' | 'LH';

export interface TouchChoice {
  touch: TrainerTouch;
  hand: TouchHand;
}

const BEATS_PER_BAR = 4;
const BAR = BEATS_PER_BAR * PPQ;

/**
 * The line: C D E F G F E D in quarters, then C as a half note and a half rest (three bars), in the five-finger place of C;
 * the right hand from middle C on the treble staff, the left hand an octave lower on the bass staff. `AX-3 provisional:` one
 * line in C; TODO(R2) in ft_1_60: more lines (other places, repeated notes, a hand's turn) once the student has played it.
 */
const LINE_STEPS: readonly Spelling['step'][] = ['C', 'D', 'E', 'F', 'G', 'F', 'E', 'D', 'C'];

/** The marks each touch puts on every note, and whether one slur goes over the line. */
const TOUCH_MARKS: Readonly<Record<TrainerTouch, { marks: Articulation[]; slur: boolean }>> = {
  portato: { marks: ['staccato'], slur: true },
  staccato: { marks: ['staccato'], slur: false },
  legato: { marks: [], slur: true },
};

export function touchChart(choice: TouchChoice): Chart {
  const octave = choice.hand === 'RH' ? 4 : 3;
  const track = 'play';
  const { marks, slur } = TOUCH_MARKS[choice.touch];
  const notes: ChartNote[] = LINE_STEPS.map((step, k) => {
    const spelling: Spelling = { step, alter: 0, octave };
    const tick = k * PPQ;
    return {
      tick, dur: k === LINE_STEPS.length - 1 ? 2 * PPQ : PPQ, midi: spellingToMidi(spelling), spelling, track, voice: 1, bar: Math.floor(tick / BAR),
      ...(marks.length > 0 ? { articulations: [...marks] } : {}),
    };
  });
  const last = notes.at(-1)!;
  const bars = last.bar + 1;
  const midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2,
    id: 'touch-trainer',
    contentVersion: 1,
    title: 'Touch',
    level: 1,
    ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 72 }],
    meterMap: [{ tick: 0, num: BEATS_PER_BAR, den: 4 }],
    keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: track, role: 'play', hand: choice.hand, clef: choice.hand === 'RH' ? 'treble' : 'bass' }],
    notes,
    rests: [{ tick: last.tick + last.dur, dur: 2 * PPQ, track, voice: 1, bar: last.bar }],
    ...(slur ? { slurs: [{ track, voice: 1, startTick: 0, endTick: last.tick }] } : {}),
    bars: Array.from({ length: bars }, (_, index) => ({ index, startTick: index * BAR, endTick: (index + 1) * BAR })),
    phrases: [{ name: 'line', startBar: 0, endBar: bars - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

export type TouchPress =
  | { verdict: 'correct' }
  /** Why the key was wrong and the key played, for its mark on the staff (d312). */
  | { verdict: 'wrong'; reason: WrongReason; direction: 'higher' | 'lower'; midi: number }
  | { verdict: 'released' }
  | { verdict: 'ignored' }
  | { verdict: 'over' };

export interface TouchRoundState {
  done: boolean;
  /** Per chart note, its touch once known (null: not played, or not known yet). */
  touches: (NoteTouch | null)[];
  /** The notes played with the asked touch, of the notes judged. */
  right: number;
  judged: number;
  xp: number;
}

/** One round of the line: Wait mode for the keys, the touch judge for their holds. */
export class TouchRound {
  readonly chart: Chart;
  private readonly wait: WaitMode;
  /** The line's notes as played, by chart note (one key each). */
  private readonly played: (TouchNote | null)[];
  /** The chart note each key down was the right key of, until its release. */
  private readonly down = new Map<number, number>();
  private readonly onsets: Onset[] = [];
  private readonly score: number;
  private isDone = false;
  private wrongKeys = 0;
  private isSettled = false;
  private xp = 0;

  constructor(readonly choice: TouchChoice, private readonly pay: ExercisePay = flatExercisePay) {
    this.chart = touchChart(choice);
    this.wait = new WaitMode(this.chart);
    this.played = this.chart.notes.map(() => null);
    this.score = payScore(this.chart);
  }

  /** The round's item: the touch and the hand (`touch:portato_RH`). */
  get item(): string {
    return `touch:${this.choice.touch}_${this.choice.hand}`;
  }

  press(event: NoteEvent): TouchPress {
    const release = event.kind === 'off' || event.velocity === 0;
    if (release) {
      // Wait mode hears every release, though nothing here waits on one
      if (!this.isDone) this.wait.handle(event);
      const index = this.down.get(event.midi);
      if (index === undefined) return this.isDone ? { verdict: 'over' } : { verdict: 'ignored' };
      this.down.delete(event.midi);
      const note = this.played[index]!;
      if (note.releaseMs === null) note.releaseMs = event.timeMs;
      return { verdict: 'released' };
    }
    if (this.isDone) return { verdict: 'over' };
    let result: TouchPress = { verdict: 'ignored' };
    for (const judged of this.wait.handle(event)) {
      if (judged.type === 'PieceCompleted') this.isDone = true;
      if (judged.type !== 'NoteJudged') continue;
      if (judged.verdict === 'correct') {
        const note = this.chart.notes[judged.noteIndex]!;
        // a key pressed again with no release between (a lost note-off): its last note was held until now
        const before = this.down.get(event.midi);
        if (before !== undefined && this.played[before]!.releaseMs === null) this.played[before]!.releaseMs = event.timeMs;
        this.played[judged.noteIndex] = { midi: note.midi, pressMs: event.timeMs, releaseMs: null, beats: note.dur / PPQ };
        this.down.set(event.midi, judged.noteIndex);
        this.onsets.push({ ms: event.timeMs, beats: note.tick / PPQ });
        result = { verdict: 'correct' };
      } else {
        this.wrongKeys += 1;
        const before = this.played.filter((n) => n !== null).at(-1);
        if (before && before.wrongMs === undefined && event.timeMs - before.pressMs > TOUCH_RULES.slipMs) before.wrongMs = event.timeMs;
        result = { verdict: 'wrong', reason: judged.reason, direction: judged.direction, midi: judged.midi };
      }
    }
    return result;
  }

  /** Every note's touch so far, by chart note. */
  touches(): (NoteTouch | null)[] {
    const played = this.played.filter((n): n is TouchNote => n !== null);
    const known = lineTouches(played, this.choice.touch, this.isDone);
    let k = 0;
    return this.played.map((n) => (n === null ? null : known[k++] ?? null));
  }

  /** The round's usual time per beat so far (ms), for the bands of the notes to come; null before it is known. */
  get paceMs(): number | null {
    return beatMs(this.played.filter((n): n is TouchNote => n !== null));
  }

  /**
   * The live fill (ft_1_60 rule 7): while the last note played is still down, how far it is through its slot, its beats at
   * the round's usual time per beat so far (none for the first note: no pace yet). By chart note; empty once the key is up.
   */
  live(nowMs: number): Map<number, number> {
    const out = new Map<number, number>();
    let last = this.played.length - 1;
    while (last >= 0 && this.played[last] === null) last -= 1;
    const note = last >= 0 ? this.played[last]! : null;
    const beat = this.paceMs;
    if (note === null || note.releaseMs !== null || beat === null || beat <= 0) return out;
    out.set(last, Math.max(0, (nowMs - note.pressMs) / (beat * note.beats)));
    return out;
  }

  /** Whether every note is played and every hold is known (the last key let go). */
  get finished(): boolean {
    return this.isDone && this.touches().every((t) => t !== null);
  }

  /**
   * Pay the round, once, by the share of its notes played with the asked touch (of all its notes, so an unfinished round pays
   * less) and the tempo's evenness, of what the chart's score is worth; a wrong key makes it count for less (as a scale, ft_1_29). A round with no note in the touch pays
   * nothing, as a scale round with no right note (AX-1: the reward is for the touch; nothing is ever taken away).
   */
  settle(): number {
    if (this.isSettled) return 0;
    this.isSettled = true;
    const { right } = this;
    if (right === 0) return 0;
    const how = this.wrongKeys > 0 ? 'missed' : this.isDone ? 'right' : 'left';
    const share = (right / this.chart.notes.length) * steadinessShare(steadinessOf(beatTimes(this.onsets)));
    this.xp = this.pay(this.item, { how, full: shapeFull(this.score), share, counts: Math.max(1, 3 - this.wrongKeys), inWhole: true });
    return this.xp;
  }

  /** The notes played with the asked touch so far. */
  get right(): number {
    return touchCount(this.touches()).right;
  }

  /** What the round's item holds (ft_0_10.AC11). */
  get worth(): ExerciseWorth {
    return { [this.item]: shapeFull(this.score) };
  }

  get settled(): boolean {
    return this.isSettled;
  }

  play(): PlayState {
    return this.wait.getState();
  }

  state(): TouchRoundState {
    const touches = this.touches();
    const { right, judged } = touchCount(touches);
    return { done: this.isDone, touches, right, judged, xp: this.xp };
  }
}
