import { describe, expect, it } from 'vitest';
import tunesJson from '../../content/music/tunes.json';
import { SCENE_VOICES, shippedDials, shippedHum } from '../../src/game/humming';
import { DIALS } from '../../src/core/character/nature';
import { planAudition, soundsAlike, AUDITION } from '../../src/core/sound/audition';
import { tunesFileSchema } from '../../src/core/sound/music';

const tune = tunesFileSchema.parse(tunesJson).tunes.find((t) => t.id === AUDITION.tune)!;
const hummers = SCENE_VOICES.filter((v) => shippedDials(v.character));

describe('hearing a character by the dials being turned (ft_1_82)', () => {
  it('ft_1_82.AC14 the same dials sound the same every time, a phrase over each chord', () => {
    expect(hummers.length).toBeGreaterThan(1);
    for (const voice of hummers) {
      const plan = () => planAudition(tune, voice, shippedDials(voice.character)!, shippedHum());
      expect(plan(), voice.character).toEqual(plan());
      expect(plan().turns, voice.character).toHaveLength(AUDITION.phrases);
      // the first phrase begins with the piano's first chord
      expect(plan().tune.chords[0]).toEqual(tune.chords[1]);
      expect(plan().turns[0]!.notes[0]!.at).toBeLessThan(1);
    }
  });

  it('ft_1_82.AC14 every dial turned from end to end is heard, for every character', () => {
    for (const { character } of hummers) for (const dial of DIALS) {
      const voice = hummers.find((v) => v.character === character)!;
      const at = (value: number) => planAudition(tune, voice, { ...shippedDials(character)!, [dial]: value }, shippedHum()).turns;
      expect(at(0), `${character} ${dial}`).not.toEqual(at(1));
    }
  });

  it('ft_1_82.AC14 most steps of a dial change what is heard, and a step that does not is known', () => {
    const hum = shippedHum();
    const steps = hummers.flatMap((voice) => DIALS.flatMap((dial) => {
      const heard = Array.from({ length: 11 }, (_, tenths) => JSON.stringify(planAudition(tune, voice, { ...shippedDials(voice.character)!, [dial]: tenths / 10 }, hum).turns));
      return heard.slice(1).map((now, i) => now === heard[i]);
    }));
    expect(steps.filter((alike) => !alike).length / steps.length).toBeGreaterThan(0.6);
    const own = shippedDials(hummers[0]!.character)!;
    expect(soundsAlike(tune, hummers[0]!, own, { ...own }, hum)).toBe(true);
    expect(soundsAlike(tune, hummers[0]!, own, { ...own, firm: 1 }, hum)).toBe(false);
    // every step of every dial of all of them: slow where the run counts what it covers
  }, 90_000);

  it('ft_1_82.AC14 it is heard by the dials given, whatever is saved for it', () => {
    const [voice] = hummers;
    const own = shippedDials(voice!.character)!;
    const level = (firm: number, hum = shippedHum()) => {
      const notes = planAudition(tune, voice!, { ...own, firm }, hum).turns.flatMap((t) => t.notes);
      return notes.reduce((sum, n) => sum + n.level, 0) / notes.length;
    };
    expect(level(1)).toBeGreaterThan(level(0) * 1.4);
    expect(level(0, shippedHum(() => ({ firm: 1 })))).toBe(level(0));
  });
});
