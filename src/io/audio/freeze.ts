import type { TimeStop } from '../TimeStop';

/** The part of `AudioContext` that stops and goes on. */
export interface FreezableContext {
  readonly state: string;
  suspend(): Promise<void>;
  resume(): Promise<void>;
}

/** Sound that never ran (no press yet) is left as it is, so the first press still starts it. */
export function timeStop(context: FreezableContext): TimeStop {
  let stopped = false;
  return {
    async stop() {
      if (stopped || context.state !== 'running') return;
      stopped = true;
      await context.suspend().catch(() => undefined);
    },
    async goOn() {
      if (!stopped) return;
      stopped = false;
      await context.resume().catch(() => undefined);
    },
  };
}
