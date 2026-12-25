import { t } from '../core/text/strings';
import { contextOf } from './context';
import { PasswordGateScene } from './PasswordGateScene';
import type { PracticeData } from './PracticeScene';
import { startScene } from './scenes';
import { readPlans } from './visit/lookNow';

/** Which player's password the gate asks. */
export interface ProfileGateData {
  id: string;
  /** Practice to open once the gate is passed, in place of the player's room (the teacher's This week, core_10.AC9). */
  practice?: PracticeData;
}

/**
 * The gate in front of a player who set a password or PIN (ft_1_07.AC13, d316): picked on the main menu, the player opens
 * only with it. A wrong one stays here (no lockout); Back returns to the main menu. A child lock between siblings, not security.
 */
export class ProfileGateScene extends PasswordGateScene {
  protected readonly titleKey = 'profileGate.title';
  protected readonly hintKey = 'profileGate.hint';
  private id = '';
  private practice: PracticeData | undefined;

  constructor() {
    super('profileGate');
  }

  override init(data?: Partial<ProfileGateData>): void {
    this.id = data?.id ?? '';
    this.practice = data?.practice;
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
    void contextOf(this).profiles.switchTo(this.id).catch(() => 'unreadable' as const).then(async (result) => {
      if (result === 'ok') await readPlans(this);
      if (result === 'ok' && this.practice) startScene(this, 'practice', this.practice);
      else if (result === 'ok') startScene(this, 'profile');
      else startScene(this, 'profiles', { busy: result === 'busy' });
    });
  }

  protected override back(): void {
    startScene(this, 'profiles');
  }
}
