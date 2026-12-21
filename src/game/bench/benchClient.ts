/**
 * Asks the workbench's worker for a draw (ft_1_69 rule 4), one at a time: a new ask while one runs waits for it. Where the
 * browser has no module workers the draw runs here, holding the page for the second or two it takes.
 */
import { benchDraw, type BenchDraw, type Pins, type PoolContext, type PoolRequest } from '../../core/templates';
import { benchContext } from './benchContent';

export interface BenchAsk {
  readonly id: number;
  readonly request: PoolRequest;
  readonly pins: Pins;
  /** The runs of eight notes of the page's pieces (`referenceWindows`); read with the first ask only. */
  readonly avoid: readonly string[];
}

export type BenchAnswer = { readonly id: number; readonly ok: true; readonly draw: BenchDraw } | { readonly id: number; readonly ok: false; readonly error: string };

export class BenchClient {
  private worker: Worker | null = null;
  private next = 1;
  private waiting = new Map<number, (answer: BenchAnswer) => void>();
  private inline: PoolContext | null = null;

  constructor(private readonly avoid: () => ReadonlySet<string>) {}

  draw(request: PoolRequest, pins: Pins): Promise<BenchDraw> {
    const id = this.next++;
    const worker = this.start();
    if (!worker) {
      this.inline ??= benchContext(this.avoid());
      return Promise.resolve().then(() => benchDraw(request, pins, this.inline!));
    }
    return new Promise<BenchDraw>((resolve, reject) => {
      this.waiting.set(id, (answer) => (answer.ok ? resolve(answer.draw) : reject(new Error(answer.error))));
      const ask: BenchAsk = { id, request, pins, avoid: id === 1 ? [...this.avoid()] : [] };
      worker.postMessage(ask);
    });
  }

  /** Stops the worker; draws still waiting are never answered. */
  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }

  private start(): Worker | null {
    if (this.worker || typeof Worker === 'undefined') return this.worker;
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
    return this.worker;
  }
}
