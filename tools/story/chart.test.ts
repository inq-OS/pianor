import { describe, expect, it } from 'vitest';
import { parseStory } from '../../src/core/story';
import { storyLines, storySvg } from './chart';

const thing = (id: string, after = ''): string => `[wait ${id}]\nat = plaza 0 0 9 9\n${after && `after = ${after}\n`}clue.et = U\nclue.en = F\n`;
const chart = (...things: string[]): string => storySvg(parseStory([['a.story', `[part a]\n${things.join('')}`]]).story);
const across = (svg: string): number[] => [...svg.matchAll(/<rect x="(\d+)"/g)].map((box) => Number(box[1]));

describe('the chart of the story (ft_1_84)', () => {
  it('ft_1_84.AC8 a thing stands right of all that comes before it, joined to each', () => {
    const svg = chart(thing('last', 'one two'), thing('one'), thing('two', 'one'));
    const [last, one, two] = across(svg);
    expect(one).toBeLessThan(two!);
    expect(two).toBeLessThan(last!);
    expect(svg.match(/<line /g)).toHaveLength(3);
  });

  it('ft_1_84.AC8 a story the check refuses is drawn as far as it goes, and the drawing ends', () => {
    expect(across(chart(thing('one', 'two'), thing('two', 'one'), thing('three', 'nothing')))).toHaveLength(3);
    expect(across(chart(thing('one'), thing('one')))).toHaveLength(2);
    expect(storyLines({ parts: [] })).toEqual([]);
  });
});
