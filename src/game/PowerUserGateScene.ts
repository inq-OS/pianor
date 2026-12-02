import { t } from '../core/text/strings';
import { contextOf } from './context';
import { PasswordGateScene } from './PasswordGateScene';
import { startScene } from './scenes';

/** Where Back leads from a power user's tools: the main menu (from its gear) or the room (from the desk, ft_Y_20.AC7). */
export interface PowerUserData {
  readonly back?: 'profiles' | 'profile';
}

/**
 * The gate in front of a power user's tools (ft_Y_20.AC6, d317): the errand manager opens with the active player's own
 * password or PIN, and only while that player is a power user. A wrong one stays here (no lockout); Back returns to where it
 * was opened from (the main menu's gear, or the desk in the room).
 */
export class PowerUserGateScene extends PasswordGateScene {
  protected readonly titleKey = 'profileGate.title';
  protected readonly hintKey = 'profileGate.hint';

  constructor() {
    super('powerUserGate');
  }

  private from: NonNullable<PowerUserData['back']> = 'profiles';

  override init(data?: PowerUserData): void {
    super.init();
    this.from = data?.back ?? 'profiles';
  }

  protected lock() {
    return contextOf(this).powerLock;
  }

  /** The heading names the player whose password it is. */
  protected override title(): string {
    return t('profileGate.title', { name: contextOf(this).profiles.profile.name });
  }

  protected open(): void {
    startScene(this, 'teacherHome', { back: this.from });
  }

  protected override back(): void {
    startScene(this, this.from);
  }
}
