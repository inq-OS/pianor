// Covers core_01.AC9.
import { DEFAULT_RING_PATTERN } from '../errands/phoneRing';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_SETTINGS_KEY,
  ADMIN_SETTINGS_SCHEMA_VERSION,
  DEFAULT_ADMIN_SETTINGS,
  nextLateLightShare,
  parseAdminSettings,
  serializeAdminSettings,
} from './adminSettings';

describe('the admin settings record', () => {
  it('stores the settings under their own key, with schema version 2', () => {
    expect(ADMIN_SETTINGS_KEY).toBe('pianor-admin/settings');
    expect(ADMIN_SETTINGS_SCHEMA_VERSION).toBe(2);
  });

  it('ft_0_07.AC6 has the automatic piano by default', () => {
    expect(DEFAULT_ADMIN_SETTINGS).toEqual({ pianoSound: 'auto', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });

  it('falls back to the defaults when nothing is stored', () => {
    expect(parseAdminSettings(null)).toEqual({ pianoSound: 'auto', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });

  it('falls back to the defaults on invalid JSON, without throwing', () => {
    expect(parseAdminSettings('{not json')).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('falls back to the defaults on a wrong shape', () => {
    expect(parseAdminSettings('null')).toEqual(DEFAULT_ADMIN_SETTINGS);
    expect(parseAdminSettings('"text"')).toEqual(DEFAULT_ADMIN_SETTINGS);
    expect(parseAdminSettings('[1,2]')).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('falls back to the defaults on another schema version', () => {
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 3, pianoSound: 'light' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
    expect(parseAdminSettings(JSON.stringify({ pianoSound: 'light' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('core_01.AC6 has no note-length switch: an old record that turned it off still reads, and the switch is dropped (d093)', () => {
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, gradeNoteLength: false, pianoSound: 'light' }))).toEqual({ pianoSound: 'light', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, gradeNoteLength: 'yes' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('serializes with schemaVersion 2', () => {
    expect(JSON.parse(serializeAdminSettings({ pianoSound: 'light', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN }))).toEqual({ schemaVersion: 2, pianoSound: 'light', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });

  it('round-trips serialize then parse for every piano', () => {
    for (const pianoSound of ['auto', 'full', 'light', 'keyboard'] as const) {
      expect(parseAdminSettings(serializeAdminSettings({ pianoSound, lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN }))).toEqual({ pianoSound, lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
    }
  });

  it('returns a copy of the defaults, so a caller cannot change them', () => {
    const settings = parseAdminSettings(null);
    settings.pianoSound = 'light';
    expect(DEFAULT_ADMIN_SETTINGS.pianoSound).toBe('auto');
  });

  it('ft_0_07.AC6 reads the full piano of version 1, which was the default written along, as automatic, and keeps every other choice', () => {
    const old = { schemaVersion: 1, pianoSound: 'full', lateLightShare: 0.75, keyboard: 'acoustic', phoneRing: { ringSeconds: 4, pauseSeconds: 8, rings: 5 } };
    expect(parseAdminSettings(JSON.stringify(old))).toEqual({ pianoSound: 'auto', lateLightShare: 0.75, keyboard: 'acoustic', phoneRing: { ringSeconds: 4, pauseSeconds: 8, rings: 5 } });
    for (const pianoSound of ['light', 'keyboard']) expect(parseAdminSettings(JSON.stringify({ ...old, pianoSound })).pianoSound).toBe(pianoSound);
    expect(parseAdminSettings(JSON.stringify({ ...old, schemaVersion: 2 })).pianoSound).toBe('full');
  });

  it('ft_0_07.AC3 keeps the piano sound, and reads a record from before it existed, or with an unknown sound, as the automatic one', () => {
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'light' }))).toEqual({ pianoSound: 'light', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1 })).pianoSound).toBe('auto');
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'loud' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });
});

describe('the late-light share (ft_Y_06 rule 3)', () => {
  it('ft_Y_06.AC6 is half by default, and a record from before it existed reads as half', () => {
    expect(DEFAULT_ADMIN_SETTINGS.lateLightShare).toBe(0.5);
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'light' })).lateLightShare).toBe(0.5);
  });

  it('ft_Y_06.AC6 keeps one of the four offered shares and reads any other value as half', () => {
    for (const lateLightShare of [0.25, 0.5, 0.75, 1] as const) {
      expect(parseAdminSettings(serializeAdminSettings({ pianoSound: 'full', lateLightShare, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN }))).toEqual({ pianoSound: 'full', lateLightShare, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
    }
    for (const bad of [0, 0.3, 2, -1, 'half']) {
      expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, lateLightShare: bad }))).toEqual(DEFAULT_ADMIN_SETTINGS);
    }
  });

  it('ft_Y_06.AC6 the one button cycles the four shares and wraps', () => {
    expect([0.25, 0.5, 0.75, 1].map((share) => nextLateLightShare(share as 0.25))).toEqual([0.5, 0.75, 1, 0.25]);
  });

  it('ft_Y_06.AC10 reads the keyboard, an older record as the EZ-220, and drops a wrong value to the default', () => {
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'light' })).keyboard).toBe('ez-220');
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, keyboard: 'acoustic' })).keyboard).toBe('acoustic');
    expect(parseAdminSettings(serializeAdminSettings({ ...DEFAULT_ADMIN_SETTINGS, keyboard: 'acoustic' })).keyboard).toBe('acoustic');
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, keyboard: 'organ' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('ft_Y_17.AC18 keeps the telephone\'s ring, reads an older record as 2 s, 3 s, until answered, and drops a wrong value', () => {
    const ring = { ringSeconds: 4, pauseSeconds: 8, rings: 5 };
    expect(parseAdminSettings(serializeAdminSettings({ ...DEFAULT_ADMIN_SETTINGS, phoneRing: ring })).phoneRing).toEqual(ring);
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'light' })).phoneRing).toEqual({ ringSeconds: 2, pauseSeconds: 3, rings: 0 });
    const wrong = parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'light', phoneRing: { ringSeconds: 99, pauseSeconds: 3, rings: 3 } }));
    expect(wrong.phoneRing).toEqual(DEFAULT_RING_PATTERN);
    expect(wrong.pianoSound).toBe('light');
  });
});
