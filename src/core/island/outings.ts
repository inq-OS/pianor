/**
 * The outing under way (ft_1_25.AC8): where the characters stand is settled by the first read once the student is in the
 * room, and holds until they are back in it, so nobody moves while the student is on the island. Kept while the game is
 * open; a reload settles it anew.
 */
import type { DayString } from '../contracts';
import type { Outing } from './habits';

/** An outing of a player on a day. */
interface Out { readonly player: string; readonly day: DayString; readonly outing: Outing }

export class Outings {
  private started = 0;
  private current: Out | null = null;

  /** The student is in the room: the next outing is settled by the next read. */
  start(): void {
    this.started += 1;
    this.current = null;
  }

  /**
   * Begins a read of who stands where: what it gives back settles the outing, or gives the one under way. A read that began before the
   * student came into the room holds what was so then, and settles nothing.
   */
  read(): (player: string, day: DayString, settle: () => Outing) => Outing {
    const began = this.started;
    return (player, day, settle) => {
      if (this.current?.player === player && this.current.day === day) return this.current.outing;
      const outing = settle();
      if (began === this.started) this.current = { player, day, outing };
      return outing;
    };
  }
}
