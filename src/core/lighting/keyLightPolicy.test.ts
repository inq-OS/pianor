// Covers ft_Y_06.AC7 (no policy: a teaching run offers nothing, a standalone run is free), AC8 (the teacher's offer and its narrowing), AC9 (the sanctuary), AC10 (no device, no lighting).
import { describe, expect, it } from 'vitest';
import {
  DEVICE_SUPPORT_URL, countSanctuaryWrong, deviceCanLight, nextKeyboardChoice, keyLightAvailability, mayLightKeys, sanctuaryOpen, showsKeyLightSwitch, startSanctuaryCount,
  runKindOf, type LightRun, type RunStart, type TeacherKeyLights,
} from './keyLightPolicy';

const teaching = (extra: Partial<LightRun> = {}): LightRun => ({ kind: 'teaching', playerLevel: 1, ...extra });
const standalone: LightRun = { kind: 'standalone', playerLevel: 9, piece: 'hard-piece' };
const ask = (run: LightRun, policy?: TeacherKeyLights, extra: { sanctuaryOpen?: boolean } = {}) =>
  keyLightAvailability({ choice: 'ez-220', run, ...(policy ? { policy } : {}), ...extra });

describe('ft_Y_06.AC7 standalone and teaching runs without a policy', () => {
  it('a standalone run is free at any level and for any piece, whatever the teacher set', () => {
    expect(ask(standalone)).toBe('free');
    expect(ask(standalone, { allow: false, maxLevel: 1, pieces: { 'hard-piece': 'deny' } })).toBe('free');
  });

  it('a teaching run offers nothing with no policy, or with allow off', () => {
    expect(ask(teaching())).toBe('withheld');
    expect(ask(teaching(), {})).toBe('withheld');
    expect(ask(teaching(), { allow: false })).toBe('withheld');
  });
});

describe('ft_Y_06.AC8 the teacher offers it', () => {
  it('allow offers the switch in a teaching run', () => {
    expect(ask(teaching(), { allow: true })).toBe('offered');
  });

  it('characters narrow it, and a run of no character is then not offered', () => {
    const policy: TeacherKeyLights = { allow: true, characters: ['puuvaim'] };
    expect(ask(teaching({ character: 'puuvaim' }), policy)).toBe('offered');
    expect(ask(teaching({ character: 'kiur' }), policy)).toBe('withheld');
    expect(ask(teaching(), policy)).toBe('withheld');
  });

  it('maxLevel narrows it by the player level, the level itself still offered', () => {
    const policy: TeacherKeyLights = { allow: true, maxLevel: 3 };
    expect(ask(teaching({ playerLevel: 3 }), policy)).toBe('offered');
    expect(ask(teaching({ playerLevel: 4 }), policy)).toBe('withheld');
  });

  it('a piece beats the rest in both directions', () => {
    expect(ask(teaching({ piece: 'a' }), { pieces: { a: 'allow' } })).toBe('offered');
    expect(ask(teaching({ piece: 'a' }), { allow: true, characters: ['x'], maxLevel: 0, pieces: { a: 'allow' } })).toBe('offered');
    expect(ask(teaching({ piece: 'a' }), { allow: true, pieces: { a: 'deny' } })).toBe('withheld');
    expect(ask(teaching({ piece: 'b' }), { allow: true, pieces: { a: 'deny' } })).toBe('offered');
  });

  it('the student switch off keeps every key dark, offered or free', () => {
    expect(mayLightKeys('offered', false)).toBe(false);
    expect(mayLightKeys('free', false)).toBe(false);
    expect(mayLightKeys('offered', true)).toBe(true);
    expect(mayLightKeys('free', true)).toBe(true);
    expect(mayLightKeys('withheld', true)).toBe(false);
    expect(mayLightKeys('unavailable', true)).toBe(false);
  });
});

describe('ft_Y_06.AC9 the sanctuary', () => {
  const bar: TeacherKeyLights = { sanctuary: { after: 2, unit: 'bar' } };
  const piece: TeacherKeyLights = { sanctuary: { after: 2, unit: 'piece' } };

  it('opens after the wrong presses in the bar and closes in the next bar', () => {
    let count = startSanctuaryCount();
    count = countSanctuaryWrong(count, bar.sanctuary, 4);
    expect(sanctuaryOpen(count, bar.sanctuary, 4)).toBe(false);
    count = countSanctuaryWrong(count, bar.sanctuary, 4);
    expect(sanctuaryOpen(count, bar.sanctuary, 4)).toBe(true);
    expect(sanctuaryOpen(count, bar.sanctuary, 5)).toBe(false);
    count = countSanctuaryWrong(count, bar.sanctuary, 5);
    expect(count).toEqual({ unit: 5, wrong: 1 });
  });

  it('with the unit piece the count keeps over the bars', () => {
    let count = startSanctuaryCount();
    count = countSanctuaryWrong(count, piece.sanctuary, 1);
    count = countSanctuaryWrong(count, piece.sanctuary, 7);
    expect(sanctuaryOpen(count, piece.sanctuary, 9)).toBe(true);
  });

  it('offers the switch where it was withheld, and never lights a key by itself', () => {
    expect(ask(teaching(), bar, { sanctuaryOpen: true })).toBe('offered');
    expect(ask(teaching(), bar, { sanctuaryOpen: false })).toBe('withheld');
    expect(mayLightKeys(ask(teaching(), bar, { sanctuaryOpen: true }), false)).toBe(false);
  });

  it('is not opened without a sanctuary, or on a piece the teacher denied', () => {
    expect(ask(teaching(), {}, { sanctuaryOpen: true })).toBe('withheld');
    expect(ask(teaching({ piece: 'a' }), { ...bar, pieces: { a: 'deny' } }, { sanctuaryOpen: true })).toBe('withheld');
  });

  it('counts nothing with no sanctuary', () => {
    const count = startSanctuaryCount();
    expect(countSanctuaryWrong(count, undefined, 1)).toBe(count);
    expect(sanctuaryOpen(count, undefined, 1)).toBe(false);
  });
});

describe('ft_Y_06.AC10 no device, no lighting', () => {
  it('an acoustic piano, or a connected keyboard that does not light keys, makes lighting unavailable in every run', () => {
    const policy: TeacherKeyLights = { allow: true };
    expect(keyLightAvailability({ choice: 'acoustic', run: standalone, policy })).toBe('unavailable');
    expect(keyLightAvailability({ choice: 'acoustic', run: teaching(), policy })).toBe('unavailable');
    expect(keyLightAvailability({ choice: 'ez-220', connectedLights: false, run: standalone })).toBe('unavailable');
    expect(mayLightKeys('unavailable', true)).toBe(false);
    expect(showsKeyLightSwitch('unavailable')).toBe(false);
  });

  it('with the EZ-220 chosen it all stands, connected or not', () => {
    expect(deviceCanLight('ez-220')).toBe(true);
    expect(deviceCanLight('ez-220', true)).toBe(true);
    expect(showsKeyLightSwitch('free')).toBe(true);
    expect(showsKeyLightSwitch('offered')).toBe(true);
    expect(showsKeyLightSwitch('withheld')).toBe(false);
  });
});

describe('ft_Y_06.AC11 request device support', () => {
  it('the link is the project issue form and carries nothing but the form name', () => {
    const url = new URL(DEVICE_SUPPORT_URL);
    expect(url.origin).toBe('https://github.com');
    expect(url.pathname.endsWith('/issues/new')).toBe(true);
    expect([...url.searchParams.keys()]).toEqual(['template']);
    expect(url.searchParams.get('template')).toBe('device-support.yml');
  });

  it('the admin button cycles the two keyboards', () => {
    expect(nextKeyboardChoice('ez-220')).toBe('acoustic');
    expect(nextKeyboardChoice('acoustic')).toBe('ez-220');
  });
});

describe('ft_Y_06.AC7 which plays are teaching runs', () => {
  const none: RunStart = { learning: false, characterTeach: false, intro: false, checkup: false, snippet: false };

  it('a play that no teacher tool started is standalone, a draft preview and the editor preview included', () => {
    expect(runKindOf(none)).toBe('standalone');
  });

  it('a learning run, a character teach, the intro, the check-up and a snippet are each a teaching run', () => {
    for (const key of ['learning', 'characterTeach', 'intro', 'checkup', 'snippet'] as const) expect(runKindOf({ ...none, [key]: true }), key).toBe('teaching');
  });
});
