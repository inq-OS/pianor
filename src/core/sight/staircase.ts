/**
 * The staircase of First sight (ft_1_49 rule 10, AX-1): after each counted passage the next frame is one step harder when
 * enough of the latest passages at this frame reached the line, one step easier when enough were under the lower line.
 * Up goes the tempo, then the longer passage, then the next level of the table (whose tempo and bars step back by the two before), so
 * every step down is the exact way back. At a limit (the fastest tempo, the most bars) a step that cannot be taken is
 * skipped, and from such a frame the way back may differ by that step: every frame stays inside the limits. The student
 * or the teacher may set any frame; a step goes on from it. In passages like a piece the music comes from the piece, not from the
 * level, so there the level stays and only the tempo and the length move (`climbing: 'piece'`). Pure.
 */
import type { SightRules } from './rules';

/** A passage's frame: the row of the level table, its bars and its tempo (BPM a quarter); `climb` counts the steps up within the level (0 to 2). */
export interface Frame {
  level: number;
  bars: number;
  bpm: number;
  climb: 0 | 1 | 2;
}

/** A counted passage, as the staircase reads it. */
export interface FrameResult {
  frame: Frame;
  rightOnTime: number;
  pulse: number;
}

export function startFrame(rules: SightRules): Frame {
  return { ...rules.start, climb: 0 };
}

/** A passage's bars as one is written: a length between two (a frame kept from before) takes the longer. */
export function passageBars(bars: number, rules: SightRules): number {
  const { min, max, step } = rules.bars;
  return Math.min(max, min + Math.max(0, Math.ceil((bars - min) / step)) * step);
}

/** The frame to go on from: the one the log keeps, its bars as passages are written now, else the start. */
export function heldFrame(kept: Frame | undefined, rules: SightRules): Frame {
  if (!kept) return startFrame(rules);
  const bars = passageBars(kept.bars, rules);
  // a length taken back takes its step of the climb back with it
  return { ...kept, bars, climb: bars < kept.bars && kept.climb === 2 ? 1 : kept.climb };
}

const same = (a: Frame, b: Frame) => a.level === b.level && a.bars === b.bars && a.bpm === b.bpm;

function up(frame: Frame, rules: SightRules, maxLevel: number): Frame | null {
  const { bpm, bars } = rules;
  if (frame.climb === 0 && frame.bpm + bpm.step <= bpm.max) return { ...frame, bpm: frame.bpm + bpm.step, climb: 1 };
  if (frame.climb <= 1 && frame.bars < bars.max) return { ...frame, bars: Math.min(bars.max, frame.bars + bars.step), climb: 2 };
  if (frame.level >= maxLevel) return null;
  // the next level starts where this one started: the steps of this level are taken back
  return {
    level: frame.level + 1,
    bars: frame.climb === 2 ? Math.max(bars.min, frame.bars - bars.step) : frame.bars,
    bpm: frame.climb >= 1 ? Math.max(bpm.min, frame.bpm - bpm.step) : frame.bpm,
    climb: 0,
  };
}

function down(frame: Frame, rules: SightRules): Frame | null {
  const { bpm, bars } = rules;
  if (frame.climb === 2 && frame.bars > bars.min) return { ...frame, bars: Math.max(bars.min, frame.bars - bars.step), climb: 1 };
  if (frame.climb >= 1 && frame.bpm - bpm.step >= bpm.min) return { ...frame, bpm: frame.bpm - bpm.step, climb: 0 };
  if (frame.level > 1) {
    return { level: frame.level - 1, bars: Math.min(bars.max, frame.bars + bars.step), bpm: Math.min(bpm.max, frame.bpm + bpm.step), climb: 2 };
  }
  // the first level: only the tempo and the length can still go down
  return downLikePiece(frame, rules);
}

/** One step harder in passages like a piece: faster, then longer, then faster again at the shorter length. */
function upLikePiece(frame: Frame, rules: SightRules): Frame | null {
  const { bpm, bars } = rules;
  if (frame.climb === 1 && frame.bars < bars.max) return { ...frame, bars: Math.min(bars.max, frame.bars + bars.step), climb: 2 };
  if (frame.bpm + bpm.step > bpm.max) return frame.bars < bars.max ? { ...frame, bars: Math.min(bars.max, frame.bars + bars.step), climb: 2 } : null;
  return { ...frame, bars: frame.climb === 2 ? Math.max(bars.min, frame.bars - bars.step) : frame.bars, bpm: frame.bpm + bpm.step, climb: 1 };
}

/** One step easier in passages like a piece: shorter, then slower; a long passage the student chose is slowed first, then shortened. */
function downLikePiece(frame: Frame, rules: SightRules): Frame | null {
  const { bpm, bars } = rules;
  if (frame.climb === 2 && frame.bars > bars.min) return { ...frame, bars: Math.max(bars.min, frame.bars - bars.step), climb: 1 };
  if (frame.bpm - bpm.step >= bpm.min) return { ...frame, bpm: frame.bpm - bpm.step, climb: 0 };
  return frame.bars > bars.min ? { ...frame, bars: Math.max(bars.min, frame.bars - bars.step), climb: 0 } : null;
}

/** What a step moves: all three in the level's own passages, the tempo and the length alone in passages like a piece. */
export type Climbing = 'level' | 'piece';

/** The frame of the next passage, from the counted passages so far (oldest first), and which way it stepped. */
export function nextFrame(frame: Frame, history: readonly FrameResult[], rules: SightRules, maxLevel: number, climbing: Climbing = 'level'): { frame: Frame; step: 'up' | 'down' | null } {
  // the passages since the student came to this frame: what was played here before a step is no evidence for the next one
  const here = history.slice(history.map((r) => same(r.frame, frame)).lastIndexOf(false) + 1);
  const latestUp = here.slice(-rules.up.of);
  if (latestUp.filter((r) => r.rightOnTime >= rules.up.rightOnTime && r.pulse >= rules.up.pulse).length >= rules.up.need) {
    const next = climbing === 'piece' ? upLikePiece(frame, rules) : up(frame, rules, maxLevel);
    return next ? { frame: next, step: 'up' } : { frame, step: null };
  }
  const latestDown = here.slice(-rules.down.of);
  if (latestDown.filter((r) => r.rightOnTime < rules.down.rightOnTime).length >= rules.down.need) {
    const next = climbing === 'piece' ? downLikePiece(frame, rules) : down(frame, rules);
    return next ? { frame: next, step: 'down' } : { frame, step: null };
  }
  return { frame, step: null };
}
