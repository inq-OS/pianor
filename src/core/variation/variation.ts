/**
 * The variation engine's entry (core_19 rule 1): a change applied to a known phrase, then the gate (rule 2). Pure; the same
 * phrase, change and seed give the same answer.
 */
import { octave, widen, type Changed } from './changes.ts';
import { CHANGE_KINDS, type Change, type KnownPhrase, type Refusal, type VariationOptions, type VariationResult } from './contract.ts';
import { playable } from './gate.ts';

const known = (kind: unknown): kind is Change['kind'] => (CHANGE_KINDS as readonly unknown[]).includes(kind);

function apply(change: Change, phrase: KnownPhrase, seed: string): Changed | Refusal {
  switch (change.kind) {
    case 'octave':
      return octave(change, phrase);
    case 'widen':
      return widen(change, phrase, seed);
  }
}

/** Changes `phrase` by `change` (its argument) with `seed`, or refuses with the reason; the changed phrase passed the gate. */
export function variation(change: Change, phrase: KnownPhrase, seed: string, options: VariationOptions = {}): VariationResult {
  if (!known(change.kind)) return { ok: false, reason: 'unknown-change', detail: `no change "${String(change.kind)}"` };
  const changed = apply(change, phrase, seed);
  if ('reason' in changed) return { ok: false, ...changed };
  const result = { chart: changed.chart, bars: phrase.bars };
  const refused = playable(result, options);
  if (refused) return { ok: false, ...refused };
  return { ok: true, phrase: result, derivation: { change, seed, hand: changed.hand, moved: changed.moved } };
}
