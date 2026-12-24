// The music of a long stay in one place (ft_1_82.AC18): what comes back in an hour, and how soon.
import { describe, expect, it } from 'vitest';
import tunesJson from '../../content/music/tunes.json';
import { Random } from '../../src/core/random';
import { nextTune, planTune, REST_S, startTune, tunesFileSchema } from '../../src/core/sound/music';
import { planVoices, startVoices, type Hum } from '../../src/core/sound/sceneVoices';
import { SCENE_VOICES, shippedHum } from '../../src/game/humming';

const { tunes } = tunesFileSchema.parse(tunesJson);

/** The tunes one character's phrases are of through an hour alone by day, in order; an answer or a made-up one counts for the tune it stands in. */
function anHourOf(character: string): string[] {
  const random = new Random(`an hour of ${character}`);
  const rng = () => random.next();
  const ship = shippedHum();
  const out: string[] = [];
  const hum: Hum = (voice, request, r) => {
    const figure = ship(voice, request, r);
    if (figure) out.push(figure.tune);
    return figure;
  };
  const state = startVoices(), heard: string[] = [];
  for (let now = 0; now < 3600;) {
    const tune = nextTune(tunes, 'day', heard, rng)!;
    heard.push(tune.id);
    const at = startTune(now);
    planTune(tune, at, Infinity, rng, (played, start) => planVoices(tune, played, start, [character], SCENE_VOICES, state, rng, { hum, now: { phase: 'day', wind: 1 } }).seconds);
    now = at.chord + (REST_S.least + REST_S.most) / 2;
  }
  return out;
}

describe('an hour in one place (ft_1_82.AC18)', () => {
  for (const { character } of SCENE_VOICES.filter((v) => v.tunes !== undefined)) {
    it(`ft_1_82.AC18 ${character} plays many tunes, none of them a quarter of its phrases, and none again before others`, () => {
      const phrases = anHourOf(character);
      const count = new Map<string, number>();
      for (const tune of phrases) count.set(tune, (count.get(tune) ?? 0) + 1);
      expect(count.size).toBeGreaterThan(10);
      expect(Math.max(...count.values()) / phrases.length).toBeLessThan(0.25);
      const taken = phrases.filter((tune, i) => tune !== phrases[i - 1]);
      taken.forEach((tune, i) => expect(taken.slice(Math.max(0, i - 4), i), `${tune}, taken up as number ${i}`).not.toContain(tune));
    });
  }
});
