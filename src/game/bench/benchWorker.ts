/**
 * The generator's jobs off the game's main loop (ft_1_69 rule 4): the workbench's draw, the remakes that fit a pair and
 * one remake, and a concept character's made questions (ft_1_52). The content is read once per worker; the runs of eight
 * notes to avoid come with the first ask.
 */
import type { PoolContext } from '../../core/templates';
import { generatorContext } from '../generatorContent';
import { runBenchJob, type BenchAsk, type BenchAnswer } from './benchClient';

let context: PoolContext | null = null;
const reply = (answer: BenchAnswer) => (globalThis as unknown as { postMessage(message: unknown): void }).postMessage(answer);

globalThis.addEventListener('message', (event: MessageEvent<BenchAsk>) => {
  const ask = event.data;
  try {
    context ??= generatorContext(new Set(ask.avoid));
    reply({ id: ask.id, ok: true, result: runBenchJob(ask.job, context) });
  } catch (error) {
    reply({ id: ask.id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
