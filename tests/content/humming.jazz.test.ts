// The shipped jazz player over the shipped music (ft_1_82 slice 4): it plays the phrases of its solos in a scene, one thought
// running on into the next, and never searches so long for a line that the game would stand still.
import { describe, expect, it, vi } from 'vitest';
import tunesJson from '../../content/music/tunes.json';
import voicesJson from '../../content/music/voices.json';
import { mulberry32 } from '../../src/core/random';
import { tunesFileSchema } from '../../src/core/sound/music';
import { planVoices, startVoices, voicesFileSchema, type Phrase } from '../../src/core/sound/sceneVoices';
import { FIGURE_RULES, sceneScale } from '../../src/core/voices';
import { jazzLine } from '../../src/core/voices/jazz';
import { shippedHum } from '../../src/game/humming';

vi.mock('../../src/core/voices/jazz', async (load) => {
  const jazz = await load<{ jazzLine: typeof jazzLine }>();
  return { ...jazz, jazzLine: vi.fn(jazz.jazzLine) };
});

const { tunes } = tunesFileSchema.parse(tunesJson);
const { voices } = voicesFileSchema.parse(voicesJson);
const hum = shippedHum();

/** Every phrase it plays alone over every tune, four times round: its notes, the phrase before it, what is outside the scale, and how many lines were made for it. */
function phrases(character: string) {
  return tunes.flatMap((tune, seed) => {
    const state = startVoices(), rng = mulberry32(seed);
    let at = 0;
    return Array.from({ length: tune.chords.length * 4 }, (_, i) => {
      const chord = tune.chords[i % tune.chords.length]!, scale = new Set(sceneScale({ chord, chords: tune.chords, range: { low: 36, high: 96 } })), before = state.phrase?.notes;
      vi.mocked(jazzLine).mockClear();
      const { seconds, turn } = planVoices(tune, i, at, [character], voices, state, rng, { hum });
      at += seconds;
      return { before, notes: state.phrase?.notes ?? [], outside: (turn?.notes ?? []).filter((n) => !scale.has(n.midi)).length, own: turn !== null && turn.tune === undefined, levels: turn?.notes.map((n) => n.level) ?? [], lines: vi.mocked(jazzLine).mock.calls.length };
    }).slice(1);
  });
}
/** How a phrase begins: the lengths of its first notes, to a tenth of a beat, up to where one is held. */
const opening = (notes: Phrase) => notes.slice(1, 4).map((n, i) => (n.at - notes[i]!.at).toFixed(1)).join(' ');

describe('the jazz player in a scene (ft_1_82 slice 4)', () => {
  const played = voices.filter((v) => v.jazz).flatMap((v) => phrases(v.character));
  const own = played.filter((p) => p.own);

  it('ft_1_82.AC22 in a scene it plays the phrases of its solos, notes from outside the scale among them', () => {
    expect(own.length / played.length).toBeGreaterThan(0.35);
    expect(own.filter((p) => p.outside > 0).length / own.length).toBeGreaterThan(0.2);
  });

  it('ft_1_82.AC22 in a scene it takes up how the phrase it played before began', () => {
    const next = own.filter((p) => p.before && p.before.length > 3);
    const taken = next.filter((p) => opening(p.notes) === opening(p.before!)).length;
    // without it about one in eleven begins alike by chance
    expect(taken / next.length).toBeGreaterThan(0.14);
  });

  it('ft_1_82.AC22 it leans on the notes off the beat', () => {
    // each note against the mean of its phrase, the last one left out, which is played softer
    const against = (off: boolean) => own.flatMap(({ notes, levels }) => levels.slice(0, -1).flatMap((l, i) => (notes[i]!.at % 1 > 0.4 === off ? [(l * levels.length) / levels.reduce((a, b) => a + b, 0)] : [])));
    const mean = (of: readonly number[]) => of.reduce((a, b) => a + b, 0) / of.length;
    expect(mean(against(true)) / mean(against(false))).toBeGreaterThan(1.06);
  });

  it('ft_1_82.AC22 it searches a few lines at most for one phrase, so the game never stands still for it', () => {
    expect(Math.max(...played.map((p) => p.lines))).toBeLessThanOrEqual(FIGURE_RULES.lines);
  });
});
