// The characters making up their figures in a scene's music (ft_1_82 slice 2): over every tune the game ships, in every
// company, what `planVoices` gives keeps the promises the written figures keep (ft_1_41.AC6, AC7) and does not repeat itself.
import { describe, expect, it } from 'vitest';
import tunesJson from '../../content/music/tunes.json';
import voicesJson from '../../content/music/voices.json';
import { mulberry32 } from '../../src/core/random';
import { TUNE_ROUNDS, tunesFileSchema, type Tune } from '../../src/core/sound/music';
import { VOICE_SAMPLES, planVoices, startVoices, voicesFileSchema, type VoiceTurn } from '../../src/core/sound/sceneVoices';
import { CHARACTERS } from '../../src/game/adventure/scenesData';
import { shippedHum } from '../../src/game/humming';

const { tunes } = tunesFileSchema.parse(tunesJson);
const { voices } = voicesFileSchema.parse(voicesJson);
const HUMMERS = voices.filter((v) => v.tunes !== undefined).map((v) => v.character);
const ALL = voices.map((v) => v.character);
const hum = shippedHum();

function whole(tune: Tune, present: readonly string[], state = startVoices(), seed = 1) {
  const rng = mulberry32(seed);
  return Array.from({ length: tune.chords.length * TUNE_ROUNDS }, (_, i) => {
    const at = i * tune.chordSeconds;
    return { chord: tune.chords[i % tune.chords.length]!, place: i % tune.chords.length, at, turns: planVoices(tune, i, at, present, voices, state, rng, { hum }) };
  });
}
const shape = (t: VoiceTurn) => t.notes.map((n) => `${n.midi}@${(n.at - t.notes[0]!.at).toFixed(1)}`).join(' ');
const COMPANIES = [ALL, HUMMERS, ...HUMMERS.map((one) => [one])];

describe('the characters humming in a scene (ft_1_82)', () => {
  it('ft_1_82.AC8 a character hums out of the voice it asks in, and the traveler, who has no tunes, plays what is written', () => {
    for (const v of voices) expect(v.tunes, v.character).toBe(CHARACTERS.get(v.character)?.voice);
    expect(HUMMERS).toEqual(['fisherman', 'puuvaim']);
    const written = whole(tunes[0]!, ['traveller']);
    const without = mulberry32(1), state = startVoices();
    expect(written.map((c) => c.turns)).toEqual(written.map((c, i) => planVoices(tunes[0]!, i, c.at, ['traveller'], voices, state, without)));
  });

  it('ft_1_82.AC8 alone it plays over every chord but the piano\'s, and hardly ever the same', () => {
    for (const one of HUMMERS) {
      const state = startVoices();
      const all = tunes.flatMap((tune, i) => whole(tune, [one], state, i));
      for (const { place, turns } of all) expect(turns.length).toBe(place === 0 ? 0 : 1);
      const said = all.flatMap((c) => c.turns.map(shape));
      expect(new Set(said).size / said.length, one).toBeGreaterThan(0.9);
    }
  });

  it('ft_1_82.AC8 every note is near a recorded one, and a held one is the chord\'s and rubs against none of it', () => {
    for (const tune of tunes) for (const who of COMPANIES) for (const { chord, turns } of whole(tune, who)) for (const turn of turns) for (const n of turn.notes) {
      const what = `${tune.id} ${turn.character} ${n.midi} over ${chord.bass}`;
      expect(Math.min(...VOICE_SAMPLES[turn.instrument].map((m) => Math.abs(m - n.midi))), what).toBeLessThanOrEqual(3);
      if (n.length < 1.2) continue;
      expect([chord.bass, ...chord.notes].map((c) => c % 12), what).toContain(n.midi % 12);
      expect(chord.notes.map((c) => Math.abs(c - n.midi)), what).not.toContain(1);
    }
  });

  it('ft_1_82.AC8 they take turns, never begin together, and are done before the chord is', () => {
    for (const tune of tunes) for (const who of COMPANIES) for (const { at, turns } of whole(tune, who)) {
      for (const t of turns) expect(Math.max(...t.notes.map((n) => n.at + n.length))).toBeLessThanOrEqual(at + tune.chordSeconds);
      if (turns.length === 2) {
        expect(turns[1]!.notes[0]!.at - turns[0]!.notes.at(-1)!.at).toBeGreaterThanOrEqual(2);
        expect(turns[0]!.character).not.toBe(turns[1]!.character);
      }
    }
  });
});
