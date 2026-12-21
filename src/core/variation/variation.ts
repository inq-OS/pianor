/**
 * The variation engine's entry (core_19 rule 1): a change applied to a known phrase, then the gate. Pure; the same phrase,
 * change and seed give the same answer.
 */
import { CHANGE_KINDS, type Change, type KnownPhrase, type VariationOptions, type VariationResult } from './contract.ts';

const known = (kind: unknown): kind is Change['kind'] => (CHANGE_KINDS as readonly unknown[]).includes(kind);

/** Changes `phrase` by `change` (its argument) with `seed`, or refuses with the reason. */
export function variation(change: Change, phrase: KnownPhrase, seed: string, options: VariationOptions = {}): VariationResult {
  if (!known(change.kind)) return { ok: false, reason: 'unknown-change', detail: `no change "${String(change.kind)}"` };
  // Slice 1 builds the changes and the gate behind this contract; until then every change is refused.
  const where = `bars ${phrase.bars.from}-${phrase.bars.to}, seed ${seed}${options.limits ? ', with limits' : ''}`;
  return { ok: false, reason: 'unknown-change', detail: `"${change.kind}" is not built yet (${where})` };
}
