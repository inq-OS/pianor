import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { SNIPPET_RULES, goalReached, snippetChart, snippetHand, snippetResting, parseSnippet, snippetAfterLap, snippetFits, snippetGoalMark, snippetPractice, startProgress, type Snippet, type SnippetProgress } from './snippet';

const snippet: Snippet = { piece: 'au-clair', from: 3, to: 4, startBpm: 120, stepBpm: 5, goalBpm: 144, goalLaps: 8 };

/** Laps played in order, each clean or not, from the start. */
function play(laps: readonly boolean[], s: Snippet = snippet): SnippetProgress {
  return laps.reduce((p, clean) => snippetAfterLap(s, p, clean), startProgress(s));
}

describe('snippet missions: the snippet (ft_Y_21)', () => {
  it('ft_Y_21.AC1 a snippet with its piece, bars, start, step, goal tempo and goal laps validates', () => {
    expect(parseSnippet(snippet)).toEqual(snippet);
    expect(parseSnippet({ ...snippet, hand: 'right' })).toEqual({ ...snippet, hand: 'right' });
    expect(parseSnippet({ ...snippet, stepBpm: 1, goalBpm: 120, goalLaps: 1 })).toBeDefined();
  });

  it('ft_Y_21.AC1 a step over the most, a goal tempo below the start, reversed bars or a goal of no laps are refused', () => {
    expect(parseSnippet({ ...snippet, stepBpm: SNIPPET_RULES.maxStepBpm + 1 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, stepBpm: 0 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, goalBpm: 110 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, from: 5, to: 4 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, from: 0 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, goalLaps: 0 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, goalLaps: SNIPPET_RULES.maxGoalLaps + 1 })).toBeUndefined();
    expect(parseSnippet({ ...snippet, words: 'play it' })).toBeUndefined();
  });

  it('ft_Y_21.AC1 bars outside the piece are refused', () => {
    expect(snippetFits(snippet, 4)).toBe(true);
    expect(snippetFits(snippet, 3)).toBe(false);
  });
});

describe('snippet missions: the laps (ft_Y_21)', () => {
  it('ft_Y_21.AC3 below the goal tempo a clean lap steps the tempo up by the step, never past the goal', () => {
    expect(startProgress(snippet)).toEqual({ bpm: 120, streak: 0 });
    expect(play([true])).toEqual({ bpm: 125, streak: 0 });
    expect(play([true, true, true, true])).toEqual({ bpm: 140, streak: 0 });
    expect(play([true, true, true, true, true])).toEqual({ bpm: 144, streak: 0 });
  });

  it('ft_Y_21.AC3 a lap that is not clean keeps the tempo and takes nothing away', () => {
    expect(play([true, false])).toEqual({ bpm: 125, streak: 0 });
    expect(play([true, false, false, true])).toEqual({ bpm: 130, streak: 0 });
  });

  it('ft_Y_21.AC4 at the goal tempo each clean lap adds one, and a lap that is not clean starts the count again', () => {
    const atGoal = [true, true, true, true, true];
    expect(play([...atGoal, true, true, true])).toEqual({ bpm: 144, streak: 3 });
    expect(play([...atGoal, true, true, true, false])).toEqual({ bpm: 144, streak: 0 });
    expect(play([...atGoal, true, true, false, true])).toEqual({ bpm: 144, streak: 1 });
  });

  it('ft_Y_21.AC4 the goal laps in a row at the goal tempo reach the goal, and a reached goal stays reached', () => {
    const atGoal = [true, true, true, true, true];
    const seven = play([...atGoal, ...Array<boolean>(7).fill(true)]);
    expect(goalReached(snippet, seven)).toBe(false);
    const eight = snippetAfterLap(snippet, seven, true);
    expect(goalReached(snippet, eight)).toBe(true);
    expect(snippetAfterLap(snippet, eight, false)).toEqual(eight);
    expect(snippetAfterLap(snippet, eight, true)).toEqual(eight);
  });

  it('ft_Y_21.AC4 a snippet whose goal tempo is its start counts from the first lap', () => {
    const flat = { ...snippet, goalBpm: 120, goalLaps: 2 };
    expect(goalReached(flat, play([true, true], flat))).toBe(true);
    expect(goalReached(flat, play([true, false, true], flat))).toBe(false);
  });

  it('ft_Y_21.AC4 the goal is never reached in fewer clean laps than the steps up plus the goal laps (AX-1)', () => {
    for (const s of [snippet, { ...snippet, stepBpm: 1 }, { ...snippet, startBpm: 60, goalBpm: 61, goalLaps: 1 }]) {
      const steps = Math.ceil((s.goalBpm - s.startBpm) / s.stepBpm);
      let p = startProgress(s);
      let laps = 0;
      while (!goalReached(s, p)) {
        p = snippetAfterLap(s, p, true);
        laps += 1;
      }
      expect(laps).toBe(steps + s.goalLaps);
    }
  });
});

describe('snippet missions: the snippet in practice (ft_Y_21)', () => {
  it('ft_Y_21.AC5 a snippet opens as its bars (0-based) at the tempo it stands at, as a percent of the piece', () => {
    expect(snippetPractice(snippet, { bpm: 120, streak: 0 }, 96)).toEqual({ section: { first: 2, last: 3 }, percent: 125 });
    expect(snippetPractice(snippet, { bpm: 144, streak: 3 }, 144)).toEqual({ section: { first: 2, last: 3 }, percent: 100 });
  });

  it('ft_Y_21.AC5 the goal is shown as symbols: the goal tempo, and at it the clean laps in a row of the goal', () => {
    expect(snippetGoalMark(snippet, { bpm: 125, streak: 0 })).toBe('→♩144 ✓8');
    expect(snippetGoalMark(snippet, { bpm: 144, streak: 3 })).toBe('✓3/8');
    // core_09.AC74: counted in the beat of a 6/8 piece
    expect(snippetGoalMark(snippet, { bpm: 125, streak: 0 }, 1.5)).toBe('→♩·96 ✓8');
    expect(snippetGoalMark(snippet, { bpm: 144, streak: 8 })).toBe('✓8/8');
  });
});

describe('snippet missions: one hand (ft_Y_21 rule 1)', () => {
  /** Four bars, the right hand and the left hand each a quarter at the start of every bar. */
  const piece = chartWith(Array.from({ length: 4 }, (_, bar) => [
    { tick: bar * 1920, dur: 480, midi: 64 + bar, track: 'rh' },
    { tick: bar * 1920, dur: 480, midi: 48 + bar, track: 'lh' },
  ]).flat());
  const played = (s: Snippet) => {
    const chart = snippetChart(piece, s);
    const plays = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    return chart.notes.filter((n) => plays.has(n.track)).map((n) => n.midi);
  };

  it('ft_Y_21.AC5 a snippet plays its bars with both hands, or only the hand the teacher picked', () => {
    expect(played(snippet)).toEqual([66, 50, 67, 51]);
    expect(played({ ...snippet, hand: 'right' })).toEqual([66, 67]);
    expect(played({ ...snippet, hand: 'left' })).toEqual([50, 51]);
  });

  it('ft_Y_21.AC5 a hand with no notes in the bars is not asked for: the bars are played as written', () => {
    const rightOnly = chartWith([0, 1, 2, 3].map((bar) => ({ tick: bar * 1920, dur: 480, midi: 64 + bar, track: 'rh' })));
    const left = { ...snippet, hand: 'left' as const };
    expect(snippetChart(rightOnly, left).notes.map((n) => n.midi)).toEqual([66, 67]);
    expect(snippetChart(rightOnly, left).tracks.find((t) => t.id === 'rh')?.role).toBe('play');
    expect(snippetResting(rightOnly, left)).toEqual([]);
    // the hand that plays, as the teacher's page shows it
    expect(snippetHand(rightOnly, left)).toBeUndefined();
    expect(snippetHand(piece, left)).toBe('left');
    expect(snippetHand(piece, snippet)).toBeUndefined();
  });

  it('ft_Y_21.AC5 the other hand rests on its own staff, drawn to be read; with both hands none rests', () => {
    expect(snippetResting(piece, snippet)).toEqual([]);
    expect(snippetResting(piece, { ...snippet, hand: 'right' })).toEqual(['lh']);
    expect(snippetResting(piece, { ...snippet, hand: 'left' })).toEqual(['rh']);
  });
});
