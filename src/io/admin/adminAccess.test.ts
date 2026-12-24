import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { ADMIN_RECORD_KEY, serializeAdminRecord } from '../../core/admin/adminRecord';
import { ADMIN_SETTINGS_KEY } from '../../core/admin/adminSettings';
import { createAdminAccess } from './adminAccess';
import { DEFAULT_RING_PATTERN } from '../../core/errands/phoneRing';

describe('the admin password on a store', () => {
  it('accepts the default password on a fresh device and refuses anything else', async () => {
    const access = createAdminAccess(new MemoryStore());
    expect(await access.check('pianor')).toBe(true);
    expect(await access.check('pianor2')).toBe(false);
    expect(await access.check('')).toBe(false);
  });

  it('accepts only the password of the stored record once it is changed', async () => {
    const store = new MemoryStore();
    // hash of "pianor-test:tuli" with salt "pianor-test" (computed with node's crypto)
    await store.set(ADMIN_RECORD_KEY, serializeAdminRecord({ schemaVersion: 1, salt: 'pianor-test', hash: await hashOf('pianor-test:tuli') }));
    const access = createAdminAccess(store);
    expect(await access.check('tuli')).toBe(true);
    expect(await access.check('pianor')).toBe(false);
  });
});

async function hashOf(text: string): Promise<string> {
  const { sha256Hex } = await import('./sha256');
  return sha256Hex(text);
}

describe('the admin settings on a store', () => {
  it('changes the password for the next check, and keeps the old one out', async () => {
    const access = createAdminAccess(new MemoryStore());
    expect(await access.changePassword('pianor', 'uus', 'uus')).toBe('ok');
    expect(await access.check('uus')).toBe(true);
    expect(await access.check('pianor')).toBe(false);
  });

  it('refuses a change with the old password wrong, and changes nothing', async () => {
    const access = createAdminAccess(new MemoryStore());
    expect(await access.changePassword('vale', 'uus', 'uus')).toBe('wrong');
    expect(await access.check('pianor')).toBe(true);
  });

  it('keeps the draft-pieces setting off until it is turned on', async () => {
    const access = createAdminAccess(new MemoryStore());
    expect(await access.drafts()).toBe(false);
    await access.setDrafts(true);
    expect(await access.drafts()).toBe(true);
    await access.setDrafts(false);
    expect(await access.drafts()).toBe(false);
  });
});

describe('no note-length switch on a store (core_01.AC9)', () => {
  it('core_01.AC9: offers no switch, and a record that turned it off reads without it', async () => {
    const store = new MemoryStore();
    const access = createAdminAccess(store);
    expect('setGradeNoteLength' in access).toBe(false);
    await store.set(ADMIN_SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, gradeNoteLength: false, pianoSound: 'full' }));
    expect(await access.settings()).toEqual({ pianoSound: 'auto', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });

  it('core_01.AC9: the settings keep their own record and leave the password record alone', async () => {
    const store = new MemoryStore();
    await store.set(ADMIN_RECORD_KEY, 'the record');
    await createAdminAccess(store).setPianoSound('light');
    expect(await store.get(ADMIN_RECORD_KEY)).toBe('the record');
    expect(JSON.parse((await store.get(ADMIN_SETTINGS_KEY))!)).toEqual({ schemaVersion: 2, pianoSound: 'light', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });

  it('a store that cannot be read means the defaults', async () => {
    const store = new MemoryStore();
    store.get = () => Promise.reject(new Error('blocked'));
    expect(await createAdminAccess(store).settings()).toEqual({ pianoSound: 'auto', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });
});

describe('the admin unlock window (ft_1_07.AC8)', () => {
  it('ft_1_07.AC8 starts locked; the right password opens it for 30 minutes, a wrong one does not', async () => {
    let clock = 0;
    const access = createAdminAccess(new MemoryStore(), () => clock);
    expect(access.unlockedFor()).toBe(0);
    expect(await access.check('vale')).toBe(false);
    expect(access.unlockedFor()).toBe(0);
    expect(await access.check('pianor')).toBe(true);
    expect(access.unlockedFor()).toBe(30 * 60 * 1000);
    clock = 30 * 60 * 1000 - 1;
    expect(access.unlockedFor()).toBe(1);
    clock = 30 * 60 * 1000;
    expect(access.unlockedFor()).toBe(0);
  });

  it('ft_1_07.AC8 locks at once by hand', async () => {
    const access = createAdminAccess(new MemoryStore(), () => 0);
    await access.check('pianor');
    access.lock();
    expect(access.unlockedFor()).toBe(0);
  });
});

describe('the piano sound switch on a store (ft_0_07.AC3)', () => {
  it('ft_0_07.AC3 is the automatic piano on a fresh device, and light once chosen', async () => {
    const access = createAdminAccess(new MemoryStore());
    expect((await access.settings()).pianoSound).toBe('auto');
    await access.setPianoSound('light');
    expect(await access.settings()).toEqual({ pianoSound: 'light', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
    await access.setPianoSound('full');
    expect((await access.settings()).pianoSound).toBe('full');
  });
});

describe('the late-light share on a store (ft_Y_06.AC6)', () => {
  it('ft_Y_06.AC6 is saved without touching the piano, and the piano switch keeps it', async () => {
    const access = createAdminAccess(new MemoryStore());
    await access.setLateLightShare(0.75);
    expect(await access.settings()).toEqual({ pianoSound: 'auto', lateLightShare: 0.75, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
    await access.setPianoSound('light');
    expect(await access.settings()).toEqual({ pianoSound: 'light', lateLightShare: 0.75, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN });
  });
});

describe('the keyboard on a store (ft_Y_06.AC10)', () => {
  it('ft_Y_06.AC10 is saved without touching the other settings', async () => {
    const access = createAdminAccess(new MemoryStore());
    await access.setLateLightShare(0.25);
    await access.setKeyboard('acoustic');
    expect(await access.settings()).toEqual({ pianoSound: 'auto', lateLightShare: 0.25, keyboard: 'acoustic', phoneRing: DEFAULT_RING_PATTERN });
    await access.setKeyboard('ez-220');
    expect((await access.settings()).keyboard).toBe('ez-220');
  });
});

describe('the telephone\'s ring on a store (ft_Y_17.AC18)', () => {
  it('ft_Y_17.AC18 is saved without touching the other settings', async () => {
    const access = createAdminAccess(new MemoryStore());
    await access.setKeyboard('acoustic');
    await access.setPhoneRing({ ringSeconds: 1, pauseSeconds: 10, rings: 5 });
    expect(await access.settings()).toEqual({ pianoSound: 'auto', lateLightShare: 0.5, keyboard: 'acoustic', phoneRing: { ringSeconds: 1, pauseSeconds: 10, rings: 5 } });
  });
});
