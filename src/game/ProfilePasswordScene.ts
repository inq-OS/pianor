import { t } from '../core/text/strings';
import { contextOf } from './context';
import { PasswordChangeScene } from './PasswordChangeScene';
import { startScene } from './scenes';
import type { SettingsData } from './SettingsScene';
import type { ToolbarItem } from './ui/pixel/PixelScene';
import { ICONS } from './ui/pixel/iconArt';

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
  /** The player's own screen: their name in the toolbar. */
  protected override toolbarPlayer = true;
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

  protected lock() {
    return contextOf(this).profileLocks.forProfile(contextOf(this).profiles.profile.id);
  }

  /** A player's own screen: no admin lock in front of it. */
  protected guard(): void {}

  /** With a password set: remove it, only with the old one typed in its box. */
  protected override extra(): ToolbarItem | null {
    if (!this.askOld) return null;
    return { label: t('profilePassword.remove'), icon: ICONS.admin, onClick: () => void this.remove() };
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
