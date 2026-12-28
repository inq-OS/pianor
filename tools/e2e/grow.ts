/** New content for a trial of the browser tests: what the book and the island may look like next week. Pure. */
export type Json = Record<string, unknown>;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** `count` approved pieces copied evenly from those there are, so of every level, under titles spread over the alphabet. */
export function grownPieces(metas: Json[], count: number): { from: string; meta: Json }[] {
  const real = metas.filter((m) => m['status'] === 'approved' && !m['character']);
  return Array.from({ length: Math.min(count, real.length) }, (_, i) => {
    const source = real[Math.floor((i * real.length) / Math.min(count, real.length))]!;
    const title = `${LETTERS[(i * 7) % LETTERS.length]}olden Newcomer ${i + 1}`;
    return { from: String(source['id']), meta: { ...source, id: `grown-${i + 1}`, title, titles: { et: title } } };
  });
}

/** Two visitors made from one there is, under a name of their own (their id): they go to the same scenes and stand in the way there. */
export function grownCharacters(source: Json): Json[] {
  return ['grown-one', 'grown-two'].map((id) => ({ ...source, id, name: { kind: 'generated', pool: 'et-given-family' }, phrases: {} }));
}
