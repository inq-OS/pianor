import { KiurLife, type KiurAct, type KiurWish } from '../../core/room/kiurLife';
import { actSong } from '../ui/pixel/kiur/kiurMotion';
import type { PlaceSounds } from '../placeSounds';

/**
 * The one Kiur of the living room in this run of the game (ft_1_66): the room and the piece's map over it both ask here what he
 * does, on the game's one clock, so he flies on as one screen gives way to the other, and his song is started once.
 */
let life: KiurLife | null = null;
let act: KiurAct | null = null;

/** What he does at `time` (ms of the game's clock); starts and stops his song as he does. */
export function kiurAt(time: number, wish: KiurWish, sounds?: Pick<PlaceSounds, 'kiurSings' | 'kiurStops'>, pan: (now: KiurAct) => number = () => 0): KiurAct {
  life ??= new KiurLife(Date.now() % 1_000_000);
  const now = life.at(time, wish);
  if (now.seed !== act?.seed) {
    if (act && time < act.until) sounds?.kiurStops();
    // an act already under way as he is seen again is heard from where it is, in step with his bill
    const late = (time - now.from) / 1000;
    const notes = actSong(now).filter((note) => note.at >= late).map((note) => ({ ...note, at: note.at - late }));
    if (notes.length > 0) sounds?.kiurSings(notes, pan(now));
  }
  act = now;
  return now;
}
