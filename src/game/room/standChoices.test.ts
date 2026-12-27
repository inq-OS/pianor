// Covers ft_1_47.AC3 and ft_1_97.AC7.
import { describe, expect, it } from 'vitest';
import skillsJson from '../../../content/curriculum/skills.json';
import { HELP_LEADS } from '../../core/help/topics';
import { SCREEN_TOPICS } from '../help/screens';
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
  it('ft_1_97.AC7 the help tells of each picture with the words of the screen it opens', () => {
    for (const { id, scene } of standChoicesFor({}, true)) expect((HELP_LEADS.exercises as Record<string, string>)[id], id).toBe(SCREEN_TOPICS[scene]);
  });

  it('ft_1_72.AC10 ft_1_75.AC6 ft_1_76.AC6 ft_1_77.AC6 ft_1_91.AC6 ft_1_92.AC6 ft_1_96.AC6 ft_1_78.AC7 ft_1_81.AC17 transposing, endings, major and minor, a steady beat, a slow pace, joining notes, notes by ear, rhythms and the backing tracks are among them, and each gone where the teacher switched it off; nothing else changes', () => {
    const ids = (settings: Parameters<typeof standChoicesFor>[0]) => standChoicesFor(settings, false).map((c) => c.id);
    expect(ids({})).toContain('transpose');
    expect(ids({ transpose: false })).toEqual(ids({}).filter((id) => id !== 'transpose'));
    expect(ids({})).toContain('ending');
    expect(ids({ ending: false })).toEqual(ids({}).filter((id) => id !== 'ending'));
    expect(ids({})).toContain('modes');
    expect(ids({ modes: false })).toEqual(ids({}).filter((id) => id !== 'modes'));
    expect(ids({})).toContain('steady');
    expect(ids({ steady: false })).toEqual(ids({}).filter((id) => id !== 'steady'));
    expect(ids({})).toEqual(expect.arrayContaining(['joined', 'byEar', 'slow']));
    expect(ids({ byEar: false })).toEqual(ids({}).filter((id) => id !== 'byEar'));
    expect(ids({ slow: false })).toEqual(ids({}).filter((id) => id !== 'slow'));
    expect(ids({ joined: false })).toEqual(ids({}).filter((id) => id !== 'joined'));
    expect(ids({})).toContain('rhythm');
    expect(ids({ rhythm: false })).toEqual(ids({}).filter((id) => id !== 'rhythm'));
    expect(ids({})).toContain('backing');
    expect(ids({ backing: false })).toEqual(ids({}).filter((id) => id !== 'backing'));
  });

  it('ft_1_83.AC5 the band is there once a musician has joined it, and never before', () => {
    const ids = (hasBand: boolean) => standChoicesFor({}, hasBand).map((c) => c.id);
    expect(ids(false)).not.toContain('band');
    expect(ids(true).filter((id) => id !== 'band')).toEqual(ids(false));
    expect(ids(true)).toContain('band');
  });
});
