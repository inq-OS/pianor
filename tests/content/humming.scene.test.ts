// The characters making up their figures in a scene's music (ft_1_82 slice 2): over every tune the game ships, in every
// company, what `planVoices` gives keeps the promises the written figures keep (ft_1_41.AC6, AC7) and does not repeat itself.
import { describe, expect, it } from 'vitest';
import tunesJson from '../../content/music/tunes.json';
import voicesJson from '../../content/music/voices.json';
import { mulberry32 } from '../../src/core/random';
import { tunesFileSchema, type Tune } from '../../src/core/sound/music';
import { VOICE_SAMPLES, planVoices, startVoices, voicesFileSchema, type Hum, type PlaceNow, type VoiceTurn } from '../../src/core/sound/sceneVoices';
import { CHARACTERS } from '../../src/game/adventure/scenesData';
import { shippedHum } from '../../src/game/humming';

const { tunes } = tunesFileSchema.parse(tunesJson);
const { voices } = voicesFileSchema.parse(voicesJson);
const HUMMERS = voices.filter((v) => v.tunes !== undefined).map((v) => v.character);
const ALL = voices.map((v) => v.character);
const hum = shippedHum();
const ROUNDS = 4;

function whole(tune: Tune, present: readonly string[], state = startVoices(), seed = 1, now?: PlaceNow, rounds = ROUNDS) {
  const rng = mulberry32(seed);
  let at = 0;
  return Array.from({ length: tune.chords.length * rounds }, (_, i) => {
    const planned = { chord: tune.chords[i % tune.chords.length]!, at, ...planVoices(tune, i, at, present, voices, state, rng, { hum, now }) };
    at += planned.seconds;
    return planned;
  });
}
const shape = (t: VoiceTurn) => t.notes.map((n) => `${n.midi}@${(n.at - t.notes[0]!.at).toFixed(1)}`).join(' ');
/** Everybody with a voice, everybody who hums where that is another company, and each alone. */
const COMPANIES = [ALL, ...(HUMMERS.length < ALL.length ? [HUMMERS] : []), ...HUMMERS.map((one) => [one])].map((who) => ({ who, name: who.length === 1 ? who[0]! : `${who.length} together` }));
/** What each company plays over every tune, made once: several promises are read from it. */
const played = new Map<string, ReturnType<typeof whole>[]>();
const playedBy = ({ who, name }: (typeof COMPANIES)[number]) => {
  const all = played.get(name) ?? tunes.map((tune) => whole(tune, who));
  played.set(name, all);
  return all;
};

describe('the characters humming in a scene (ft_1_82)', () => {
  it('ft_1_82.AC8 a character hums out of the voice it asks in, a wanderer, who asks nothing, out of its own tunes', () => {
    for (const v of voices) expect(v.tunes, v.character).toBe(CHARACTERS.get(v.character)?.voice ?? v.character);
    expect(HUMMERS).toEqual(['fisherman', 'puuvaim', 'traveller', 'accordionist', 'scholar', 'birdwatcher', 'fiddler', 'technician', 'border-guard']);
  });

  it.each(HUMMERS)('ft_1_82.AC8 %s alone plays over every chord but the piano\'s, and hardly ever the same', (one) => {
    const state = startVoices();
    const all = tunes.map((tune, i) => whole(tune, [one], state, i));
    for (const [first, ...rest] of all) {
      expect(first!.turn).toBeNull();
      for (const { turn } of rest) expect(turn).not.toBeNull();
    }
    const said = all.flat().flatMap((c) => (c.turn ? [shape(c.turn)] : []));
    expect(new Set(said).size / said.length, one).toBeGreaterThan(0.9);
  });

  it.each(HUMMERS)('ft_1_82.AC9 %s plays on through a tune of its own, line after line', (one) => {
    let next = 0, all = 0;
    for (const tune of tunes) {
      const state = startVoices(), rng = mulberry32(5);
      for (let i = 0; i < tune.chords.length * ROUNDS; i++) {
        const was = state.places.get(one);
        planVoices(tune, i, 0, [one], voices, state, rng, { hum });
        const now = state.places.get(one);
        if (!was || !now) continue;
        all++;
        if (now.tune === was.tune && now.line > was.line) next++;
      }
    }
    expect(next / all, one).toBeGreaterThan(0.6);
  });

  it.each(HUMMERS)('ft_1_82.AC9 no hole is heard when %s plays alone: hardly a second passes in which nothing of it sounds', (one) => {
    const waits = playedBy({ who: [one], name: one }).flatMap((all) => {
      const notes = all.flatMap((c) => c.turn?.notes ?? []);
      // a note held long may stand far before the short ones played under it
      let until = notes[0]!.at;
      return notes.sort((a, b) => a.at - b.at).map((n) => { const wait = n.at - until; until = Math.max(until, n.at + n.length); return wait; });
    });
    expect(waits.filter((w) => w > 1).length / waits.length, one).toBeLessThan(0.01);
    expect(Math.max(...waits), one).toBeLessThan(1.2);
  });

  it.each(COMPANIES)('ft_1_82.AC8 $name: every note is near a recorded one, and a held one is the chord\'s and rubs against none of it', (company) => {
    const wrong = playedBy(company).flatMap((all, i) => all.flatMap(({ chord, turn }) => (turn?.notes ?? []).flatMap((n) => {
      const what = `${tunes[i]!.id} ${turn!.character} ${n.midi} over ${chord.bass}`;
      const far = Math.min(...VOICE_SAMPLES[turn!.instrument].map((m) => Math.abs(m - n.midi))) > 3;
      const held = n.length >= 1.2;
      const strange = held && ![chord.bass, ...chord.notes].some((c) => c % 12 === n.midi % 12);
      const rubs = held && chord.notes.some((c) => Math.abs(c - n.midi) === 1);
      return [...(far ? [`${what}: far from a recorded note`] : []), ...(strange ? [`${what}: not in the chord`] : []), ...(rubs ? [`${what}: rubs`] : [])];
    })));
    expect(wrong).toEqual([]);
  });

  it.each(COMPANIES)('ft_1_82.AC8 $name: a phrase is done before the next chord begins', (company) => {
    const late = playedBy(company).flat().filter(({ at, seconds, turn }) => turn && Math.max(...turn.notes.map((n) => n.at + n.length)) > at + seconds);
    expect(late).toEqual([]);
  });

  it('ft_1_82.AC14 a scene plays a character by the dials saved for it, and the others by their own', () => {
    const loud = shippedHum((character) => (character === 'fisherman' ? { firm: 1 } : undefined));
    const levels = (one: string, by: typeof hum) => {
      const state = startVoices(), rng = mulberry32(2);
      return tunes[0]!.chords.map((_, i) => planVoices(tunes[0]!, i + 1, 0, [one], voices, state, rng, { hum: by }).turn!.notes[0]!.level);
    };
    levels('fisherman', loud).forEach((level, i) => expect(level).toBeGreaterThan(levels('fisherman', hum)[i]!));
    expect(levels('puuvaim', loud)).toEqual(levels('puuvaim', hum));
  });

  it('ft_1_82.AC11 each character plays otherwise at night and in a storm, and each in its own way', () => {
    const heard = (one: string, now: PlaceNow) => {
      const state = startVoices();
      const turns = tunes.flatMap((tune, i) => whole(tune, [one], state, i, now, 2)).flatMap((c) => (c.turn ? [c.turn] : []));
      const mean = (of: (t: VoiceTurn) => number) => turns.reduce((sum, t) => sum + of(t), 0) / turns.length;
      const loudest = (t: VoiceTurn) => Math.max(...t.notes.map((n) => n.level));
      // how high its tune goes: what its hands add round it is softer
      return { loud: mean(loudest), high: mean((t) => Math.max(...t.notes.filter((n) => n.level > 0.6 * loudest(t)).map((n) => n.midi))) };
    };
    const usually = new Map(['fisherman', 'puuvaim', 'traveller'].map((one) => [one, heard(one, { phase: 'day', wind: 1 })]));
    const change = (one: string, now: PlaceNow) => {
      const [as, usual] = [heard(one, now), usually.get(one)!];
      return { loud: as.loud - usual.loud, high: as.high - usual.high };
    };
    const storm: PlaceNow = { phase: 'day', wind: 3 }, night: PlaceNow = { phase: 'night', wind: 1 };
    // the fisherman sings against the storm, the old oak groans low, the traveler keeps small in shelter
    expect(change('fisherman', storm).loud).toBeGreaterThan(0.05);
    expect(change('puuvaim', storm).high).toBeLessThan(-1);
    expect(change('traveller', storm).loud).toBeLessThan(0);
    // by night the fisherman hums to himself, and the oak wakes
    expect(change('fisherman', night).loud).toBeLessThan(-0.04);
    expect(change('puuvaim', night).high).toBeGreaterThan(1);
  });

  it('ft_1_82.AC12 in company one answers the phrase of the one it takes over from now and then, and an answer is not answered', () => {
    let taken = 0, turns = 0;
    const listening: Hum = (voice, request, rng) => {
      const made = hum(voice, request, rng);
      if (request.answers) turns++;
      if (made?.phrase.length === 0) taken++;
      return made;
    };
    for (const [i, tune] of tunes.entries()) {
      const state = startVoices(), rng = mulberry32(i);
      for (let k = 0, at = 0; k < tune.chords.length * ROUNDS; k++) at += planVoices(tune, k, at, HUMMERS, voices, state, rng, { hum: listening }).seconds;
    }
    expect(taken / turns).toBeGreaterThan(0.2);
    expect(taken / turns).toBeLessThan(0.6);
  });

  it.each(voices.filter((v) => v.habits).map((v) => [v.character, v.habits!.map(({ is }) => is)] as const))('ft_1_82.AC27 half an hour with %s: every habit of its own comes, no phrase after phrase is dressed alike, and some are left plain', (one, habits) => {
    const state = startVoices(), rng = mulberry32(7), dressings: string[][] = [];
    const heeding: Hum = (voice, request, by) => {
      const made = hum(voice, request, by);
      if (made) dressings.push([...made.did ?? []].sort());
      return made;
    };
    // the hours of a day one after another, for some habits have an hour
    for (let i = 0, at = 0; at < 30 * 60; i++) {
      const tune = tunes[Math.floor(i / 24) % tunes.length]!;
      at += planVoices(tune, i % 24, at, [one], voices, state, rng, { hum: heeding, now: { phase: tune.phase, wind: 1 } }).seconds;
    }
    const goesOn = ['roll', 'thumb'], plain = (did: readonly string[]) => did.every((h) => goesOn.includes(h));
    expect(new Set(dressings.flat())).toEqual(new Set(habits));
    expect(dressings.filter((did, i) => i > 0 && !plain(did) && String(did) === String(dressings[i - 1])).length / dressings.length).toBeLessThan(0.2);
    expect(new Set(dressings.map(String)).size).toBeGreaterThanOrEqual(8);
    const bare = dressings.filter(plain).length / dressings.length;
    expect(bare).toBeGreaterThan(0.05);
    expect(bare).toBeLessThan(0.55);
  });

  it('ft_1_82.AC26 in company only the habits that were heard are remembered, so only they rest', () => {
    let joined = 0;
    for (const [k, tune] of tunes.entries()) {
      const state = startVoices(), rng = mulberry32(k);
      for (let i = 0, at = 0; i < tune.chords.length * ROUNDS; i++) {
        let made: ReturnType<Hum> = null;
        const { seconds, turn, joins } = planVoices(tune, i, at, ['scholar', 'accordionist'], voices, state, rng, { hum: (...asked) => (made = hum(...asked)) });
        at += seconds;
        const own = made as ReturnType<Hum>;
        if (!turn || !own) continue;
        if (joins) joined++;
        expect(state.done.get(turn.character)!.at(-1)).toEqual(joins ? own.besideDid : own.did);
      }
    }
    expect(joined).toBeGreaterThan(10);
  });
});
