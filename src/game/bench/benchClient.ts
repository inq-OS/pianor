/**
 * Asks the generator's worker for a draw, the remakes that fit a pair, or one remake (the workbench, ft_1_69 rule 4,
 * slice 3), or for a concept character's made questions (ft_1_52); the worker answers its asks in turn. Where the browser
 * has no module workers, or the worker fails to load, the job runs here, holding the page for the second or two it takes
 * (unless the client was told not to).
 */
import {
  BENCH_RULES, benchDraw, remake, remakeChoices, switchedContext,
  type BenchDraw, type BenchSwitches, type MadePair, type MadeQuestion, type MadeRequest, type Pins, type PoolContext, type PoolRequest, type RemakeChange, type RemakeChoices, type RemakeKind, type RemakeResult,
} from '../../core/templates';
import { voicedSource } from '../../core/voices';
import { generatorContext, SHIPPED_VOICES } from '../generatorContent';

/** A job for the worker, and what it answers. */
export type BenchJob =
  | { readonly type: 'draw'; readonly request: PoolRequest; readonly pins: Pins; readonly switches: BenchSwitches }
  | { readonly type: 'choices'; readonly pair: MadePair; readonly kind: RemakeKind; readonly bar: number; readonly switches: BenchSwitches }
  | { readonly type: 'remake'; readonly pair: MadePair; readonly change: RemakeChange; readonly switches: BenchSwitches }
  /** A concept character's made questions (ft_1_52 rule 2). */
  | { readonly type: 'questions'; readonly request: MadeRequest };
interface BenchResults {
  draw: BenchDraw;
  choices: RemakeChoices;
  remake: RemakeResult;
  questions: readonly MadeQuestion[];
}

export interface BenchAsk {
  readonly id: number;
  readonly job: BenchJob;
  /** The runs of eight notes of the page's pieces (`referenceWindows`); read with the first ask only. */
  readonly avoid: readonly string[];
}

export type BenchAnswer = { readonly id: number; readonly ok: true; readonly result: unknown } | { readonly id: number; readonly ok: false; readonly error: string };

/** A job done against the generator's content: the same here and in the worker. */
export function runBenchJob(job: BenchJob, context: PoolContext): BenchResults[BenchJob['type']] {
  switch (job.type) {
    case 'draw':
      return benchDraw(job.request, job.pins, context, BENCH_RULES.maxDrawn, job.switches);
    case 'choices':
      return remakeChoices(job.pair, job.kind, job.bar, switchedContext(context, job.switches));
    case 'remake':
      return remake(job.pair, job.change, switchedContext(context, job.switches));
    case 'questions':
      return voicedSource(context, SHIPPED_VOICES)(job.request);
  }
}

export class BenchClient {
  private worker: Worker | null = null;
  private next = 1;
  private waiting = new Map<number, (answer: BenchAnswer) => void>();
  private inline: PoolContext | null = null;
  /** The worker failed once: every later job runs here. */
  private broken = false;

  /** `here`: whether a job may run on the page when there is no worker; false refuses it (nothing may hold the page). */
  constructor(private readonly avoid: () => ReadonlySet<string>, private readonly here = true) {}

  draw(request: PoolRequest, pins: Pins, switches: BenchSwitches): Promise<BenchDraw> {
    return this.ask<'draw'>({ type: 'draw', request, pins, switches });
  }

  /** The remakes of one kind that fit the pair (on bar `bar`, counted from 0, for a cell or a figure). */
  choices(pair: MadePair, kind: RemakeKind, bar: number, switches: BenchSwitches): Promise<RemakeChoices> {
    return this.ask<'choices'>({ type: 'choices', pair, kind, bar, switches });
  }

  remake(pair: MadePair, change: RemakeChange, switches: BenchSwitches): Promise<RemakeResult> {
    return this.ask<'remake'>({ type: 'remake', pair, change, switches });
  }

  questions(request: MadeRequest): Promise<readonly MadeQuestion[]> {
    return this.ask<'questions'>({ type: 'questions', request });
  }

  /** Stops the worker; jobs still waiting are never answered. */
  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }

  private ask<T extends BenchJob['type']>(job: Extract<BenchJob, { type: T }>): Promise<BenchResults[T]> {
    const id = this.next++;
    const worker = this.start();
    if (!worker) {
      if (!this.here) return Promise.reject(new Error('no worker'));
      this.inline ??= generatorContext(this.avoid());
      return Promise.resolve().then(() => runBenchJob(job, this.inline!) as BenchResults[T]);
    }
    return new Promise<BenchResults[T]>((resolve, reject) => {
      this.waiting.set(id, (answer) => (answer.ok ? resolve(answer.result as BenchResults[T]) : reject(new Error(answer.error))));
      const ask: BenchAsk = { id, job, avoid: id === 1 ? [...this.avoid()] : [] };
      worker.postMessage(ask);
    });
  }

  private start(): Worker | null {
    if (this.worker || this.broken || typeof Worker === 'undefined') return this.worker;
    try {
      this.worker = new Worker(new URL('./benchWorker.ts', import.meta.url), { type: 'module' });
    } catch {
      return null;
    }
    this.worker.addEventListener('message', (event: MessageEvent<BenchAnswer>) => {
      const answer = this.waiting.get(event.data.id);
      this.waiting.delete(event.data.id);
      answer?.(event.data);
    });
    // a worker that cannot load or answer: the jobs waiting on it fail with a reason, the next ones run here
    const fail = () => {
      this.broken = true;
      this.worker?.terminate();
      this.worker = null;
      for (const [id, answer] of this.waiting) answer({ id, ok: false, error: 'the worker stopped' });
      this.waiting.clear();
    };
    this.worker.addEventListener('error', fail);
    this.worker.addEventListener('messageerror', fail);
    return this.worker;
  }
}
