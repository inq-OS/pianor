// The adventure's parts in content/story can be played to their end (ft_1_84 rule 6).
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { puzzleChart, thingsOf } from '../../src/core/story';
import { storyLines, storySvg } from '../../tools/story/chart';
import { approvedPiece, checkedStory } from '../../tools/story/load';

const { story, report } = checkedStory();

describe('the parts of the story in content/story', () => {
  it('ft_1_84.AC5 a student can only stand still at a wait', () => {
    expect(report.errors.map(({ at, message }) => `${at} ${message}`)).toEqual([]);
  });

  it('ft_1_84.AC7 what each puzzle asks for can be drawn and played', () => {
    for (const thing of thingsOf(story)) if (thing.kind === 'puzzle') expect(chartSchema.safeParse(puzzleChart(thing, 0, approvedPiece)).error?.issues, thing.id).toBeUndefined();
  });

  it('ft_1_84.AC8 the chart names every puzzle and wait, in words and as a picture', () => {
    const words = storyLines(story).join('\n'), picture = storySvg(story);
    for (const { id } of thingsOf(story)) for (const chart of [words, picture]) expect(chart).toContain(id);
  });
});
