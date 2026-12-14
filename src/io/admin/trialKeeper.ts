/**
 * Runs the System config record and its trial in one page (ft_1_63 rules 5 and 9): the game and the System config page each
 * keep one. It writes the values in force into the rules, follows changes made in another tab of the game (a
 * `BroadcastChannel`), asks when a trial's time is up and reverts it when nobody answers.
 */
import { type SystemConfig } from '../../core/system/systemConfig';
import { applyTunables } from '../../core/system/tunables';
import { effectiveConfig, extendTrial, revertAt, startTrial, trialState, type Trial } from '../../core/system/trial';
import type { SystemConfigStore } from './systemConfigStore';

/** The name of the channel the game's tabs tell each other on that the record or the trial changed. */
export const CONFIG_CHANNEL = 'pianor-system-config';

/** What a tab may hear from another: only that something changed, to be read again from storage. */
export interface ConfigChannel {
  announce(): void;
  listen(onChange: () => void): void;
  close(): void;
}

/** The browser's channel between tabs of the same origin; one that does nothing where there is none. */
export function browserConfigChannel(): ConfigChannel {
  if (typeof BroadcastChannel === 'undefined') return { announce: () => undefined, listen: () => undefined, close: () => undefined };
  const channel = new BroadcastChannel(CONFIG_CHANNEL);
  return {
    announce: () => channel.postMessage('changed'),
    listen: (onChange) => {
      channel.onmessage = () => onChange();
    },
    close: () => channel.close(),
  };
}

export type TrialAnswer = 'save' | 'more' | 'revert';

export interface TrialKeeperOptions {
  store: SystemConfigStore;
  channel: ConfigChannel;
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
  /** The question is up until `revertAt` (ms since 1970), or (null) gone: answered here or in another tab. */
  onAsk?: (revertAt: number | null) => void;
  /** The record in force changed (a trial started, ended or was saved). */
  onChange?: (config: SystemConfig, trial: Trial | null) => void;
  /** Called after a save: the page keeps a copy (backup on disk). */
  onSaved?: (config: SystemConfig) => void;
}

export class TrialKeeper {
  private savedConfig: SystemConfig = { values: {}, touch: {} };
  private running: Trial | null = null;
  private timer: unknown = null;
  private asking = false;
  private readonly now: () => number;
  private readonly setTimer: (run: () => void, ms: number) => unknown;
  private readonly clearTimer: (timer: unknown) => void;

  constructor(private readonly options: TrialKeeperOptions) {
    this.now = options.now ?? Date.now;
    this.setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>));
  }

  /** Reads the record and the trial, writes the values in force into the rules and follows other tabs. */
  async start(): Promise<SystemConfig> {
    this.options.channel.listen(() => void this.reload());
    await this.reload();
    return this.current();
  }

  /** The record in force now: the trial's, else the saved one. */
  current(): SystemConfig {
    return effectiveConfig(this.savedConfig, this.running, this.now());
  }

  saved(): SystemConfig {
    return this.savedConfig;
  }

  trial(): Trial | null {
    return this.running;
  }

  /** Tries `config` from now (a new trial, or the running one changed: its clock starts again). */
  async tryConfig(config: SystemConfig): Promise<void> {
    await this.options.store.writeTrial(startTrial(config, this.now()));
    await this.changed();
  }

  /** Saves the trial's values, tries them longer, or reverts them. */
  async answer(answer: TrialAnswer): Promise<void> {
    const trial = this.running;
    if (!trial) return;
    if (answer === 'save') {
      await this.options.store.write(trial.config);
      await this.options.store.writeTrial(null);
      this.options.onSaved?.(trial.config);
    } else if (answer === 'more') {
      await this.options.store.writeTrial(extendTrial(trial, this.now()));
    } else {
      await this.options.store.writeTrial(null);
    }
    await this.changed();
  }

  /** Writes a record straight in, with no trial (a restore the grown-up already saw). */
  async save(config: SystemConfig): Promise<void> {
    await this.options.store.write(config);
    await this.options.store.writeTrial(null);
    this.options.onSaved?.(config);
    await this.changed();
  }

  stop(): void {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
    this.options.channel.close();
  }

  private async changed(): Promise<void> {
    this.options.channel.announce();
    await this.reload();
  }

  private async reload(): Promise<void> {
    this.savedConfig = await this.options.store.read();
    this.running = await this.options.store.readTrial();
    // a trial nobody answered reverts, here or when the game next starts
    if (this.running && trialState(this.running, this.now()) === 'lapsed') {
      this.running = null;
      await this.options.store.writeTrial(null).catch(() => undefined);
    }
    applyTunables(this.current().values);
    this.schedule();
    this.options.onChange?.(this.current(), this.running);
  }

  private schedule(): void {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
    const trial = this.running;
    const ask = trial !== null && trialState(trial, this.now()) === 'asking';
    if (ask !== this.asking || ask) this.options.onAsk?.(ask ? revertAt(trial) : null);
    this.asking = ask;
    if (!trial) return;
    const next = ask ? revertAt(trial) : trial.until;
    this.timer = this.setTimer(() => void this.reload(), Math.max(0, next - this.now()));
  }
}
