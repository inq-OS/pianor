/**
 * The text of the module `virtual:pieces`: each list as JSON in one string that the module parses, never as an object
 * literal. A literal of the old books' 21 MB is millions of tokens, more than Vite could carry (it stopped with "Failed
 * to convert rust `String` into napi `string`"); one string is one token, and a browser reads it faster too.
 */
const parsed = (list: unknown): string => `JSON.parse(${JSON.stringify(JSON.stringify(list))})`;

export interface PiecesModule { pieces: unknown[]; omittedIds: string[]; bookNumbers: unknown[] }

export function writePiecesModule({ pieces, omittedIds, bookNumbers }: PiecesModule): string {
  return `export default ${parsed(pieces)};\nexport const omittedIds = ${parsed(omittedIds)};\nexport const bookNumbers = ${parsed(bookNumbers)};`;
}

/** What the module gives the game, read back from its text (for the tests). */
export function readPiecesModule(code: string): PiecesModule {
  const match = /^export default JSON\.parse\((".*")\);\nexport const omittedIds = JSON\.parse\((".*")\);\nexport const bookNumbers = JSON\.parse\((".*")\);$/s.exec(code);
  if (!match) throw new Error(`unexpected module: ${code.slice(0, 80)}`);
  const [pieces, omittedIds, bookNumbers] = match.slice(1).map((text) => JSON.parse(JSON.parse(text) as string) as unknown[]);
  return { pieces: pieces!, omittedIds: omittedIds as string[], bookNumbers: bookNumbers! };
}
