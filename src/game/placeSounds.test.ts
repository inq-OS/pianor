import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SILENCE, ambienceOf, type AmbienceSet } from '../core/sound/ambience';
import type { Phrase } from '../core/sound/sceneVoices';
import type { SceneLook } from '../core/sky/sceneLook';
import { PlaceSounds } from './placeSounds';

const LOOK: SceneLook = { phase: 'day', season: null, weather: 'clear', wind: 1, holidays: [] };

function setup(volume: 0 | 1 | 2 | 3 = 2) {
  const played: AmbienceSet[] = [];
  const levels: number[] = [];
  const sung: number[] = [], stopped: number[] = [];
  const sounds = new PlaceSounds({ play: (s) => played.push(s), setLevel: (l) => levels.push(l), sing: (notes) => { sung.push(notes.length); return () => { stopped.push(notes.length); }; } }, { volume: () => volume, look: () => LOOK });
  return { sounds, played, levels, sung, stopped };
}

describe('which place sounds play (ft_1_40)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ft_1_40.AC1 the knoll and the room play their sets; practice is silent', () => {
    const { sounds, played } = setup();
    sounds.enter('knoll');
    sounds.enter('practice');
    sounds.enter('profile');
    expect(played).toEqual([ambienceOf('knoll', 1, 'day'), SILENCE, ambienceOf('room', 1, 'day')]);
  });

  it('ft_1_40.AC1 the room sounds go on over the piece list, the book and the road, and fade when a practice screen opens', () => {
    const { sounds, played } = setup();
    sounds.enter('profile');
    sounds.enter('menu');
    sounds.enter('lessonBook');
    sounds.enter('pieceMap');
    expect(played).toEqual([ambienceOf('room', 1, 'day')]);
    sounds.enter('practice');
    sounds.enter('lessonBook');
    expect(played.slice(0, 2)).toEqual([ambienceOf('room', 1, 'day'), SILENCE]);
    expect(played.at(-1)).toEqual(SILENCE);
  });

  it('ft_1_40.AC1 the main menu plays the lantern\'s sounds, and its music goes on into the room', () => {
    const played: AmbienceSet[] = [];
    const tunes: (string | null)[] = [];
    const music = { play: (place: (() => { phase: string }) | null) => tunes.push(place?.().phase ?? null), setLevel: () => undefined, setPresent: () => undefined, playingNow: null, plays: () => false, tuneOf: () => null, answer: () => undefined, leadInto: () => undefined, giveWay: () => undefined };
    const sounds = new PlaceSounds({ play: (s) => played.push(s), setLevel: () => undefined, sing: () => () => undefined }, { volume: () => 2, look: () => LOOK, music, musicVolume: () => 1 });
    sounds.enter('profiles');
    sounds.enter('profile');
    expect(played).toEqual([ambienceOf('lantern', 1, 'day'), ambienceOf('room', 1, 'day')]);
    expect(tunes).toEqual(['day', 'day']);
  });

  it('ft_1_40.AC3 a tug silences the knoll, and its end brings it back', () => {
    const { sounds, levels } = setup();
    sounds.enter('knoll');
    const before = levels.at(-1)!;
    sounds.setPlaying(true);
    expect(levels.at(-1)).toBe(0);
    sounds.setPlaying(false);
    expect(levels.at(-1)).toBe(before);
  });

  it('ft_1_40.AC3 an overlay over a tug closing again keeps the place silent', () => {
    const { sounds, levels } = setup();
    sounds.enter('knoll');
    sounds.setPlaying(true);
    sounds.enter('knoll');
    expect(levels.at(-1)).toBe(0);
    sounds.enter('practice');
    sounds.enter('knoll');
    expect(levels.at(-1)).toBeGreaterThan(0);
  });

  it('ft_1_40.AC3 notes keep the sounds down until the playing has stopped a while', () => {
    const { sounds, levels } = setup();
    sounds.enter('profile');
    const full = levels.at(-1)!;
    sounds.noteHeard({ midi: 60, atMs: 0 });
    expect(levels.at(-1)).toBeLessThan(full);
    vi.advanceTimersByTime(3000);
    sounds.noteHeard({ midi: 60, atMs: 0 });
    vi.advanceTimersByTime(3000);
    expect(levels.at(-1)).toBeLessThan(full);
    vi.advanceTimersByTime(2000);
    expect(levels.at(-1)).toBe(full);
  });

  it('ft_1_40.AC4 the player\'s step off is silent', () => {
    const { sounds, levels } = setup(0);
    sounds.enter('knoll');
    expect(levels.at(-1)).toBe(0);
  });
});

describe('when Kiur may sing (ft_1_66)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const SONG = [1, 2, 3].map((at) => ({ at, lasts: 0.1, hz: [4000, 4000, 4000] as const, loud: 1 }));

  it('ft_1_66.AC9 a note on the piano stops his song at once, and he starts none until the playing has stopped a while', () => {
    const { sounds, sung, stopped } = setup();
    sounds.enter('profile');
    sounds.kiurSings(SONG, 0);
    expect(sung).toEqual([3]);
    sounds.noteHeard({ midi: 60, atMs: 0 });
    expect(stopped).toEqual([3]);
    sounds.kiurSings(SONG, 0);
    expect(sung).toEqual([3]);
    vi.advanceTimersByTime(6000);
    sounds.kiurSings(SONG, 0);
    expect(sung).toEqual([3, 3]);
  });

  it('ft_1_66.AC9 he stops for a tug and as the room closes, and sings on while the book is read', () => {
    const { sounds, stopped } = setup();
    sounds.enter('profile');
    sounds.kiurSings(SONG, 0);
    sounds.enter('lessonBook');
    expect(stopped).toEqual([]);
    sounds.enter('practice');
    expect(stopped).toEqual([3]);
    sounds.enter('profile');
    sounds.kiurSings(SONG, 0);
    sounds.setPlaying(true);
    expect(stopped).toEqual([3, 3]);
  });

  it('ft_1_66.AC9 the player\'s step off keeps him silent', () => {
    const { sounds, sung } = setup(0);
    sounds.enter('profile');
    sounds.kiurSings(SONG, 0);
    expect(sung).toEqual([]);
  });
});

describe('where the quiet music plays (ft_1_41)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function withMusic(step: 0 | 1 | 2 | 3 = 2) {
    const phases: (string | null)[] = [];
    let look = LOOK;
    const readers: ((() => { phase: string; wind: number }) | null)[] = [];
    const levels: number[] = [];
    const heard: { present: () => readonly string[] | null; phrases: Phrase[] } = { present: () => [], phrases: [] };
    const sounds = new PlaceSounds({ play: () => undefined, setLevel: () => undefined, sing: () => () => undefined }, {
      volume: () => 2, look: () => look, musicVolume: () => step,
      music: { play: (place) => { readers.push(place); phases.push(place?.().phase ?? null); }, setLevel: (l) => levels.push(l), setPresent: (p) => { heard.present = p; }, playingNow: 'puuvaim', plays: (id) => id !== 'fisherman', tuneOf: (id) => `${id}'s tune`, answer: (phrase) => { heard.phrases.push(phrase); }, leadInto: () => undefined, giveWay: () => undefined },
    });
    return { heard, sounds, phases, levels, readers, setLook: (l: SceneLook) => { look = l; } };
  }

  it('ft_1_24.AC12 nobody is heard playing while the student plays or a tug is on', () => {
    const { sounds } = withMusic();
    sounds.enter('knoll');
    expect(sounds.playingNow).toBe('puuvaim');
    expect([sounds.plays('puuvaim'), sounds.plays('fisherman')]).toEqual([true, false]);
    sounds.setPlaying(true);
    expect(sounds.playingNow).toBeNull();
    expect(sounds.plays('puuvaim')).toBe(false);
  });

  it('ft_1_41.AC2 the knoll and the room play the hour\'s music; a play screen stops it', () => {
    const { sounds, phases } = withMusic();
    sounds.enter('knoll');
    sounds.enter('profile');
    sounds.enter('practice');
    expect(phases).toEqual(['day', 'day', null]);
  });

  it('ft_1_41.AC2 a long stay on one screen hears the next hour and the wind rise: the music reads them as it goes', () => {
    const { sounds, readers, setLook } = withMusic();
    sounds.enter('knoll');
    setLook({ ...LOOK, phase: 'dusk', wind: 3 });
    expect(readers.at(-1)!()).toMatchObject({ phase: 'dusk', wind: 3 });
  });

  it('ft_1_41.AC3 a note silences the music, and it creeps back once the playing has stopped', () => {
    const { sounds, levels } = withMusic();
    sounds.enter('profile');
    const full = levels.at(-1)!;
    expect(full).toBeGreaterThan(0);
    sounds.noteHeard({ midi: 60, atMs: 0 });
    expect(levels.at(-1)).toBe(0);
    vi.advanceTimersByTime(4000);
    expect(levels.at(-1)).toBe(full);
    sounds.setPlaying(true);
    expect(levels.at(-1)).toBe(0);
  });

  it('ft_1_41.AC6 the music hears who stands in the scene shown, and nobody once it has closed', () => {
    const { sounds, heard } = withMusic();
    let here: string[] | null = ['fisherman'];
    const leave = sounds.peopled(() => here);
    expect(heard.present()).toEqual(['fisherman']);
    here = null;
    expect(heard.present()).toBeNull();
    // the next scene opens before the one left is taken down
    const leaveNext = sounds.peopled(() => ['puuvaim']);
    leave();
    expect(heard.present()).toEqual(['puuvaim']);
    leaveNext();
    expect(heard.present()).toEqual([]);
  });

  it('ft_1_82.AC19 once the student has stopped playing the music is told their last phrase, once, and nothing after a single key', () => {
    const { sounds, heard } = withMusic();
    sounds.enter('knoll');
    [60, 62, 64, 65, 67].forEach((midi, i) => sounds.noteHeard({ midi, atMs: i * 500 }));
    vi.advanceTimersByTime(3900);
    expect(heard.phrases).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(heard.phrases.map((phrase) => phrase.map((n) => n.midi))).toEqual([[60, 62, 64, 65, 67]]);
    sounds.noteHeard({ midi: 60, atMs: 20000 });
    vi.advanceTimersByTime(5000);
    expect(heard.phrases).toHaveLength(1);
  });

  it('ft_1_82.AC13 which tune a character hums is known while the music is on', () => {
    expect(withMusic(1).sounds.tuneOf('fisherman')).toBe('fisherman\'s tune');
    expect(withMusic(0).sounds.tuneOf('fisherman')).toBeNull();
  });

  it('ft_1_41.AC4 the player\'s step off keeps the music silent', () => {
    const { sounds, levels } = withMusic(0);
    sounds.enter('knoll');
    expect(levels.at(-1)).toBe(0);
  });
});
