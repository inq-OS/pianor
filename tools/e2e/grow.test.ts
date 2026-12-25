import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { characterDefSchema } from '../../src/core/character/character';
import { grownCharacters, grownPieces, type Json } from './grow';

const read = (path: string): Json => JSON.parse(readFileSync(new URL(`../../content/${path}`, import.meta.url), 'utf8')) as Json;

describe('grown content for a trial of the browser tests', () => {
  it('makes two visitors the game can load, told apart by name', () => {
    const source = read('characters/accordionist.json');
    const made = grownCharacters(source).map((c) => characterDefSchema.parse(c));
    expect(made.map((c) => c.id)).toEqual(['grown-one', 'grown-two']);
    // a generated name is shown as the id where the character is only listed
    expect(made.every((c) => c.name.kind === 'generated')).toBe(true);
  });

  it('copies pieces evenly from the approved ones, each with an id and a title of its own', () => {
    const metas = Array.from({ length: 10 }, (_, i) => ({ id: `p-${i}`, status: i === 0 ? 'draft' : 'approved', title: `P ${i}` }));
    const made = grownPieces(metas, 3);
    expect(made.map((m) => m.from)).toEqual(['p-1', 'p-4', 'p-7']);
    expect(new Set(made.map((m) => m.meta['title'])).size).toBe(3);
  });
});
