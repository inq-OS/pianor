// Covers ft_1_82.AC37 (the screens: whose music is heard on each).
import { describe, expect, it } from 'vitest';
import { earAt, heardFrom } from './nearby';

const cast = (characters: Record<string, string>) => ({ characters, wanderers: {} });

describe('whose music is heard on a screen (ft_1_82 rule 26)', () => {
  it('ft_1_82.AC37 those who stand here are heard as they are, whoever else plays nearby', () => {
    expect(heardFrom('knoll', earAt('knoll'), ['fisherman'], cast({ traveller: 'crossroads' }))).toEqual({ heard: expect.objectContaining({ at: 'knoll', level: 1 }), ids: ['fisherman'] });
  });

  it('ft_1_82.AC37 in an empty scene and in the room the nearest who play are heard', () => {
    const out = cast({ traveller: 'knoll', fisherman: 'knoll', puuvaim: 'plaza' });
    for (const at of ['crossroads', 'room']) {
      const { heard, ids } = heardFrom(at, earAt(at), [], out)!;
      expect(heard.at).toBe('knoll');
      expect(heard.level).toBeLessThan(1);
      expect(ids).toEqual(['traveller', 'fisherman']);
    }
  });

  it('ft_1_82.AC37 the docks\' hut hears the docks as its own', () => {
    expect(heardFrom('docks-hut', earAt('docks-hut'), ['traveller'], null)?.heard).toMatchObject({ at: 'docks', level: 1 });
  });

  it('ft_1_82.AC37 a part of a place hears whoever plays there, though the picture does not show them, before anybody farther off', () => {
    const out = cast({ traveller: 'docks', fisherman: 'docks', scholar: 'knoll', fiddler: 'plaza' });
    for (const [at, own, ids] of [['docks-hut', 'docks', ['traveller', 'fisherman']], ['lighthouse-foot', 'plaza', ['fiddler']], ['docks', 'docks', ['traveller', 'fisherman']]] as const) {
      expect(heardFrom(at, earAt(at), [], out)).toEqual({ heard: expect.objectContaining({ at: own, level: 1 }), ids });
    }
  });

  it('nobody is heard before it is read who is out, or with nobody in earshot', () => {
    expect(heardFrom('room', earAt('room'), [], null)).toBeNull();
    expect(heardFrom('room', earAt('room'), [], cast({ fisherman: 'plaza' }))).toBeNull();
  });
});
