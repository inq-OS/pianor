// Covers ft_1_02d.AC34.
import { describe, expect, it } from 'vitest';
import { DEFAULT_ENTRY_PREFS, ENTRY_PREFS_KEY, ENTRY_PREFS_VERSION, nextClick, parseEntryPrefs, serializeEntryPrefs, takeGridOf, writeModeOf } from './entryPrefs';

describe('the piece maker entry preferences', () => {
  it('keeps its own key, outside the pianor/ player save namespace', () => {
    expect(ENTRY_PREFS_KEY).toBe('pianor-editor/entry-prefs');
    expect(ENTRY_PREFS_KEY.startsWith('pianor/')).toBe(false);
    expect(ENTRY_PREFS_VERSION).toBe(1);
  });

  it('defaults the short tap of an eighth note to off', () => {
    expect(DEFAULT_ENTRY_PREFS).toEqual({ schemaVersion: 1, shortTapEighth: false });
  });

  it('reads the default when nothing is stored', () => {
    expect(parseEntryPrefs(null)).toEqual(DEFAULT_ENTRY_PREFS);
  });

  it('reads the default when the stored text is garbage or not an object', () => {
    expect(parseEntryPrefs('{not json')).toEqual(DEFAULT_ENTRY_PREFS);
    expect(parseEntryPrefs('null')).toEqual(DEFAULT_ENTRY_PREFS);
    expect(parseEntryPrefs('42')).toEqual(DEFAULT_ENTRY_PREFS);
    expect(parseEntryPrefs('"text"')).toEqual(DEFAULT_ENTRY_PREFS);
  });

  it('reads the default for an unknown schema version', () => {
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 2, shortTapEighth: true }))).toEqual(DEFAULT_ENTRY_PREFS);
    expect(parseEntryPrefs(JSON.stringify({ shortTapEighth: true }))).toEqual(DEFAULT_ENTRY_PREFS);
  });

  it('reads the default when a field has the wrong type', () => {
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 1, shortTapEighth: 'yes' }))).toEqual(DEFAULT_ENTRY_PREFS);
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 1, shortTapEighth: 1 }))).toEqual(DEFAULT_ENTRY_PREFS);
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 1 }))).toEqual(DEFAULT_ENTRY_PREFS);
  });

  it('reads back a true setting after a roundtrip', () => {
    const prefs = { schemaVersion: 1, shortTapEighth: true } as const;
    expect(parseEntryPrefs(serializeEntryPrefs(prefs))).toEqual(prefs);
  });

  it('reads back the default after a roundtrip', () => {
    expect(parseEntryPrefs(serializeEntryPrefs(DEFAULT_ENTRY_PREFS))).toEqual(DEFAULT_ENTRY_PREFS);
  });

  it('ft_1_02e.AC1 keeps the vim keys switch beside the short tap, off when absent or mistyped, with no version bump', () => {
    const on = { ...DEFAULT_ENTRY_PREFS, vimKeys: true };
    expect(parseEntryPrefs(serializeEntryPrefs(on))).toEqual(on);
    // a record from before the switch reads as off and keeps its short tap
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 1, shortTapEighth: true }))).toEqual({ schemaVersion: 1, shortTapEighth: true });
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 1, shortTapEighth: true, vimKeys: 'yes' }))).toEqual({ schemaVersion: 1, shortTapEighth: true });
    // off is not written, so the record is as it was before the switch
    expect(serializeEntryPrefs(DEFAULT_ENTRY_PREFS)).toBe(JSON.stringify({ schemaVersion: 1, shortTapEighth: false }));
  });

  it('ft_1_02d.AC34 the cursor following the pointer is off unless turned on, and a record from before reads as off', () => {
    expect(DEFAULT_ENTRY_PREFS.followPointer).toBeUndefined();
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: true })).followPointer).toBeUndefined();
    const on = parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, followPointer: true }));
    expect(on.followPointer).toBe(true);
    // a mistyped value reads as off and keeps the settings beside it
    const bad = parseEntryPrefs(JSON.stringify({ schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: true, vimKeys: true, followPointer: 'yes' }));
    expect(bad).toEqual({ schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: true, vimKeys: true });
  });

  it('ft_1_02f.AC1 the write mode is step unless set, and a record from before reads as step, with no version bump', () => {
    expect(writeModeOf(DEFAULT_ENTRY_PREFS)).toBe('step');
    for (const mode of ['off', 'step', 'played'] as const) {
      expect(writeModeOf(parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, writeMode: mode })))).toBe(mode);
    }
    expect(writeModeOf(parseEntryPrefs(JSON.stringify({ schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: false, writeMode: 'loud' })))).toBe('step');
  });

  it('ft_1_02f.AC3 the take grid is the eighth unless set', () => {
    expect(takeGridOf(DEFAULT_ENTRY_PREFS)).toBe('eighth');
    expect(takeGridOf(parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, takeGrid: 'sixteenth' })))).toBe('sixteenth');
    expect(takeGridOf(parseEntryPrefs(JSON.stringify({ schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: false, takeGrid: 3 })))).toBe('eighth');
  });

  it('ft_1_02f.AC8 the new piece card is on unless turned off', () => {
    expect(DEFAULT_ENTRY_PREFS.askOnNew).toBeUndefined();
    expect(parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, askOnNew: false })).askOnNew).toBe(false);
    expect(parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, askOnNew: true })).askOnNew).toBeUndefined();
  });

  it('ft_1_02f.AC9 the click of a take is on unless turned off', () => {
    expect(DEFAULT_ENTRY_PREFS.takeClick).toBeUndefined();
    expect(parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, takeClick: false })).takeClick).toBe(false);
    expect(parseEntryPrefs(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, takeClick: true })).takeClick).toBeUndefined();
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: ENTRY_PREFS_VERSION, shortTapEighth: false, takeClick: 'no', askOnNew: false })).askOnNew).toBe(false);
  });
});

describe('the settings of a take and of the wheel', () => {
  it('ft_1_02f.AC12 ft_1_02f.AC14 ft_1_02d.AC60 the tempo, the click\'s loudness and the wheel come back as saved; the defaults are not written', () => {
    const prefs = { ...DEFAULT_ENTRY_PREFS, takeClickLevel: 'soft', takePercent: 75, wheelChanges: 'length' } as const;
    expect(parseEntryPrefs(serializeEntryPrefs(prefs))).toEqual(prefs);
    expect(serializeEntryPrefs({ ...DEFAULT_ENTRY_PREFS, takeClickLevel: 'loud', takePercent: 100, wheelChanges: 'pitch' })).toBe(serializeEntryPrefs(DEFAULT_ENTRY_PREFS));
  });

  it('a mistyped value reads as its default', () => {
    expect(parseEntryPrefs(JSON.stringify({ schemaVersion: 1, shortTapEighth: true, takeClickLevel: 'roar', takePercent: 33, wheelChanges: 4 }))).toEqual({ schemaVersion: 1, shortTapEighth: true });
  });

  it('ft_1_02f.AC14 a press steps the click from off through soft and middle to loud and round', () => {
    expect((['off', 'soft', 'middle', 'loud'] as const).map(nextClick)).toEqual(['soft', 'middle', 'loud', 'off']);
  });
});
