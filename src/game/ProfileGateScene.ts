import { t } from '../core/text/strings';
import { contextOf } from './context';
import { PasswordGateScene } from './PasswordGateScene';
import { startScene } from './scenes';

/** Which player's password the gate asks. */
export interface ProfileGateData {
  id: string;
}

/**
 * The gate in front of a player who set a password or PIN (ft_1_07.AC13, d316): picked on the main menu, the player opens
 * only with it. A wrong one stays here (no lockout); Back returns to the main menu. A child lock between siblings, not security.
 */
export class ProfileGateScene extends PasswordGateScene {
  protected readonly titleKey = 'profileGate.title';
  protected readonly hintKey = 'profileGate.hint';
  private id = '';

  constructor() {
    super('profileGate');
  }

  override init(data?: Partial<ProfileGateData>): void {
    this.id = data?.id ?? '';
    super.init();
  }

  protected lock() {
    return contextOf(this).profileLocks.forProfile(this.id);
  }

  /** The heading names the player whose password it is. */
  protected override title(): string {
    const name = contextOf(this).profiles.profiles.find((p) => p.id === this.id)?.name ?? '';
    return t('profileGate.title', { name });
  }

  protected open(): void {
    void contextOf(this).profiles.switchTo(this.id).catch(() => 'unreadable' as const).then((result) => {
      if (result === 'ok') startScene(this, 'profile');
      else startScene(this, 'profiles', { busy: result === 'busy' });
    });
  }

  protected override back(): void {
    startScene(this, 'profiles');
  }
}
