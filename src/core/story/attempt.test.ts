import { describe, expect, it } from 'vitest';
import { WaitMode, type JudgeEvent, type NoteEvent } from '../judge';
import { barsHeard, beatsKnocked, lampLightsAll, leavesTheKnock, litBars, opens, parseStory, puzzleChart, solvedFlag, spotsIn, Taps, type Puzzle, type Story } from './index.ts';

const HINTS = { noteNames: false, fingers: false };
const storyOf = (play: string, more = ''): Story => parseStory([['a.story', `[part a]
[puzzle door]
at = plaza 0 0 40 40
play = ${play}
clue.et = V
clue.en = C
${more}`]]).story;
const puzzleOf = (play: string, more = ''): Puzzle => storyOf(play, more).parts[0]!.things[0] as Puzzle;
const key = (midi: number, timeMs: number, kind: 'on' | 'off' = 'on'): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'midi' });

const KNOCK = puzzleOf('rhythm 1 1 2 | 1 1 1 r1'), chartOf = (puzzle: Puzzle) => puzzleChart(puzzle, 0, () => undefined)!, chart = chartOf(KNOCK);
const TICKS = chart.notes.map((n) => n.tick / 480);
/** The rhythm knocked on `keys` in turn, a quarter note `beatMs` long; `beats` in place of where the notes stand. */
function knock(beatMs: number, beats: readonly number[] = TICKS, keys: readonly number[] = [60]): JudgeEvent[] {
  const taps = new Taps(), mode = new WaitMode(chart, { hints: HINTS });
  return beats.flatMap((beat, i) => {
    const midi = keys[i % keys.length]!, at = beat * beatMs;
    return [key(midi, at), key(midi, at + beatMs / 2, 'off')].flatMap((e) => taps.heard(e)).flatMap((e) => mode.handle(e));
  });
}

describe('a puzzle being played (ft_1_84)', () => {
  it('ft_1_84.AC10 a rhythm knocked on its beat opens the puzzle, at any steady pace and on any keys', () => {
    for (const beatMs of [350, 600, 1000]) expect(opens(KNOCK.play, chart, knock(beatMs)), String(beatMs)).toBe(true);
    expect(opens(KNOCK.play, chart, knock(600, TICKS, [48, 60, 73]))).toBe(true);
  });

  it('ft_1_84.AC10 even taps, a stop or a rhythm left half way do not', () => {
    expect(opens(KNOCK.play, chart, knock(600, TICKS.map((_, i) => i)))).toBe(false);
    expect(opens(KNOCK.play, chart, knock(600, TICKS.map((beat, i) => (i >= 4 ? beat + 2 : beat))))).toBe(false);
    expect(opens(KNOCK.play, chart, knock(600, TICKS.slice(0, 4)))).toBe(false);
  });

  it('ft_1_84.AC10 two keys at once are one tap, and the next tap ends the one before', () => {
    const taps = new Taps(), heard = (e: NoteEvent) => taps.heard(e).map(({ kind, midi }) => [kind, midi]);
    expect(heard(key(60, 0))).toEqual([['on', 71]]);
    expect(heard(key(64, 20))).toEqual([]);
    expect(heard(key(64, 200, 'off'))).toEqual([]);
    expect(heard(key(62, 500))).toEqual([['off', 71], ['on', 71]]);
    expect(heard(key(60, 550, 'off'))).toEqual([]);
    expect(heard(key(62, 800, 'off'))).toEqual([['off', 71]]);
  });

  it('ft_1_84.AC10 notes open the puzzle once all are played with few wrong keys', () => {
    const puzzle = puzzleOf('notes C4 D4 E4:2 | F4 E4 D4:2'), { play } = puzzle, tune = chartOf(puzzle);
    const played = (...keys: number[]) => {
      const mode = new WaitMode(tune, { hints: HINTS });
      return keys.flatMap((midi, i) => mode.handle(key(midi, i * 500)));
    };
    expect(opens(play, tune, played(60, 62, 64, 65, 64, 62))).toBe(true);
    expect(opens(play, tune, played(60, 62, 64, 65, 64))).toBe(false);
    expect(opens(play, tune, played(61, 60, 61, 62, 65, 64, 66, 65, 66, 64, 62))).toBe(false);
  });

  it('ft_1_84.AC2 a rhythm of fewer than three notes is a mistake, as any two taps would open it', () => {
    const issues = (play: string) => parseStory([['a.story', `[part a]\n[puzzle p]\nat = plaza 0 0 9 9\nplay = ${play}\nclue.et = V\nclue.en = C`]]).issues.map((i) => i.message);
    expect(issues('rhythm 2 2')).toEqual([expect.stringContaining('at least 3 notes')]);
    for (const play of ['rhythm 1 1 2', 'notes C4:4']) expect(issues(play), play).toEqual([]);
  });

  it('ft_1_84.AC11 a small lamp lights the bar being played, and the next one from its last note on; a grown one all', () => {
    expect([0, 1, 2, 3, 5].map((next) => litBars(chart, next))).toEqual([[0], [0], [0, 1], [1], [1]]);
    const lamp = puzzleOf('rhythm 1 1 2', 'tool = lamp 2');
    expect([0, 1, 2, 3].map((step) => lampLightsAll(lamp, step))).toEqual([false, false, true, true]);
    expect(lampLightsAll(KNOCK, 0)).toBe(true);
  });

  it('ft_1_84.AC12 a scene has what is open now, and the line of what is done until something new is on its spot', () => {
    const wait = `done.et = Lahti
done.en = Open
[wait fog]
at = AT
after = door
clue.et = U
clue.en = F`;
    const now = (at: string, solved: string[], scene = 'plaza') => spotsIn(storyOf('rhythm 1 1 2', wait.replace('AT', at)), new Set(solved), scene).map(({ thing, opens: play, line }) => [thing.id, play, line.en]);
    expect(now('plaza 60 0 9 9', [])).toEqual([['door', true, 'C']]);
    expect(now('plaza 60 0 9 9', ['door'])).toEqual([['door', false, 'Open'], ['fog', false, 'F']]);
    expect(now('plaza 5 5 9 9', ['door'])).toEqual([['fog', false, 'F']]);
    expect(now('plaza 60 0 9 9', [], 'knoll')).toEqual([]);
    expect(solvedFlag('door')).toBe('story.door');
  });

  it('ft_1_84.AC14 a small mallet knocks the beat of one bar, a grown one goes on to the last; no other tool knocks', () => {
    const puzzle = puzzleOf('rhythm 1 1 2 | 1 1 1 r1', 'tool = mallet 2');
    expect([0, 1, 2, 3].map((step) => beatsKnocked(puzzle, step))).toEqual([4, 4, 12, 12]);
    expect(beatsKnocked(puzzleOf('rhythm 1 1 1 | 1 2', 'tool = mallet 1\nmeter = 3/4'), 1)).toBe(9);
    expect(beatsKnocked(puzzleOf('rhythm 1 1 2', 'tool = lamp 1'), 3)).toBe(0);
    expect(beatsKnocked(KNOCK, 3)).toBe(0);
  });

  it('ft_1_84.AC14 a small shell sounds the first bar, a grown one all of them; no other tool sounds the notes', () => {
    const puzzle = puzzleOf('notes C4 D4 E4:2 | F4 E4 D4:2', 'tool = shell 1');
    expect([0, 1, 3].map((step) => barsHeard(puzzle, step))).toEqual([1, 2, 2]);
    expect(barsHeard(puzzleOf('notes C4 D4 E4:2', 'tool = lamp 1'), 3)).toBe(0);
  });

  it('ft_1_84.AC14 the knocking gives way once the taps go at a pace of their own', () => {
    expect([null, 1000, 850, 1150].map((ms) => leavesTheKnock(ms, 60))).toEqual([false, false, false, false]);
    expect([700, 1300].map((ms) => leavesTheKnock(ms, 60))).toEqual([true, true]);
  });
});
