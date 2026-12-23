import { gameBlock } from '../core/errands/block';
import { takesOverScreen, type ErrandList } from '../core/errands/errands';
import type { GameContext } from './context';
import { startScene } from './scenes';

/** How often the errand book is read for a list that takes over the screen. */
const LOOK_MS = 3000;

/** The screen now shown: its key, the scene, and the data it was started with. */
export interface ShownScreen {
  key: string;
  scene: Parameters<typeof startScene>[0];
  data?: unknown;
}

/** Whether a screen may stay while `list` holds the screen: only the practice of one of that list's own pieces (ft_Y_17.AC36). */
export function staysUnderTakeover(screen: Pick<ShownScreen, 'key' | 'data'>, list: ErrandList): boolean {
  if (screen.key !== 'practice' || typeof screen.data !== 'object' || screen.data === null) return false;
  const snippet = (screen.data as { snippet?: { list?: unknown } }).snippet;
  return snippet?.list === list.id;
}

/**
 * The screens that stay while a list takes over or the game is blocked (ft_Y_17.AC44): the player list with its gear, the
 * new player's name, the goodbye, the settings, and every screen behind a password (the admin's, the teacher's, the
 * errand manager's), so the management is never locked out. Playing from any of them brings the room back.
 */
export function managementScreen({ key, data }: Pick<ShownScreen, 'key' | 'data'>): boolean {
  // a player's worst bars opened from the teacher's This week (core_10.AC9): still the teacher's
  if (key === 'analyze') return typeof data === 'object' && data !== null && (data as { teacher?: unknown }).teacher !== undefined;
  return ['profiles', 'name', 'goodbye', 'settings'].includes(key) || key.startsWith('admin') || key.startsWith('teacher') || key.endsWith('Gate') || key.endsWith('Password');
}

/**
 * A list the parent let take over the screen (ft_Y_17.AC33, AC35): from the moment it is sent until every errand is ticked,
 * whatever screen is shown, the room is shown instead; the room hands the list over with no ring to answer and keeps its sheet
 * open and not closable. The practice of a piece of that list stays (AC36). `active` gives the screen now shown, null when
 * there is none or none can be left.
 */
export function watchErrandTakeover(
  context: Pick<GameContext, 'teacher' | 'profiles' | 'powerUsers'>,
  active: () => ShownScreen | null,
  everyMs = LOOK_MS,
): () => void {
  let busy = false;
  const look = async (): Promise<void> => {
    const now = active();
    if (busy || !now || now.key === 'profile' || managementScreen(now)) return;
    busy = true;
    try {
      const read = await context.teacher.home.readBook();
      const me = context.profiles.profile.id;
      // a block on any player holds every other one too, but for a power user (ft_Y_17.AC44)
      const list = read.ok ? takesOverScreen(read.book, me) ?? (context.powerUsers.fullAccess(me) ? undefined : gameBlock(read.book, Date.now())) : undefined;
      if (list && !staysUnderTakeover(now, list) && active()?.key === now.key) startScene(now.scene, 'profile');
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void look(), everyMs);
  return () => clearInterval(timer);
}
