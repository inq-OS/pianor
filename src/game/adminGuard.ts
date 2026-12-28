import type Phaser from 'phaser';
import type { PasswordLock } from '../io/admin/passwordLock';
import { contextOf } from './context';
import { PIANO_PRESSED } from './ui/piano/pianoPressed';
import { fullAccess } from './fullAccess';
import { goTo, startScene, type ReturnTo } from './scenes';

/**
 * Keeps a locked screen behind its password (ft_1_07.AC8, d140): a locked one goes to its gate at once, an open one goes
 * there when its 30 minutes run out. Call it at the end of the screen's `create`.
 */
export function guardLocked(scene: Phaser.Scene, lock: PasswordLock, gate: 'adminGate' | 'teacherGate' | 'powerUserGate'): void {
  const left = lock.unlockedFor();
  if (left <= 0) {
    startScene(scene, gate);
    return;
  }
  // a window renewed meanwhile runs on
  scene.time.delayedCall(left, () => guardLocked(scene, lock, gate));
}

/** Keeps an admin screen behind the admin password (ft_1_07.AC8). */
export function guardAdmin(scene: Phaser.Scene): void {
  guardLocked(scene, contextOf(scene).admin, 'adminGate');
}

/**
 * Keeps a teacher's screen behind her own password (ft_1_26.AC1, d140). Her 30 minutes start again with every page opened and
 * every press, so they never run out on a page in use in the middle of a lesson.
 */
export function guardTeacher(scene: Phaser.Scene): void {
  const { lock } = contextOf(scene).teacher;
  lock.renew();
  guardLocked(scene, lock, 'teacherGate');
  scene.input.on('pointerdown', () => lock.renew());
  // a press by the piano's notes is one too (ft_1_90)
  const renew = () => { lock.renew(); };
  scene.events.on(PIANO_PRESSED, renew);
  scene.events.once('shutdown', () => scene.events.off(PIANO_PRESSED, renew));
}

/** Where the Admin button goes: straight in while the admin features are open, else to the password gate. */
export function adminEntry(scene: Phaser.Scene): 'admin' | 'adminGate' {
  return contextOf(scene).admin.unlockedFor() > 0 ? 'admin' : 'adminGate';
}

/** Where the academic hat goes: straight to the teacher's screen while it is open, else to her gate (ft_1_26.AC1). */
export function teacherEntry(scene: Phaser.Scene): 'teacher' | 'teacherGate' {
  return contextOf(scene).teacher.lock.unlockedFor() > 0 ? 'teacher' : 'teacherGate';
}

/**
 * Keeps a power user's screen (the errand manager) behind their own password; a player who is no power user goes to the main
 * menu (ft_Y_20.AC6). Opened from the desk in the room (`room`) it asks no password: the power user gave it to play as
 * themselves (ft_Y_20.AC7).
 */
export function guardPowerUser(scene: Phaser.Scene, from: { room?: boolean } = {}): void {
  if (!fullAccess(scene)) {
    startScene(scene, 'profiles');
    return;
  }
  if (from.room) return;
  guardLocked(scene, contextOf(scene).powerLock, 'powerUserGate');
}

/** Where the errand manager's item goes: straight in while the power user's tools are open, else to their gate. */
export function powerUserEntry(scene: Phaser.Scene): 'teacherHome' | 'powerUserGate' {
  return contextOf(scene).powerLock.unlockedFor() > 0 ? 'teacherHome' : 'powerUserGate';
}

/** The screen the admin pages and the teacher's screen return to; none means the main menu. Kept in memory only, as the locks are. */
const returns: Record<'admin' | 'teacher', ReturnTo | null> = { admin: null, teacher: null };

/**
 * Opens the admin pages (through the gate while they are locked) from `scene`; leaving them goes back to `back`, or to the main
 * menu when none is given (ft_1_07.AC17: the wrench on any player's settings opens admin too).
 */
export function openAdmin(scene: Phaser.Scene, back?: ReturnTo): void {
  returns.admin = back ?? null;
  startScene(scene, adminEntry(scene));
}

/** What the teacher's gate opens in place of her screen (`teacherMay`). */
let onward: ReturnTo | null = null;

/**
 * Whether the teacher may act on `scene` at once: her screen is open (its 30 minutes start again). Else her gate opens: the
 * password goes on to `onward`, Back to `back` (ft_1_55.AC17).
 */
export function teacherMay(scene: Phaser.Scene, ways: { onward: ReturnTo; back: ReturnTo }): boolean {
  const { lock } = contextOf(scene).teacher;
  if (lock.unlockedFor() > 0) {
    lock.renew();
    return true;
  }
  onward = ways.onward;
  returns.teacher = ways.back;
  startScene(scene, 'teacherGate');
  return false;
}

/** The teacher's gate was opened with her password: on to what she pressed, or to her screen. */
export function passTeacherGate(scene: Phaser.Scene): void {
  const to = onward;
  onward = null;
  if (to === null) {
    startScene(scene, 'teacher');
    return;
  }
  returns.teacher = null;
  goTo(scene, to);
}

/** Opens the teacher's screen (through her gate while it is locked) from `scene`, as `openAdmin` does (ft_1_26.AC10). */
export function openTeacher(scene: Phaser.Scene, back?: ReturnTo): void {
  returns.teacher = back ?? null;
  onward = null;
  startScene(scene, teacherEntry(scene));
}

/** Leaves the admin pages or the teacher's screen (or their gate) for the screen they were opened from. */
export function leaveFor(scene: Phaser.Scene, which: 'admin' | 'teacher'): void {
  const back = returns[which];
  returns[which] = null;
  if (which === 'teacher') onward = null;
  if (back) goTo(scene, back);
  else startScene(scene, 'profiles');
}
