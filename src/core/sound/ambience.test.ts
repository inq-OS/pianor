import { describe, expect, it } from 'vitest';
import { DEFAULT_AMBIENCE_VOLUME, NOTE_HUSH_LEVEL, SILENCE, ambienceGain, ambienceOf, ambientPlace, keepsPlaceSounds, nextAmbienceVolume } from './ambience';

describe('place sounds (ft_1_40)', () => {
  it('ft_1_40.AC1 the main menu, the room, the map and the places of the island have sounds; every play screen is silent', () => {
    expect(ambientPlace('profiles')).toBe('lantern');
    expect(ambientPlace('knoll')).toBe('knoll');
    expect(ambientPlace('profile')).toBe('room');
    expect(ambientPlace('keriMap')).toBe('map');
    expect(ambientPlace('docks')).toBe('shore');
    expect(ambientPlace('plaza')).toBe('village');
    for (const key of ['practice', 'results', 'editor', 'menu', 'noteTrainer', 'settings']) expect(ambientPlace(key)).toBeNull();
    expect(keepsPlaceSounds('lessonBook') && keepsPlaceSounds('road') && keepsPlaceSounds('look') && !keepsPlaceSounds('practice')).toBe(true);
  });

  it('ft_1_40.AC2 the sea is loudest at the docks, fainter in the village, and heard through the planks of the hut; only the knoll and the room have a fire', () => {
    for (const wind of [0, 1, 2, 3] as const) {
      const [shore, knoll, village, hut] = (['shore', 'knoll', 'village', 'hut'] as const).map((place) => ambienceOf(place, wind, 'day'));
      expect(shore!.surf).toBeGreaterThan(knoll!.surf);
      expect(knoll!.surf).toBeGreaterThan(village!.surf);
      expect(village!.wind).toBeLessThan(knoll!.wind);
      expect(hut).toMatchObject({ wind: 0, gullsPerMinute: 0, fire: null });
      expect(hut!.surf).toBeGreaterThan(0);
      expect(hut!.surf).toBeLessThan(shore!.surf);
    }
    expect((['lantern', 'map', 'tower', 'shore', 'village', 'hut'] as const).map((place) => ambienceOf(place, 1, 'day').fire)).toEqual(Array(6).fill(null));
    expect(ambienceOf('shore', 1, 'night').gullsPerMinute).toBe(0);
  });

  it('ft_1_40.AC2 the knoll has wind, far waves, embers, and gulls only while they fly in the picture (not at night)', () => {
    const day = ambienceOf('knoll', 1, 'day');
    expect(day.wind).toBeGreaterThan(0);
    expect(day.surf).toBeGreaterThan(0);
    expect(day.fire).toBe('embers');
    expect(day.gullsPerMinute).toBeGreaterThan(0);
    expect(ambienceOf('knoll', 1, 'dusk').gullsPerMinute).toBeGreaterThan(0);
    expect(ambienceOf('knoll', 1, 'night').gullsPerMinute).toBe(0);
  });

  it('ft_1_40.AC2 the knoll reads the day\'s wind: a stormier day blows and breaks louder', () => {
    expect(ambienceOf('knoll', 3, 'day').wind).toBeGreaterThan(ambienceOf('knoll', 0, 'day').wind);
    expect(ambienceOf('knoll', 3, 'day').surf).toBeGreaterThan(ambienceOf('knoll', 0, 'day').surf);
  });

  it('ft_1_40.AC2 the main menu\'s lantern is high in the wind: more wind than the knoll, the sea further below, no fire, no gulls at night', () => {
    for (const wind of [0, 1, 2] as const) expect(ambienceOf('lantern', wind, 'day').wind).toBeGreaterThan(ambienceOf('knoll', wind, 'day').wind);
    expect(ambienceOf('lantern', 1, 'day').surf).toBeGreaterThan(0);
    expect(ambienceOf('lantern', 1, 'day').surf).toBeLessThan(ambienceOf('knoll', 1, 'day').surf);
    expect(ambienceOf('lantern', 3, 'day').surf).toBeGreaterThan(ambienceOf('lantern', 0, 'day').surf);
    expect(ambienceOf('lantern', 1, 'day').fire).toBeNull();
    expect(ambienceOf('lantern', 1, 'day').windIndoors).toBe(0);
    expect(ambienceOf('lantern', 1, 'night').gullsPerMinute).toBe(0);
  });

  it('ft_1_40.AC7 rain is heard falling in every place outdoors, harder in a harder wind, on the roof in the hut and the room, and it keeps most gulls down', () => {
    for (const place of ['lantern', 'map', 'knoll', 'tower', 'shore', 'village'] as const) for (const wind of [0, 1, 2, 3] as const) {
      const dry = ambienceOf(place, wind, 'day'), wet = ambienceOf(place, wind, 'day', 'rain');
      expect(dry.rain + dry.rainIndoors + wet.rainIndoors).toBe(0);
      expect(wet.rain).toBeGreaterThan(wind === 0 ? 0 : ambienceOf(place, (wind - 1) as 0 | 1 | 2, 'day', 'rain').rain);
      expect(wet.gullsPerMinute).toBeLessThanOrEqual(dry.gullsPerMinute / 2);
      expect(wet).toMatchObject({ wind: dry.wind, surf: dry.surf, fire: dry.fire });
    }
    for (const place of ['hut', 'room'] as const) {
      expect(ambienceOf(place, 1, 'night', 'rain')).toEqual({ ...ambienceOf(place, 1, 'night'), rainIndoors: expect.any(Number) as number });
      expect(ambienceOf(place, 1, 'night', 'rain').rainIndoors).toBeGreaterThan(0);
    }
  });

  it('ft_1_40.AC2 the room has its stove, and the wind outside only once it blows', () => {
    expect(ambienceOf('room', 0, 'day')).toEqual({ ...SILENCE, fire: 'stove' });
    expect(ambienceOf('room', 3, 'night').windIndoors).toBeGreaterThan(0);
    expect(ambienceOf('room', 3, 'day').gullsPerMinute).toBe(0);
  });

  it('ft_1_40.AC3 a tug or a teaching over the scene silences the place', () => {
    expect(ambienceGain({ volume: 3, playing: true, sinceNoteMs: null })).toBe(0);
  });

  it('ft_1_40.AC3 a note on the piano brings the sounds down, and they come back once the playing has stopped a while', () => {
    const full = ambienceGain({ volume: 2, playing: false, sinceNoteMs: null });
    expect(ambienceGain({ volume: 2, playing: false, sinceNoteMs: 100 })).toBeCloseTo(full * NOTE_HUSH_LEVEL);
    expect(ambienceGain({ volume: 2, playing: false, sinceNoteMs: 60_000 })).toBe(full);
  });

  it('ft_1_40.AC4 a press goes one step quieter, and from off round to the loudest; off is silent', () => {
    expect([0, 1, 2, 3].map((v) => nextAmbienceVolume(v as 0 | 1 | 2 | 3))).toEqual([3, 0, 1, 2]);
    expect(ambienceGain({ volume: 0, playing: false, sinceNoteMs: null })).toBe(0);
    const levels = ([1, 2, 3] as const).map((volume) => ambienceGain({ volume, playing: false, sinceNoteMs: null }));
    expect(levels[0]).toBeLessThan(levels[1]!);
    expect(levels[1]).toBeLessThan(levels[2]!);
    expect(DEFAULT_AMBIENCE_VOLUME).toBeGreaterThan(0);
  });
});
