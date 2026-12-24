import { describe, expect, it } from 'vitest';
import { chartSchema } from '../chart';
import { checkStory, parseStory, parseStoryPart, playChart, solvedFlag, solvedIn, standings, toolStep, type Puzzle, type Story, type StoryScenes } from './index.ts';

const scenes: StoryScenes = { all: new Set(['plaza', 'docks']), open: new Set(['plaza']) };
/** A puzzle at the `n`th spot of the plaza. */
const puzzle = (id: string, n: number, after = '', more = ''): string => `
[puzzle ${id}]
at = plaza ${n * 20} 10 15 15
${after && `after = ${after}`}
play = rhythm 1 1 2
clue.et = Vihje
clue.en = Clue
${more}`;
const wait = (id: string, n: number, after = ''): string => `
[wait ${id}]
at = plaza ${n * 20} 10 15 15
${after && `after = ${after}`}
clue.et = Udu
clue.en = Fog`;
const story = (...files: string[]): Story => {
  const read = parseStory(files.map((text, i) => [`part-${i + 1}.story`, text]));
  expect(read.issues).toEqual([]);
  return read.story;
};
const messages = (s: Story): string[] => checkStory(s, scenes).errors.map((e) => `${e.at} ${e.message}`);
const met = (s: Story, ...solved: string[]): string[] => [...standings(s, new Set(solved))].filter(([, now]) => now === 'open').map(([id]) => id);

describe('a part of the story as a text file (ft_1_84)', () => {
  it('ft_1_84.AC1 a puzzle and a wait are read with their place, order, tool, play and words', () => {
    const { part, issues } = parseStoryPart(`# remarks and empty lines are skipped
[part boat]
open = yes

[puzzle door]
at      = plaza 188 214 40 30   # where in the picture
tool    = lamp 2
play    = notes C4 F#4:2 r1 | Bb3 D4:3
clue.et = Uksel on märgid.
clue.en = There are marks on the door.
done.et = Uks on lahti.
done.en = The door is open.

[wait fog]
at      = docks 0 0 640 360
after   = door
clue.et = Udu.
clue.en = Fog.
`, 'one.story');
    expect(issues).toEqual([]);
    expect(part).toMatchObject({ id: 'boat', open: true });
    const [door, fog] = part!.things as [Puzzle, unknown];
    expect(door).toMatchObject({
      kind: 'puzzle', id: 'door', part: 'boat', scene: 'plaza', area: { x: 188, y: 214, w: 40, h: 30 }, after: [], from: 'one.story:5',
      tool: { id: 'lamp', step: 2 }, clue: { et: 'Uksel on märgid.', en: 'There are marks on the door.' }, done: { et: 'Uks on lahti.', en: 'The door is open.' },
    });
    expect(door.play.bars.map((bar) => bar.map((n) => [n.beats, n.pitch?.step ?? null, n.pitch?.alter ?? null, n.rest]))).toEqual([
      [[1, 'C', 0, false], [2, 'F', 1, false], [1, null, null, true]],
      [[1, 'B', -1, false], [3, 'D', 0, false]],
    ]);
    expect(fog).toMatchObject({ kind: 'wait', id: 'fog', scene: 'docks', after: ['door'] });
  });

  it('ft_1_84.AC2 every mistake is told at once, each with its line', () => {
    const { issues } = parseStoryPart(`[part boat]
open = maybe
[puzzle Door]
at = plaza 1 2 3 4
[puzzle shed]
at = plaza 1 2 3
play = rhythm 1 1 1
clue.et = Vihje
tool = spoon
colour = red
what is this
[riddle x]
[wait fog]
clue.et = Udu
clue.en = Fog`, 'one.story');
    expect(issues.map((i) => i.at)).toEqual(['one.story:3', 'one.story:10', 'one.story:11', 'one.story:12', 'one.story:2', 'one.story:6', 'one.story:8', 'one.story:7', 'one.story:9', 'one.story:13']);
    expect(issues.map((i) => i.message).join('\n')).toContain('bar 1 holds 3 quarter notes, not 4');
    expect(issues.map((i) => i.message).join('\n')).toContain('"clue" is missing in English (clue.en)');
    expect(parseStoryPart('at = plaza 1 2 3 4', 'two.story')).toMatchObject({ part: null, issues: [{ at: 'two.story:1' }, { at: 'two.story:1' }] });
  });

  it('ft_1_84.AC3 the student meets what comes after what they solved, and what is solved stays so', () => {
    const s = story(`[part a]${puzzle('one', 0)}${puzzle('two', 1)}${puzzle('three', 2, 'one, two')}${wait('fog', 3, 'three')}`);
    expect(met(s)).toEqual(['one', 'two']);
    expect(met(s, 'one')).toEqual(['two']);
    expect(met(s, 'one', 'two')).toEqual(['three']);
    expect(met(s, 'one', 'two', 'three')).toEqual(['fog']);
    // a puzzle written before one that is solved does not close it again
    expect(standings(s, new Set(['three'])).get('fog')).toBe('open');
    expect(solvedIn(['met-kiur', solvedFlag('one')])).toEqual(new Set(['one']));
  });

  it('ft_1_84.AC4 a wait holds until something is written after it, then lifts by itself', () => {
    const first = `[part a]\nopen = yes${puzzle('one', 0)}${wait('fog', 1, 'one')}`;
    expect(met(story(first), 'one')).toEqual(['fog']);
    const next = story(first, `[part b]\nopen = yes${puzzle('two', 1, 'fog')}${wait('ice', 2, 'two')}`);
    expect(met(next, 'one')).toEqual(['two']);
    expect(standings(next, new Set(['one'])).get('fog')).toBe('done');
  });

  it('ft_1_84.AC5 the check passes a story in which a student only ever stands still at a wait', () => {
    expect(messages(story(`[part a]\nopen = yes${puzzle('one', 0)}${puzzle('two', 1)}${wait('fog', 2, 'one two')}`))).toEqual([]);
  });

  it('ft_1_84.AC5 the check names what nobody gets to, what is not there and a story without a wait at its end', () => {
    expect(messages(story(`[part a]${puzzle('one', 0, 'two')}${puzzle('two', 1, 'one')}${wait('fog', 2)}`))).toEqual([expect.stringMatching(/^part-1.story:2 nobody ever gets to "one", "two"/)]);
    expect(messages(story(`[part a]${puzzle('one', 0, 'nothing')}${wait('fog', 1)}`))).toEqual([expect.stringContaining('"one" comes after "nothing", which is not there')]);
    expect(messages(story(`[part a]${puzzle('one', 0)}`))).toEqual([expect.stringContaining('runs out with no [wait]')]);
  });

  it('ft_1_84.AC5 an open part may not need a closed one, nor stand in a closed scene', () => {
    const closed = `[part a]${puzzle('one', 0)}${wait('fog', 1, 'one')}`;
    expect(messages(story(closed, `[part b]\nopen = yes${puzzle('two', 2, 'one')}${wait('ice', 3, 'two')}`))).toEqual([expect.stringContaining('with only the open parts, "two" comes after "one"')]);
    expect(messages(story(`[part a]\nopen = yes\n[wait fog]\nat = docks 0 0 9 9\nclue.et = U\nclue.en = F`))).toEqual([expect.stringContaining('the scene docks is not')]);
  });

  it('ft_1_84.AC5 two things on one spot are told only when both can be open', () => {
    const over = (after: string) => story(`[part a]${puzzle('one', 0)}${puzzle('two', 0, after)}${wait('fog', 2, 'one two')}`);
    expect(messages(over(''))).toEqual([expect.stringContaining('"two" lies over "one" in plaza')]);
    expect(messages(over('one'))).toEqual([]);
    expect(messages(story(`[part a]\n[wait fog]\nat = plaza 630 0 20 9\nclue.et = U\nclue.en = F\n[wait ice]\nat = moon 0 0 9 9\nclue.et = J\nclue.en = I`))).toEqual([expect.stringContaining('past the picture'), expect.stringContaining('no such scene')]);
    expect(messages(story(`[part a]${puzzle('one', 0)}${wait('one', 2)}`))).toContainEqual(expect.stringContaining('the name "one" is taken at part-1.story:2'));
  });

  it('ft_1_84.AC5 puzzles with nothing else open beside them are told, as a stuck student has nowhere else to go', () => {
    const s = story(`[part a]${puzzle('first', 0)}${puzzle('left', 1, 'first')}${puzzle('right', 2, 'first')}${puzzle('last', 3, 'left right')}${wait('fog', 4, 'last')}`);
    expect(checkStory(s, scenes).alone).toEqual(['first', 'last']);
  });

  it('ft_1_84.AC6 a tool grows a step at skill levels 2, 4 and 7', () => {
    expect([1, 2, 3, 4, 6, 7, 30].map(toolStep)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });

  it('ft_1_84.AC7 what is played is a chart like any other, a rhythm on one line of the staff', () => {
    const play = (written: string, meter = '4/4') => (story(`[part a]\n[puzzle p]\nat = plaza 0 0 9 9\nmeter = ${meter}\nplay = ${written}\nclue.et = V\nclue.en = C`).parts[0]!.things[0] as Puzzle).play;
    const knock = playChart('knock', play('rhythm 1 1.5 0.5 | r1 2', '3/4'));
    expect(chartSchema.safeParse(knock).success).toBe(true);
    expect(knock.notes.map((n) => [n.tick, n.dur, n.midi, n.bar])).toEqual([[0, 480, 71, 0], [480, 720, 71, 0], [1200, 240, 71, 0], [1920, 960, 71, 1]]);
    expect(knock.rests).toEqual([{ tick: 1440, dur: 480, track: 'play', voice: 1, bar: 1 }]);
    const low = playChart('low', play('notes C3 D3 E3:2'));
    expect(chartSchema.safeParse(low).success).toBe(true);
    expect([low.tracks[0]!.clef, low.range]).toEqual(['bass', { low: 48, high: 52 }]);
  });
});
