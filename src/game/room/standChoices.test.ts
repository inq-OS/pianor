// Covers ft_1_47.AC3.
import { describe, expect, it } from 'vitest';
import skillsJson from '../../../content/curriculum/skills.json';
import { feederScene, standChoicesFor } from './standChoices';

describe('what a skill axis opens (ft_1_47 rule 4)', () => {
  it('ft_1_47.AC3 every axis of the skills table opens a screen that exists', () => {
    for (const axis of skillsJson.axes) expect(feederScene(axis.opens), axis.id).not.toBeNull();
  });

  it('ft_1_47.AC3 the piano opens the piece list, a stand id its trainer, and an unknown id nothing', () => {
    expect(feederScene('piano')).toBe('menu');
    expect(feederScene('ear')).toBe('earTrainer');
    expect(feederScene('nowhere')).toBeNull();
    expect(feederScene(undefined)).toBeNull();
  });
});

describe("the stand's pictures for a player", () => {
  it('ft_1_72.AC10 the transposing trainer is among them, and gone where the teacher switched it off; nothing else changes', () => {
    const ids = (settings: Parameters<typeof standChoicesFor>[0]) => standChoicesFor(settings).map((c) => c.id);
    expect(ids({})).toContain('transpose');
    expect(ids({ transpose: false })).toEqual(ids({}).filter((id) => id !== 'transpose'));
  });
});
