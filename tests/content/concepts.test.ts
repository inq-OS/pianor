// The concept package contract (ft_1_52 rule 9, program-concepts section 5): every shipped concept parses, stands for a
// ladder there is, is carried by a character with a prize ladder, and asks no more made pairs than an exchange has turns.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { maxTurns, EXCHANGE_RULES } from '../../src/core/exchange/answer';
import { CONCEPT_MARKS } from '../../src/core/layout/exchangeStrip';
import { parseConcept } from '../../src/core/exchange/concept';
import { charactersAvailable } from '../../src/core/island/available';

const root = join(import.meta.dirname, '../..');
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));
const files = readdirSync(join(root, 'content/concepts')).filter((f) => f.endsWith('.json'));

describe('the shipped concepts (ft_1_52 rule 9)', () => {
  it('there is at least one', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s keeps the contract', (file) => {
    const concept = parseConcept(read(`content/concepts/${file}`));
    expect(`${concept.id}.json`).toBe(file);
    const ladder = read(`content/ladders/${concept.ladder}.json`) as { id: string; levels: unknown[] };
    expect(ladder.id).toBe(concept.ladder);
    // its exchange shows a mark (rule 8)
    expect(CONCEPT_MARKS[concept.ladder]?.length ?? 0).toBeGreaterThan(0);
    const carrier = read(`content/characters/${concept.carrier}.json`) as { prizes?: string[] };
    expect(carrier.prizes?.length ?? 0).toBeGreaterThan(0);
    expect(concept.madeQuestions).toBeLessThanOrEqual(maxTurns(EXCHANGE_RULES));
  });

  it.each(files)('ft_1_52.AC5 the character of %s counts as available while it stands in an open scene, so whenever its exchange can be offered', (file) => {
    const { carrier } = parseConcept(read(`content/concepts/${file}`));
    const cast = { characters: {}, picked: {}, wanderers: {}, helper: null };
    expect(charactersAvailable({ ...cast, characters: { [carrier]: 'knoll' } })).toBe(true);
    expect(charactersAvailable(cast)).toBe(false);
  });
});
