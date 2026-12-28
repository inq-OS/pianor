// Covers ft_1_82.AC36 (how much of its music a character plays, by its level with the student).
import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/music/tunes.json';
import voicesJson from '../../../content/music/voices.json';
import manner from '../../../content/voices/fisherman/manner.json';
import lines from '../../../content/voices/fisherman/sayings.json';
import { mulberry32 } from '../random';
import { tunesFileSchema } from '../sound/music';
import { planVoices, startVoices, voicesFileSchema } from '../sound/sceneVoices';
import { humFrom, linesBy, parseManner, parseSayings, playingAt, shareOf, SKILL_RULES } from './index';

const TUNE = tunesFileSchema.parse(tunesJson).tunes[0]!;
const { voices } = voicesFileSchema.parse(voicesJson);
const sayings = parseSayings(lines);
const repertoires = new Map([[sayings.id, { sayings, manner: parseManner(manner) }]]);

/** Whether each of the first `phrases` over the tune was played, and which tunes were, with a character of `level`. */
function played(level: number, phrases: number, { seed = 1, student = -1 } = {}): { sounds: boolean[]; tunes: Set<string> } {
  const state = startVoices(), rng = mulberry32(seed), hum = humFrom(repertoires);
  let at = 0;
  const turns = Array.from({ length: phrases }, (_, i) => {
    const { seconds, turn } = planVoices(TUNE, i + 1, at, ['fisherman'], voices, state, rng, { hum, playingOf: () => playingAt(level), ...(i === student ? { student: [{ at: 0, len: 1, midi: 60 }, { at: 1, len: 1, midi: 62 }, { at: 2, len: 1, midi: 64 }] } : {}) });
    at += seconds;
    return turn;
  });
  return { sounds: turns.map((t) => t !== null), tunes: new Set(turns.flatMap((t) => (t?.tune === undefined ? [] : [t.tune]))) };
}

describe('how a character\'s playing grows (ft_1_82 rule 25)', () => {
  it('ft_1_82.AC36 a tune is two lines long at first, and each level gives more until nothing is held back', () => {
    expect(playingAt(1)).toEqual({ lines: 2, pause: 2, share: 0, along: false });
    expect(playingAt(0)).toEqual(playingAt(1));
    expect(playingAt(SKILL_RULES.full)).toEqual({ lines: 6, pause: 0, share: 1, along: true });
    expect(playingAt(40)).toEqual(playingAt(SKILL_RULES.full));
    for (let level = 1; level < SKILL_RULES.full; level++) {
      const [now, next] = [playingAt(level), playingAt(level + 1)];
      expect(next.lines).toBeGreaterThanOrEqual(now.lines);
      expect(next.pause).toBeLessThanOrEqual(now.pause);
      expect(next.share).toBeGreaterThan(now.share);
    }
  });

  it('ft_1_82.AC36 one of the lowest level plays two phrases and leaves two to the piano, one of the full level plays on', () => {
    expect(played(1, 8).sounds).toEqual([true, true, false, false, true, true, false, false]);
    expect(played(SKILL_RULES.full, 12).sounds).not.toContain(false);
  });

  it('ft_1_82.AC36 a pause ends at once when the student waits for an answer', () => {
    expect(played(1, 4, { student: 2 }).sounds.slice(0, 3)).toEqual([true, true, true]);
  });

  it('ft_1_82.AC36 few tunes come round at the lowest level, its call among them, and more later', () => {
    const { call } = parseManner(manner), few = new Set(linesBy(sayings, call, 0).map((l) => l.tune));
    expect(few.size).toBe(SKILL_RULES.tunes);
    expect(few).toContain(call);
    expect(linesBy(sayings, call, 1)).toBe(sayings.lines);
    const tunes = (level: number) => new Set([1, 2, 3].flatMap((seed) => [...played(level, 60, { seed }).tunes]));
    for (const tune of tunes(1)) expect([...few].some((t) => tune.includes(t)), tune).toBe(true);
    expect(tunes(SKILL_RULES.full).size).toBeGreaterThan(tunes(1).size);
  });

  it('ft_1_82.AC36 whoever is not far enough yet plays along with nobody', () => {
    const withLevel = (level: number) => {
      const state = startVoices(), rng = mulberry32(2), hum = humFrom(repertoires), two = [voices.find((v) => v.character === 'fisherman')!, { ...voices.find((v) => v.character === 'fisherman')!, character: 'other' }];
      return Array.from({ length: 40 }, (_, i) => planVoices(TUNE, i + 1, i * 8, ['fisherman', 'other'], two, state, rng, { hum, playingOf: () => playingAt(level) }).joins).filter(Boolean).length;
    };
    expect(withLevel(SKILL_RULES.along - 1)).toBe(0);
    expect(withLevel(SKILL_RULES.full)).toBeGreaterThan(0);
  });

  it('a share of a list keeps its first ones and at least so many', () => {
    expect(shareOf([1, 2, 3, 4], 0.5)).toEqual([1, 2]);
    expect(shareOf([1, 2, 3, 4], 0, 1)).toEqual([1]);
  });
});
