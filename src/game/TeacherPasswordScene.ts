import { contextOf } from './context';
import { PasswordChangeScene } from './PasswordChangeScene';
import { startScene } from './scenes';
import { guardTeacher } from './adminGuard';

/** Change the teacher's own password (ft_1_26.AC1, d140); back to her screen, also once it is changed. */
export class TeacherPasswordScene extends PasswordChangeScene {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  /** Written in her register, as her other screens are (d145). */
  protected override inRegister = true;
  protected readonly titleKey = 'teacherPassword.title';

  private player: string | undefined;

  constructor() {
    super('teacherPassword');
  }

  override init(data?: { player?: string }): void {
    this.player = data?.player;
    super.init();
  }

  protected lock() {
    return contextOf(this).teacher.lock;
  }

  protected guard(): void {
    guardTeacher(this);
  }

  protected override back(): void {
    // the player she was looking at, on the page the password's button stands on
    startScene(this, 'teacher', { ...(this.player === undefined ? {} : { player: this.player }), view: 'setup' });
  }
}
