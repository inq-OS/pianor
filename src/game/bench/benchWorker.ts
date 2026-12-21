/**
 * The workbench's draws off the game's main loop (ft_1_69 rule 4): a request and its pins in, the pairs out. The content
 * is read once per worker; the runs of eight notes to avoid come with the first request.
 */
import { BENCH_RULES, benchDraw, type PoolContext } from '../../core/templates';
import { benchContext } from './benchContent';
import type { BenchAsk, BenchAnswer } from './benchClient';

let context: PoolContext | null = null;
const reply = (answer: BenchAnswer) => (globalThis as unknown as { postMessage(message: unknown): void }).postMessage(answer);

globalThis.addEventListener('message', (event: MessageEvent<BenchAsk>) => {
  const ask = event.data;
  try {
    context ??= benchContext(new Set(ask.avoid));
    reply({ id: ask.id, ok: true, draw: benchDraw(ask.request, ask.pins, context, BENCH_RULES.maxDrawn, ask.switches) });
  } catch (error) {
    reply({ id: ask.id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
