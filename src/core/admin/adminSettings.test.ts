// Covers core_01.AC9.
import { describe, expect, it } from 'vitest';
import {
  ADMIN_SETTINGS_KEY,
  ADMIN_SETTINGS_SCHEMA_VERSION,
  DEFAULT_ADMIN_SETTINGS,
  parseAdminSettings,
  serializeAdminSettings,
} from './adminSettings';

describe('the admin settings record', () => {
  it('stores the settings under their own key, with schema version 1', () => {
    expect(ADMIN_SETTINGS_KEY).toBe('pianor-admin/settings');
    expect(ADMIN_SETTINGS_SCHEMA_VERSION).toBe(1);
  });

  it('has the full piano by default', () => {
    expect(DEFAULT_ADMIN_SETTINGS).toEqual({ pianoSound: 'full' });
  });

  it('falls back to the defaults when nothing is stored', () => {
    expect(parseAdminSettings(null)).toEqual({ pianoSound: 'full' });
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
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 2, pianoSound: 'light' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
    expect(parseAdminSettings(JSON.stringify({ pianoSound: 'light' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('core_01.AC6 has no note-length switch: an old record that turned it off still reads, and the switch is dropped (d093)', () => {
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, gradeNoteLength: false, pianoSound: 'light' }))).toEqual({ pianoSound: 'light' });
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, gradeNoteLength: 'yes' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });

  it('serializes with schemaVersion 1', () => {
    expect(JSON.parse(serializeAdminSettings({ pianoSound: 'light' }))).toEqual({ schemaVersion: 1, pianoSound: 'light' });
  });

  it('round-trips serialize then parse for every piano', () => {
    for (const pianoSound of ['full', 'light', 'keyboard'] as const) {
      expect(parseAdminSettings(serializeAdminSettings({ pianoSound }))).toEqual({ pianoSound });
    }
  });

  it('returns a copy of the defaults, so a caller cannot change them', () => {
    const settings = parseAdminSettings(null);
    settings.pianoSound = 'light';
    expect(DEFAULT_ADMIN_SETTINGS.pianoSound).toBe('full');
  });

  it('ft_0_07.AC3 keeps the piano sound, and reads a record from before it existed, or with an unknown sound, as the full piano', () => {
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'light' }))).toEqual({ pianoSound: 'light' });
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1 })).pianoSound).toBe('full');
    expect(parseAdminSettings(JSON.stringify({ schemaVersion: 1, pianoSound: 'loud' }))).toEqual(DEFAULT_ADMIN_SETTINGS);
  });
});
