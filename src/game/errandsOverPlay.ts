import { ringNotes, ringsOverPlay } from '../core/errands/phoneRing';
import type { ErrandBook } from '../core/errands/errands';
import { applySchedules, dueSchedules, repeatId, todayOf } from '../core/errands/schedules';
import type { GameContext } from './context';

/** How often the errand book is read away from the room, as the room reads it. */
const LOOK_MS = 5000;

/**
 * Errands while the student is away from the room, playing (ft_Y_17.AC29): the room's telephone is not there, so a new
 * errand waits for the room, which rings for it on the student's return. Only for a player whose errands the parent let
 * ring over play does a new errand ring here, once, over whatever is played. The first read away from the room is the
 * baseline: what came before it rings in the room. A repeating list due now is sent from here too (AC30). `inRoom` says whether the room is the screen shown.
 */
export function watchErrandsOverPlay(context: Pick<GameContext, 'teacher' | 'profiles' | 'soundEffects' | 'adminSettings' | 'flags'>, inRoom: () => boolean, everyMs = LOOK_MS): () => void {
  let before: ErrandBook | null = null;
  let busy = false;
  const look = async (): Promise<void> => {
    if (inRoom()) {
      before = null;
      return;
    }
    if (busy) return;
    busy = true;
    try {
      const read = await context.teacher.home.readBook();
      if (!read.ok || inRoom()) return;
      // a repeating list whose time has come is sent away from the room too (ft_Y_17.AC30): it rings here only if the parent let it
      const today = todayOf(new Date(context.flags.sky.now ?? Date.now()));
      if (dueSchedules(read.book, today).length > 0) await context.teacher.home.change((b) => applySchedules(b, today, repeatId(), Date.now()));
      const player = context.profiles.profile.id;
      if (before && ringsOverPlay(before, read.book, player)) context.soundEffects?.playNotes(ringNotes({ ...context.adminSettings.phoneRing, rings: 1 }), 0, true);
      before = read.book;
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void look(), everyMs);
  return () => clearInterval(timer);
}
