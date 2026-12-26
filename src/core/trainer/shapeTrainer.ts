/**
 * Play a scale or a chord (ft_1_29 slice A). The student picks a key, a shape and a hand; the shape is drawn as a chart
 * and played in Wait mode, as a piece is: the cursor waits for the right key. Around Wait mode the trainer's rules of
 * ft_0_17: three lives, a wrong key costs one and says why. The round pays once, when it ends or is left (`settle`): for the
 * notes played right, by what the chart is worth (`payScore`, which counts the key's sharps or flats) and by how even the
 * tempo was (`core/trainer/evenness.ts`), so a lost round keeps the XP of the notes it got. Pure: no DOM, no engine. Never saved.
 */
import { TRAINER_LIVES } from './lives';
import type { Chart, ChartNote } from '../chart/schema.ts';
import { spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { KeyMode } from '../editor/key.ts';
import { WaitMode } from '../judge/wait.ts';
import type { PlayMode } from '../judge/types.ts';
import { onPianoKeys } from '../piano/standIn.ts';
import type { NoteEvent, PlayState, WrongReason } from '../judge/types.ts';
import { scaleSpellings } from './scaleChart.ts';
import { flatExercisePay, type ExercisePay, type ExerciseWorth } from '../progression/exercisePay.ts';
import { shapeFull, steadinessOf, steadinessShare, steadyPercent } from '../progression/trainerReward.ts';
import { payScore } from '../progression/payRuler.ts';
import { beatTimes, type Onset } from './evenness.ts';
import { shapeItem } from './trainerItems.ts';

/** The right answers a clean round counts for in its item's run (ft_0_10.AC11): a scale is many notes. */
const SHAPE_COUNTS = 3;

export type Shape = 'scale' | 'triad';
export type ShapeHand = 'RH' | 'LH';

export interface ShapeChoice {
  /** The key as sharps (positive) or flats (negative), -7 to 7. */
  fifths: number;
  mode: KeyMode;
  shape: Shape;
  hand: ShapeHand;
}

/** The widest signature either way: seven sharps or flats. */
const MOST_FIFTHS = 7;
const BEATS_PER_BAR = 4;
const BAR = BEATS_PER_BAR * PPQ;
/** The tonic's octave for the right hand: from middle C up, on the treble staff. */
const RH_OCTAVE = 4;
/**
 * AX-3 provisional: the left hand plays an octave and a bit lower, on the bass staff: a tonic from C to E in octave 3, from F
 * to B in octave 2, so no scale climbs more than a few ledger lines above the bass staff.
 */
const LH_LOW_TONICS = new Set(['F', 'G', 'A', 'B']);

/** The key a fifth up (`step` 1) or down (-1) around the circle of fifths; past seven sharps it comes round to seven flats. */
export function nextShapeKey(fifths: number, step: 1 | -1): number {
  const span = 2 * MOST_FIFTHS + 1;
  return ((((fifths + MOST_FIFTHS + step) % span) + span) % span) - MOST_FIFTHS;
}

/** The eight notes of the key's scale, tonic to tonic, in the octave the hand plays it in. */
export function handScale(fifths: number, mode: KeyMode, hand: ShapeHand): Spelling[] {
  if (hand === 'RH') return scaleSpellings(fifths, mode, RH_OCTAVE);
  const tonic = scaleSpellings(fifths, mode)[0]!.step;
  return scaleSpellings(fifths, mode, LH_LOW_TONICS.has(tonic) ? RH_OCTAVE - 2 : RH_OCTAVE - 1);
}

/**
 * The shape as a chart in 4/4 on one staff of the chosen hand. A scale: one octave up and down again in quarters, the last
 * tonic a half note (four bars). A triad: the tonic, third and fifth one by one, a rest, then the three together as a half
 * note (two bars). The major scale, and the natural minor for a minor key (`scaleSpellings`).
 */
export function shapeChart(choice: ShapeChoice): Chart {
  const scale = handScale(choice.fifths, choice.mode, choice.hand);
  const track = 'play';
  const note = (spelling: Spelling, tick: number, dur: number): ChartNote => ({ tick, dur, midi: spellingToMidi(spelling), spelling, track, voice: 1, bar: Math.floor(tick / BAR) });
  let notes: ChartNote[];
  let rests: Chart['rests'];
  if (choice.shape === 'scale') {
    const upAndDown = [...scale, ...scale.slice(0, -1).reverse()];
    notes = upAndDown.map((s, k) => note(s, k * PPQ, k === upAndDown.length - 1 ? 2 * PPQ : PPQ));
    rests = [];
  } else {
    const triad = [scale[0]!, scale[2]!, scale[4]!];
    notes = [...triad.map((s, k) => note(s, k * PPQ, PPQ)), ...triad.map((s) => note(s, BAR, 2 * PPQ))];
    rests = [{ tick: 3 * PPQ, dur: PPQ, track, voice: 1, bar: 0 }, { tick: BAR + 2 * PPQ, dur: 2 * PPQ, track, voice: 1, bar: 1 }];
  }
  const bars = Math.max(...notes.map((n) => n.bar), ...rests.map((r) => r.bar)) + 1;
  const midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2,
    id: 'shape-trainer',
    contentVersion: 1,
    title: choice.shape === 'scale' ? 'Scale' : 'Triad',
    level: 1,
    ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 80 }],
    meterMap: [{ tick: 0, num: BEATS_PER_BAR, den: 4 }],
    keyMap: [{ tick: 0, fifths: choice.fifths, mode: choice.mode }],
    tracks: [{ id: track, role: 'play', hand: choice.hand, clef: choice.hand === 'RH' ? 'treble' : 'bass' }],
    notes,
    rests,
    bars: Array.from({ length: bars }, (_, index) => ({ index, startTick: index * BAR, endTick: (index + 1) * BAR })),
    phrases: [{ name: choice.shape, startBar: 0, endBar: bars - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** What a scale or a triad holds (ft_0_10.AC11), by its item. */
export const shapeWorth = (choice: ShapeChoice): ExerciseWorth => ({ [shapeItem(choice)]: shapeFull(payScore(shapeChart(choice))) });

export type ShapeOutcome = 'playing' | 'won' | 'lost';

export interface ShapeRoundState {
  lives: number;
  /** The XP the round paid: 0 until it is settled. */
  xp: number;
  /** The notes played right this round. */
  right: number;
  outcome: ShapeOutcome;
  /** How even the tempo was, whole percent; null when too few times were measured. */
  even: number | null;
}

export type ShapePress =
  | { verdict: 'correct'; firstTry: boolean }
  /** Why the key was wrong and the key played, for its mark on the staff (ft_1_29.AC1, d312). */
  | { verdict: 'wrong'; reason: WrongReason; direction: 'higher' | 'lower'; midi: number }
  /** A key let go, or a key of the chord pressed again: nothing is judged. */
  | { verdict: 'ignored' }
  | { verdict: 'over' };

/** One round of a shape: Wait mode with three lives. The same chart, the same round. */
export class ShapeRound {
  private readonly wait: PlayMode;
  /** The hearts this round began with, whatever is set meanwhile. */
  private readonly fullLives = TRAINER_LIVES.shape;
  private lives = this.fullLives;
  private xp = 0;
  private right = 0;
  /** Notes played once their keys were lit (ft_1_61 rule 20). */
  private given = 0;
  private outcome: ShapeOutcome = 'playing';
  private isSettled = false;
  private readonly onsets: Onset[] = [];
  private readonly score: number;

  /** `item` names the shape (`shape:...`): the round is one answer of it, paid by `pay` when settled (ft_0_10 reward signals). */
  constructor(readonly chart: Chart, private readonly item = 'shape', private readonly pay: ExercisePay = flatExercisePay) {
    this.wait = onPianoKeys(chart, new WaitMode(chart));
    this.score = payScore(chart);
  }

  /** One key. `lit`: the awaited keys were lit (ft_1_61 rule 20), so a right one goes on but is not counted as played right. */
  press(event: NoteEvent, lit = false): ShapePress {
    if (this.outcome !== 'playing') return { verdict: 'over' };
    let result: ShapePress = { verdict: 'ignored' };
    for (const judged of this.wait.handle(event)) {
      if (judged.type === 'PieceCompleted') this.outcome = 'won';
      if (judged.type !== 'NoteJudged') continue;
      if (judged.verdict === 'correct') {
        if (lit) this.given += 1;
        else this.right += 1;
        // the time of each moment of the chart, the first key of a chord: how even the tempo was is read from them
        const beats = this.chart.notes[judged.noteIndex]!.tick / PPQ;
        if (this.onsets.length === 0 || this.onsets.at(-1)!.beats !== beats) this.onsets.push({ ms: event.timeMs, beats });
        result = { verdict: 'correct', firstTry: judged.firstTry && !lit };
      } else {
        this.lives -= 1;
        if (this.lives === 0) this.outcome = 'lost';
        result = { verdict: 'wrong', reason: judged.reason, direction: judged.direction, midi: judged.midi };
      }
    }
    return result;
  }

  /**
   * Pay the round, once, by the share of its notes played right and by the tempo's evenness, of what the chart's score is worth.
   * A clean round counts for three right answers, and each wrong key or lit note for one fewer (ft_0_10.AC11). Called when the round is over or left; a round with no right note pays nothing. Returns the XP paid.
   */
  settle(): number {
    if (this.isSettled) return 0;
    this.isSettled = true;
    if (this.right === 0) return 0;
    const share = this.right / this.chart.notes.length;
    const slips = this.fullLives - this.lives + this.given;
    const how = slips > 0 ? 'missed' : this.outcome === 'won' ? 'right' : 'left';
    this.xp = this.pay(this.item, { how, full: shapeFull(this.score), share: share * steadinessShare(steadinessOf(beatTimes(this.onsets))), counts: Math.max(1, SHAPE_COUNTS - slips), inWhole: true });
    return this.xp;
  }

  /** No wrong key and no lit note so far. */
  get clean(): boolean {
    return this.lives === this.fullLives && this.given === 0;
  }

  /** What the round's item holds (ft_0_10.AC11). */
  get worth(): ExerciseWorth {
    return { [this.item]: shapeFull(this.score) };
  }

  /** Whether the round was settled (paid or found to have nothing to pay). */
  get settled(): boolean {
    return this.isSettled;
  }

  /** The judge's state, for the staff: the notes played and the ones awaited. */
  play(): PlayState {
    return this.wait.getState();
  }

  state(): ShapeRoundState {
    return { lives: this.lives, xp: this.xp, right: this.right, outcome: this.outcome, even: steadyPercent(beatTimes(this.onsets)) };
  }
}
