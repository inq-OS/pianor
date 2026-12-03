/**
 * The lost-save sign and the steps that must settle (docs/architecture/maintenance.md): a save that failed is never silent,
 * and a screen that waits on a step never hangs when the step fails. The sign is one picture left of the gear (`PixelScene`),
 * shown on every screen while the latest save of anything failed; its tooltip says what was lost. No Phaser here.
 */
import type { StringKey } from '../core/text/strings';

/** What failed to save: by default the player's progress (an XP, a world, a learning step). */
const PROGRESS: StringKey = 'results.saveFailed';

export class SaveSign {
  /** Each thing whose latest save failed (`profile:<id>`, `world:<id>`, `song:<id>`), with what its tooltip says. */
  private readonly failed = new Map<string, StringKey>();
  private readonly listeners = new Set<() => void>();

  /** The tooltip of the sign shown now (the latest failure's), or null while every save went through. */
  get shown(): StringKey | null {
    return [...this.failed.values()].pop() ?? null;
  }

  /** A save of `what` ended: failed, the sign shows; saved, a failure of the same thing before it is taken back. */
  record(what: string, saved: boolean, failedKey: StringKey = PROGRESS): void {
    const before = this.shown;
    this.failed.delete(what);
    if (!saved) this.failed.set(what, failedKey);
    if (this.shown !== before) this.listeners.forEach((listener) => listener());
  }

  /** Follows a save that returns whether it was stored: a rejection counts as failed and is logged. Never rejects. */
  watch(what: string, saving: Promise<boolean>, failedKey: StringKey = PROGRESS): Promise<boolean> {
    return saving.catch((error: unknown) => {
      console.warn(`save of ${what} threw`, error);
      return false;
    }).then((saved) => {
      if (!saved) console.warn(`save of ${what} failed`);
      this.record(what, saved, failedKey);
      return saved;
    });
  }

  /** Called after every change of `shown`; returns the unsubscribe. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** Runs `step` now and resolves once it is done, whether it threw, rejected or went through; a failure is logged as `what`. */
export function settle(what: string, step: () => unknown): Promise<void> {
  return new Promise<unknown>((resolve) => resolve(step()))
    .catch((error: unknown) => console.error(`${what} failed`, error))
    .then(() => undefined);
}

/** Resolves once every promise given has settled, whatever each came to: a screen that waits on them before it leaves never hangs. */
export function allSettled(promises: readonly (Promise<unknown> | null | undefined)[]): Promise<void> {
  return Promise.allSettled(promises.map((p) => p ?? Promise.resolve())).then(() => undefined);
}
