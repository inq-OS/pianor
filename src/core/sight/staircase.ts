/**
 * The staircase of First sight (ft_1_49 rule 10, AX-1): after each counted passage the next frame is one step harder when
 * enough of the latest passages at this frame reached the line, one step easier when enough were under the lower line.
 * Up goes the tempo, then a bar, then the next level of the table (whose tempo and bars step back by the two before), so
 * every step down is the exact way back. At a limit (the fastest tempo, the most bars) a step that cannot be taken is
 * skipped, and from such a frame the way back may differ by that step: every frame stays inside the limits. The student
 * or the teacher may set any frame; a step goes on from it. Pure.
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

const same = (a: Frame, b: Frame) => a.level === b.level && a.bars === b.bars && a.bpm === b.bpm;

function up(frame: Frame, rules: SightRules, maxLevel: number): Frame | null {
  const { bpm, bars } = rules;
  if (frame.climb === 0 && frame.bpm + bpm.step <= bpm.max) return { ...frame, bpm: frame.bpm + bpm.step, climb: 1 };
  if (frame.climb <= 1 && frame.bars < bars.max) return { ...frame, bars: frame.bars + 1, climb: 2 };
  if (frame.level >= maxLevel) return null;
  // the next level starts where this one started: the steps of this level are taken back
  return {
    level: frame.level + 1,
    bars: frame.climb === 2 ? Math.max(bars.min, frame.bars - 1) : frame.bars,
    bpm: frame.climb >= 1 ? Math.max(bpm.min, frame.bpm - bpm.step) : frame.bpm,
    climb: 0,
  };
}

function down(frame: Frame, rules: SightRules): Frame | null {
  const { bpm, bars } = rules;
  if (frame.climb === 2 && frame.bars > bars.min) return { ...frame, bars: frame.bars - 1, climb: 1 };
  if (frame.climb >= 1 && frame.bpm - bpm.step >= bpm.min) return { ...frame, bpm: frame.bpm - bpm.step, climb: 0 };
  if (frame.level > 1) {
    return { level: frame.level - 1, bars: Math.min(bars.max, frame.bars + 1), bpm: Math.min(bpm.max, frame.bpm + bpm.step), climb: 2 };
  }
  // the first level: only the tempo can still go down
  return frame.bpm - bpm.step >= bpm.min ? { ...frame, bpm: frame.bpm - bpm.step, climb: 0 } : null;
}

/** The frame of the next passage, from the counted passages so far (oldest first), and which way it stepped. */
export function nextFrame(frame: Frame, history: readonly FrameResult[], rules: SightRules, maxLevel: number): { frame: Frame; step: 'up' | 'down' | null } {
  const here = history.filter((r) => same(r.frame, frame));
  const latestUp = here.slice(-rules.up.of);
  if (latestUp.filter((r) => r.rightOnTime >= rules.up.rightOnTime && r.pulse >= rules.up.pulse).length >= rules.up.need) {
    const next = up(frame, rules, maxLevel);
    return next ? { frame: next, step: 'up' } : { frame, step: null };
  }
  const latestDown = here.slice(-rules.down.of);
  if (latestDown.filter((r) => r.rightOnTime < rules.down.rightOnTime).length >= rules.down.need) {
    const next = down(frame, rules);
    return next ? { frame: next, step: 'down' } : { frame, step: null };
  }
  return { frame, step: null };
}
