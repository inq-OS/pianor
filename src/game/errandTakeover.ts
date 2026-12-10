import { takeoverList } from '../core/errands/errands';
import type { GameContext } from './context';
import { startScene } from './scenes';

/** How often the errand book is read for a list that takes over the screen. */
const LOOK_MS = 3000;

/**
 * A list the parent let take over the screen (ft_Y_17.AC33): while the player's delivered list is not done, whatever screen
 * is shown, the room is shown instead, with the list's sheet open and not closable (the room does that). `active` gives the
 * screen now shown (its key and the scene), null when there is none or none can be left.
 */
export function watchErrandTakeover(
  context: Pick<GameContext, 'teacher' | 'profiles'>,
  active: () => { key: string; scene: Parameters<typeof startScene>[0] } | null,
  everyMs = LOOK_MS,
): () => void {
  let busy = false;
  const look = async (): Promise<void> => {
    const now = active();
    if (busy || !now || now.key === 'profile') return;
    busy = true;
    try {
      const read = await context.teacher.home.readBook();
      if (read.ok && takeoverList(read.book, context.profiles.profile.id) && active()?.key === now.key) startScene(now.scene, 'profile');
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void look(), everyMs);
  return () => clearInterval(timer);
}
