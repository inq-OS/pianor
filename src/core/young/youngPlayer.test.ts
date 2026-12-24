// Covers ft_1_61.AC1 (the young player switch and its key-light wait) and ft_1_61.AC2 (a young player's teaching runs offer the light).
import { describe, expect, it } from 'vitest';
import { keyLightAwaited, keyLightUse, keyLitNow, markKeyLit, recordWrongPress, startKeyLightPlay } from '../judge/keyLightHint';
import { keyLightAvailability, type LightRun } from '../lighting/keyLightPolicy';
import { lightSettingsFor, LIGHT_AFTER_SECONDS, nextLightAfter, songsOnStaff, YOUNG_DEFAULTS, youngHelpOn, youngLightPolicy, YOUNG_SWITCHES } from './youngPlayer';

const teaching: LightRun = { kind: 'teaching', playerLevel: 3, piece: 'twinkle', character: 'kiur' };

describe('young player (ft_1_61)', () => {
  it('ft_1_61.AC18 the shelf\'s songs stand on the big staff, and count there, at that stage alone', () => {
    expect(songsOnStaff({ lightAfterS: 5, stage: 'steps' })).toBe(true);
    expect(songsOnStaff({ lightAfterS: 5, stage: 'row' })).toBe(false);
    expect(songsOnStaff({ lightAfterS: 5 })).toBe(false);
    expect(songsOnStaff(undefined)).toBe(false);
  });

  it('ft_1_61.AC1 a young player starts with the key light after 5 seconds', () => {
    expect(YOUNG_DEFAULTS.lightAfterS).toBe(5);
    expect(LIGHT_AFTER_SECONDS).toContain(5);
  });

  it('ft_1_61.AC1 the wait steps through its choices and round again', () => {
    expect(nextLightAfter(5)).toBe(LIGHT_AFTER_SECONDS[LIGHT_AFTER_SECONDS.indexOf(5) + 1]);
    expect(nextLightAfter(LIGHT_AFTER_SECONDS[LIGHT_AFTER_SECONDS.length - 1]!)).toBe(LIGHT_AFTER_SECONDS[0]);
    expect(nextLightAfter(7)).toBe(LIGHT_AFTER_SECONDS[0]);
  });

  it('ft_1_61.AC1 a young player\'s light comes after the wait alone; one who is not young keeps their own settings', () => {
    const own = { enabled: true, afterWrong: 2 };
    expect(lightSettingsFor(own, { lightAfterS: 8 })).toMatchObject({ enabled: true, afterSeconds: 8 });
    expect(lightSettingsFor({ ...own, enabled: false }, { lightAfterS: 8 }).enabled).toBe(false);
    expect(lightSettingsFor(own, undefined)).toBe(own);
  });

  it('ft_1_61.AC1 wrong presses never light the key of a young player before the wait is over', () => {
    const settings = lightSettingsFor({ enabled: true, afterWrong: 0 }, { lightAfterS: 5 });
    let play = keyLightAwaited(startKeyLightPlay(), 0, 0);
    for (let i = 0; i < 9; i++) play = { ...play, counter: recordWrongPress(play.counter, 0) };
    expect(keyLitNow(play, settings, 0, 4999)).toBe(false);
    expect(keyLitNow(play, settings, 0, 5000)).toBe(true);
    expect(keyLightUse(markKeyLit(play), settings)).toBe('late');
  });

  it('ft_1_61.AC2 a young player\'s teaching runs offer the light with no policy of the teacher', () => {
    expect(keyLightAvailability({ choice: 'ez-220', run: teaching })).toBe('withheld');
    expect(keyLightAvailability({ choice: 'ez-220', run: teaching, policy: youngLightPolicy(undefined, YOUNG_DEFAULTS) })).toBe('offered');
  });

  it('ft_1_61.AC2 a piece the teacher denied stays dark, and her other limits still narrow it', () => {
    const denied = youngLightPolicy({ pieces: { twinkle: 'deny' } }, YOUNG_DEFAULTS);
    expect(keyLightAvailability({ choice: 'ez-220', run: teaching, policy: denied })).toBe('withheld');
    const capped = youngLightPolicy({ maxLevel: 2 }, YOUNG_DEFAULTS);
    expect(keyLightAvailability({ choice: 'ez-220', run: teaching, policy: capped })).toBe('withheld');
  });

  it('a player who is not young keeps the teacher\'s policy as it is', () => {
    const policy = { allow: false };
    expect(youngLightPolicy(policy, undefined)).toBe(policy);
    expect(youngLightPolicy(undefined, undefined)).toBeUndefined();
  });

  it('an acoustic piano lights nothing, young or not', () => {
    expect(keyLightAvailability({ choice: 'acoustic', run: teaching, policy: youngLightPolicy(undefined, YOUNG_DEFAULTS) })).toBe('unavailable');
  });
});

describe('the teacher switches each help of a young player (ft_1_61.AC6)', () => {
  it('ft_1_61.AC6 every help is on until she switches it off', () => {
    expect(YOUNG_SWITCHES.every((help) => youngHelpOn({ lightAfterS: 5 }, help))).toBe(true);
    expect(youngHelpOn({ lightAfterS: 5, ring: false }, 'ring')).toBe(false);
    expect(youngHelpOn({ lightAfterS: 5, ring: false }, 'grows')).toBe(true);
  });

  it('ft_1_61.AC12 notes first: holding a note\'s length and the marks start off and are switched on as a later step', () => {
    expect(youngHelpOn(YOUNG_DEFAULTS, 'holds')).toBe(false);
    expect(youngHelpOn({ lightAfterS: 5, holds: false }, 'holds')).toBe(false);
    expect(youngHelpOn({ lightAfterS: 5, holds: true }, 'holds')).toBe(true);
    expect(youngHelpOn(YOUNG_DEFAULTS, 'marks')).toBe(false);
    expect(youngHelpOn(YOUNG_DEFAULTS, 'shine')).toBe(true);
  });
});
