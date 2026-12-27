import Phaser from 'phaser';
import { nextLateLightShare, type LateLightShare } from '../core/admin/adminSettings';
import { nextPianoSound, type PianoSoundKind } from '../core/sound/pianoSound';
import { t, type StringKey } from '../core/text/strings';
import { DEVICE_SUPPORT_URL, nextKeyboardChoice, type KeyboardChoice } from '../core/lighting/keyLightPolicy';
import type { MicrophoneState } from '../io/keyboard';
import { leaveFor } from './adminGuard';
import { contextOf } from './context';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { C } from './ui/pixel/palette';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { restartScene, startScene } from './scenes';
import { LOCK } from './ui/pixel/sprites';
import { ICONS } from './ui/pixel/iconArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { AdminAskScene, type FlowCell } from './AdminAskScene';

/** What the admin screen shows on arrival: what last happened (a device note, a failure). */
export interface AdminData {
  status?: string;
}

const MARGIN = 6;
const FIRST_Y = 24;
const ROW_HEIGHT = 14;
const GAP = 4;
/** Between rows: tight, so a dev server's two rows of dev pages stand clear of the strip on the laptop's full screen in either language. */
const ROW_GAP = 2;
const HEAD_HEIGHT = 11;
const SECTION_GAP = 2;

const PIANO_LABELS: Record<PianoSoundKind, StringKey> = { auto: 'adminPages.pianoAuto', full: 'adminPages.pianoFull', light: 'adminPages.pianoLight', keyboard: 'adminPages.pianoKeyboard' };
const KEYBOARD_LABELS: Record<KeyboardChoice, StringKey> = { 'ez-220': 'adminPages.keyboardEz220', acoustic: 'adminPages.keyboardAcoustic' };
const LATE_LABELS: Record<LateLightShare, StringKey> = { 0.25: 'adminPages.lateLight25', 0.5: 'adminPages.lateLight50', 0.75: 'adminPages.lateLight75', 1: 'adminPages.lateLight100' };
const PIANO_NOTES: Record<PianoSoundKind, StringKey> = { auto: 'adminPages.pianoAutoNote', full: 'adminPages.pianoFullNote', light: 'adminPages.pianoLightNote', keyboard: 'adminPages.pianoKeyboardNote' };

/** The dev pages (`?demo=…`, `?autoplay=1`) open only in a dev server, so they are left out of a production build. */
const DEV_PAGES = [
  { key: 'adminPages.demo', query: '?autoplay=1' },
  { key: 'adminPages.preview', query: '?demo=preview' },
  { key: 'adminPages.keys', query: '?demo=keys' },
  { key: 'adminPages.audio', query: '?demo=audio' },
  { key: 'adminPages.profile', query: '?demo=profile' },
] as const;

/** What the admin page says while the microphone of an acoustic piano is asked for and once it answers (ft_Y_25); nothing when off. */
const MICROPHONE_NOTES: Record<MicrophoneState, StringKey | null> = {
  off: null, starting: 'adminPages.microphoneAsking', on: 'adminPages.microphoneOn', unsupported: 'adminPages.microphoneMissing', denied: 'adminPages.microphoneDenied', failed: 'adminPages.microphoneFailed',
};

/**
 * The admin's main menu (ft_1_07, ft_1_07.AC15): Players first (the list, then each player's own page with every action on
 * them), then this device (hardware test, admin password, note length, piano) and, in a dev server, the dev pages and the
 * draft switch, all on this one screen. It stays open 30 minutes after the password, or until the lock (ft_1_07.AC8).
 */
export class AdminScene extends AdminAskScene {
  private drafts = false;

  constructor() {
    super('admin');
  }

  init(data?: AdminData): void {
    this.reset(data?.status ?? '');
  }

  override create(): void {
    super.create();
    // the microphone's answer comes after the press that asked for it (ft_Y_25): the page says it once it is known
    const microphone = contextOf(this).microphone;
    if (microphone) {
      const off = microphone.onState((state) => {
        const status = MICROPHONE_NOTES[state];
        if (status && this.scene.isActive()) restartScene(this, { status: t(status) });
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    }
    void contextOf(this).admin.drafts().then((on) => {
      this.drafts = on;
      if (this.scene.isActive()) this.redraw();
    });
  }

  protected title(): string {
    return t('admin.title');
  }

  protected leave(): void {
    leaveFor(this, 'admin');
  }

  protected drawPage(): void {
    const { width } = this.px;
    const { admin, flags } = contextOf(this);
    const area = (top: number) => ({ left: MARGIN, right: width - MARGIN, top });
    const heading = (top: number, key: StringKey) => {
      this.label(MARGIN, top + SECTION_GAP + 2, t(key), C.gold);
      return top + SECTION_GAP + HEAD_HEIGHT;
    };
    let top = this.flow([
      { label: t('admin.players'), icon: TOOL_ICONS.head, onClick: () => startScene(this, 'adminPlayers') },
      // the character dashboard (ft_1_50): every character's defaults for all the players of this device
      { label: t('admin.cast'), icon: TOOL_ICONS.steps, onClick: () => startScene(this, 'adminCast') },
      // how late the keyboard and the computer are, and the MIDI timing log's switch (ft_Y_27): grown-ups only; beside Characters,
      // as on the power user's errand manager, so the device list keeps its rows and the dev pages stay on the screen
      { label: t('adminPages.timing'), icon: ICONS.ear, onClick: () => this.open('timing.html') },
    ], area(FIRST_Y), ROW_HEIGHT, GAP, ROW_GAP);

    const sound = contextOf(this).adminSettings.pianoSound;
    const late = contextOf(this).adminSettings.lateLightShare;
    const { keyboard } = contextOf(this).adminSettings;
    const device: FlowCell[] = [
      { label: t('adminPages.spike'), icon: ICONS.freePlay, onClick: () => this.open('spike.html') },
      { label: t('admin.password'), icon: ICONS.admin, onClick: () => startScene(this, 'adminPassword') },
      // the piano (ft_0_07.AC3, AC4, AC6): by itself, full samples, light ones (short and mono), or the attached EZ-220; switched while the game runs
      {
        label: t(PIANO_LABELS[sound]), icon: ICONS.ear,
        onClick: () => {
          const to = nextPianoSound(sound);
          void contextOf(this).audio.piano.setSound(to);
          void admin.setPianoSound(to)
            .then(() => {
              contextOf(this).adminSettings = { ...contextOf(this).adminSettings, pianoSound: to };
              restartScene(this, { status: t(PIANO_NOTES[to]) });
            })
            .catch(() => restartScene(this, { status: t('admin.failed') }));
        },
      },
      // the keyboard this computer plays (ft_Y_06 rule 8): one on the USB cable, or an acoustic piano, where no screen mentions key lighting
      {
        label: t(KEYBOARD_LABELS[keyboard]), icon: ICONS.freePlay,
        onClick: () => {
          const to = nextKeyboardChoice(keyboard);
          // the acoustic piano is heard through the microphone (ft_Y_25); asked for now, in the press, as browsers want
          contextOf(this).microphone?.setOn(to === 'acoustic');
          void admin.setKeyboard(to)
            .then(() => {
              contextOf(this).adminSettings = { ...contextOf(this).adminSettings, keyboard: to };
              // the microphone may have answered first: its answer stays the page's word
              const heard = to === 'acoustic' ? MICROPHONE_NOTES[contextOf(this).microphone?.state() ?? 'off'] : null;
              restartScene(this, { status: t(heard ?? KEYBOARD_LABELS[to]) });
            })
            .catch(() => restartScene(this, { status: t('admin.failed') }));
        },
      },
    ];
    // what a key lit only after wrong presses costs (ft_Y_06.AC6): the practice strip's key and lit bulb;
    // not drawn where the keyboard cannot light keys
    if (keyLightsOnDevice(contextOf(this))) {
      device.push({
        label: t(LATE_LABELS[late]), icon: TOOL_ICONS.keyLightOn,
        onClick: () => {
          const to = nextLateLightShare(late);
          void admin.setLateLightShare(to)
            .then(() => {
              contextOf(this).adminSettings = { ...contextOf(this).adminSettings, lateLightShare: to };
              contextOf(this).profiles.setLateLightShare(to);
              restartScene(this, { status: t('adminPages.lateLightNote') });
            })
            .catch(() => restartScene(this, { status: t('admin.failed') }));
        },
      });
    }
    // a keyboard this list lacks: the project's issue form in the browser, where the model is written (ft_Y_06 rule 9); nothing is
    // sent from here; last, apart from the keyboard button, and its own arrow-out icon says it leaves the game
    device.push({ label: t('adminPages.requestDevice'), icon: TOOL_ICONS.external, onClick: () => { window.open(DEVICE_SUPPORT_URL, '_blank', 'noopener'); } });
    top = this.flow(device, area(heading(top, 'admin.device')), ROW_HEIGHT, GAP, ROW_GAP);

    if (!flags.devTools) return;
    const dev: FlowCell[] = DEV_PAGES.map((page) => ({ label: t(page.key), icon: TOOL_ICONS.link, onClick: () => this.open(page.query) }));
    // the switch only matters in `npm run start`: a plain dev server always shows drafts
    if (!flags.draftsShown) {
      dev.push({
        label: t(this.drafts ? 'adminPages.drafts' : 'adminPages.draftsOff'), icon: TOOL_ICONS.write,
        onClick: () => void admin.setDrafts(!this.drafts)
          .then(() => restartScene(this, { status: t('adminPages.draftsNote') }))
          .catch(() => restartScene(this, { status: t('admin.failed') })),
      });
    }
    this.flow(dev, area(heading(top, 'admin.devPages')), ROW_HEIGHT, GAP, ROW_GAP);
  }

  /** Opens a page of the game in this tab, or another (same origin, so the same saves). */
  private open(target: string, tab: '_self' | '_blank' = '_self'): void {
    window.open(new URL(target, contextOf(this).flags.pageBase).href, tab);
  }

  /** The lock (ft_1_07.AC8) closes the admin features before their 30 minutes are up and returns to the main menu (d088). */
  protected override toolbarItems(): ToolbarItem[] {
    const { admin } = contextOf(this);
    return [
      { label: t('admin.lock'), icon: LOCK, iconOnly: true, tooltip: t('admin.lock'), onClick: () => { admin.lock(); startScene(this, 'profiles'); } },
      // every number the rules are tuned by, and the ones that may change without a new build (ft_1_63): a gear on the strip, as the
      // page's rows are full; in a tab of its own, so the game keeps running beside it and takes a tried value at once (rule 9)
      { label: t('adminPages.system'), icon: ICONS.settings, iconOnly: true, tooltip: t('adminPages.system'), onClick: () => this.open('system.html', '_blank') },
      // the generator workbench (ft_1_69): ask the phrase generator, listen and mark; a die on the strip, as the page's rows are full
      { label: t('bench.title'), icon: ICONS.dice, iconOnly: true, tooltip: t('bench.title'), onClick: () => startScene(this, 'generatorBench') },
      // teach the game the piano attached by USB (ft_1_89): its keys, lights and sound; on the strip for the same reason
      { label: t('pianoSetup.title'), icon: ICONS.freePlay, iconOnly: true, tooltip: t('pianoSetup.title'), onClick: () => startScene(this, 'pianoSetup', { from: 'admin' }) },
    ];
  }
}
