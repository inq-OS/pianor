import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../core/text/language';
import { t } from '../../core/text/strings';
import { actionForCode, hotkeyLabel } from './hotkeys';

afterEach(() => setLanguage('en'));

describe('hotkeyLabel: the key in brackets after a name', () => {
  it('names the space bar in the language shown: Space in English, tühik in Estonian', () => {
    expect(hotkeyLabel('Start again', 'reset')).toBe('Start again [Space]');
    setLanguage('et');
    expect(hotkeyLabel('Uuesti algusest', 'reset')).toBe('Uuesti algusest [tühik]');
  });

  it('keeps a letter key as its letter', () => {
    setLanguage('et');
    expect(hotkeyLabel('Lõik', 'section')).toBe('Lõik [Shift+R]');
  });
});

describe('the focus key (ft_0_09 rule 1)', () => {
  it('ft_0_09.AC5 K shows the staff alone, plain (K is no key of the computer-keyboard piano)', () => {
    expect(actionForCode('KeyK')).toBe('focus');
    expect(actionForCode('KeyK', true)).toBeNull();
  });

  it('ft_0_09.AC5 the Focus cell names its key in both languages', () => {
    expect(hotkeyLabel(t('practice.focusTip'), 'focus')).toMatch(/\[K\]$/);
    setLanguage('et');
    expect(hotkeyLabel(t('practice.focusTip'), 'focus')).toMatch(/^Ainult .*\[K\]$/);
  });
});

describe('the versions key (ft_1_80 rule 4)', () => {
  it('ft_1_80.AC13 Shift+V opens the versions, and V alone stays a key of the computer-keyboard piano', () => {
    expect(actionForCode('KeyV', true)).toBe('versions');
    expect(actionForCode('KeyV')).toBeNull();
    expect(hotkeyLabel(t('practice.versions'), 'versions')).toMatch(/\[Shift\+V\]$/);
  });
});
