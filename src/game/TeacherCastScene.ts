import type { Curriculum } from '../core/curriculum/curriculum';
import type { CastHolder } from '../core/island/cast';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { CastPage } from './CastPage';
import { contextOf } from './context';
import { startScene } from './scenes';

/** Whose cast. */
export interface TeacherCastData {
  player: string;
}

/**
 * The teacher runs the cast for a player (ft_1_37), as `CastPage` lays it out; Save keeps the whole draft in the player's
 * curriculum. What she leaves alone is the device's default from the admin's character dashboard (ft_1_50), shown as the
 * value, and a setting she turns back to it is dropped from her cast.
 */
export class TeacherCastScene extends CastPage<Curriculum> {
  private player = '';

  constructor() {
    super('teacherCast');
  }

  init(data: TeacherCastData): void {
    this.player = data.player;
    this.resetCast();
  }

  protected guard(): void {
    guardTeacher(this);
  }

  protected heading(): string {
    return t('teacher.cast');
  }

  protected override readingKey(): string {
    return this.player;
  }

  protected readCast(): Promise<Curriculum | null> {
    return contextOf(this).profiles.curriculumOf(this.player);
  }

  protected override readDefaults(): Promise<CastHolder> {
    return contextOf(this).castDefaults.read();
  }

  /** Saves the player's curriculum (its own save document, d136). */
  protected keep(next: Curriculum): Promise<boolean> {
    return contextOf(this).profiles.saveCurriculum(this.player, next);
  }

  protected leavePage(): void {
    startScene(this, 'teacher', { player: this.player });
  }
}
