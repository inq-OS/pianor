import { t } from '../core/text/strings';
import { contextOf } from './context';
import { PasswordChangeScene } from './PasswordChangeScene';
import { startScene } from './scenes';
import type { SettingsData } from './SettingsScene';
import type { ToolbarItem } from './ui/pixel/PixelScene';

/** Whether the active player has a password now, and the settings page to go back to. */
export interface ProfilePasswordData {
  locked: boolean;
  settings?: SettingsData;
}

/**
 * The active player's own password or PIN (ft_1_07.AC12, d316), from the key on the settings toolbar. With none set, the new
 * one is typed twice; with one set, the old one first, and "No password" removes it, only with the old one typed. Back to
 * the settings, also once it is saved. Typed with the laptop keyboard, shown as stars.
 */
export class ProfilePasswordScene extends PasswordChangeScene {
  protected readonly titleKey = 'profilePassword.title';
  private settings: SettingsData = {};

  constructor() {
    super('profilePassword');
  }

  override init(data?: Partial<ProfilePasswordData>): void {
    this.askOld = data?.locked ?? false;
    this.hintKey = this.askOld ? 'profilePassword.hintLocked' : 'profilePassword.hintNew';
    this.settings = data?.settings ?? {};
    super.init();
  }

  /** The settings' key may be pressed before it knew whether a password is set: the record itself decides the old box. */
  override create(): void {
    super.create();
    const context = contextOf(this);
    void context.profileLocks.hasActivePassword(context.profiles.profile.id).catch(() => null).then((locked) => {
      if (locked === null || locked === this.askOld || !this.scene.isActive()) return;
      this.init({ locked, settings: this.settings });
      this.redraw();
    });
  }

  protected lock() {
    return contextOf(this).profileLocks.forProfile(contextOf(this).profiles.profile.id);
  }

  /** A player's own screen: no admin lock in front of it. */
  protected guard(): void {}

  /** Save in words beside the Enter key, and with a password set, removing it, only with the old one typed in its box. */
  protected override extra(): ToolbarItem[] {
    const save = { label: t('profilePassword.save'), onClick: () => void this.save() };
    return this.askOld ? [save, { label: t('profilePassword.remove'), onClick: () => void this.remove() }] : [save];
  }

  private async remove(): Promise<void> {
    const context = contextOf(this);
    const removed = await context.profileLocks.disable(context.profiles.profile.id, this.oldTyped()).catch(() => null);
    if (removed === true) this.back();
    else this.refused(t(removed === null ? 'admin.failed' : 'adminPassword.wrong'));
  }

  protected override back(): void {
    startScene(this, 'settings', this.settings);
  }
}
