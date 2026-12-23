/**
 * The variation engine's entry (core_19 rule 1): a change applied to a known phrase, then the gate (rule 2). Pure; the same
 * phrase, change and seed give the same answer.
 */
import { octave, widen } from './changes.ts';
import { CHANGE_KINDS, type Change, type KnownPhrase, type Refusal, type VariationOptions, type VariationResult } from './contract.ts';
import { dotted } from './dotted.ts';
import { playable, soundable } from './gate.ts';
import { held } from './held.ts';
import { atHome, key, shift, type Home } from './move.ts';
import { mode } from './mode.ts';
import type { Changed } from './parts.ts';
import { slip } from './slip.ts';

const known = (kind: unknown): kind is Change['kind'] => (CHANGE_KINDS as readonly unknown[]).includes(kind);

function apply(change: Change, phrase: KnownPhrase, seed: string): Changed | Refusal {
  switch (change.kind) {
    case 'octave':
      return octave(change, phrase);
    case 'widen':
      return widen(change, phrase, seed);
    case 'key':
      return key(change, phrase);
    case 'shift':
      return shift(change, phrase);
    case 'dotted':
      return dotted(change, phrase, seed);
    case 'held':
      return held(change, phrase);
    case 'mode':
      return mode(change, phrase);
    case 'slip':
      return slip(change, phrase, seed);
  }
}

/** Changes `phrase` by `change` (its argument) with `seed`, or refuses with the reason; the changed phrase passed the gate. */
export function variation(change: Change, phrase: KnownPhrase, seed: string, options: VariationOptions = {}): VariationResult {
  if (!known(change.kind)) return { ok: false, reason: 'unknown-change', detail: `no change "${String(change.kind)}"` };
  const changed = apply(change, phrase, seed);
  if ('reason' in changed) return { ok: false, ...changed };
  const result = { chart: changed.chart, bars: phrase.bars };
  const refused = change.kind === 'slip' ? soundable(result) : playable(result, options);
  if (refused) return { ok: false, ...refused };
  return { ok: true, phrase: result, derivation: { change, seed, hand: changed.hand, moved: changed.moved, ...(changed.added ? { added: changed.added } : {}) } };
}

/** `phrase` at another home (rule 8), every interval kept, or refused with the reason; what is returned passed the gate. */
export function moved(phrase: KnownPhrase, home: Home, options: VariationOptions = {}): { readonly ok: true; readonly phrase: KnownPhrase } | ({ readonly ok: false } & Refusal) {
  const changed = atHome(phrase, home);
  if ('reason' in changed) return { ok: false, ...changed };
  const result = { chart: changed.chart, bars: phrase.bars };
  const refused = playable(result, options);
  return refused ? { ok: false, ...refused } : { ok: true, phrase: result };
}
