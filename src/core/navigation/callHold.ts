import { callKeys, LOST_MS, PIANO_NAV_RULES, type EndKeys } from './pianoNavigation';

/** One key going down or up, with whatever the caller hands on (`event`). */
interface Key<E> {
  readonly down: boolean;
  readonly midi: number;
  readonly ms: number;
  readonly event: E;
}

/**
 * The calling keys on a screen that plays (ft_1_90 rule 11): pressed in a quiet moment they are held back until it is clear
 * that they are music, so a call is never judged as wrong notes. Every other key goes through at once. Pure; the caller asks
 * `release` when `dueMs` comes, and `answered` when the keys called.
 */
export class CallHold<E> {
  private waiting: Key<E>[] = [];
  /** The keys down now, and when each went down. */
  private readonly down = new Map<number, number>();
  private musicMs = -Infinity;

  /** When the keys held back go on: a lone one if the other has not come, the two if they are not let go; null when nothing waits. */
  get dueMs(): number | null {
    const [first] = this.waiting;
    return first ? first.ms + (this.pressed < callKeys(this.ends).length ? PIANO_NAV_RULES.togetherMs : PIANO_NAV_RULES.callMs) : null;
  }

  /** How many calling keys wait: a piano that tells a press twice has not pressed two. */
  private get pressed(): number {
    return new Set(this.waiting.filter((w) => w.down).map((w) => w.midi)).size;
  }

  private ends: EndKeys = { low: 36, high: 96 };

  /** What goes on to the screen now. `asked`: the piece asks for a calling key, so it is music. */
  key(key: Key<E>, ends: EndKeys, asked: boolean): E[] {
    this.ends = ends;
    const calls = callKeys(ends), calling = calls.includes(key.midi);
    const alone = [...this.down].every(([midi, at]) => key.ms - at >= LOST_MS || this.waiting.some((w) => w.midi === midi));
    this.note(key, calling);
    if (key.down && calling && !asked && alone && key.ms - this.musicMs >= PIANO_NAV_RULES.quietMs) {
      const late = this.release(key.ms);
      this.waiting.push(key);
      return late;
    }
    // of the two held back together, the first let go still belongs to the call
    if (!key.down && this.pressed === calls.length && this.down.size > 0) {
      this.waiting.push(key);
      return [];
    }
    return [...this.drop(), key.event];
  }

  /** A key where nobody can call (a menu, a screen that does not play): it goes through at once, and is still known to be down or let go. */
  through(key: Key<E>, ends: EndKeys | null): E[] {
    this.note(key, ends !== null && callKeys(ends).includes(key.midi));
    return [...this.drop(), key.event];
  }

  private note({ down, midi, ms }: Key<E>, calling: boolean): void {
    if (down) this.down.set(midi, ms);
    else this.down.delete(midi);
    if (!calling) this.musicMs = ms;
  }

  /** The keys whose wait is over at `ms`. */
  release(ms: number): E[] {
    return this.dueMs !== null && ms >= this.dueMs ? this.drop() : [];
  }

  /** The keys go elsewhere from now on: what was held back, and nothing counts as down after it. */
  answered(): E[] {
    this.down.clear();
    return this.drop();
  }

  /** Everything held back, which is no longer. */
  drop(): E[] {
    const events = this.waiting.map((w) => w.event);
    this.waiting = [];
    return events;
  }
}
