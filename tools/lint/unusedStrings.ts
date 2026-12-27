/**
 * The string keys nothing asks for. A key is asked for when its full name stands somewhere in the code or the content, or
 * when a template (`home.helper.state.${state}`) or a sum (`'mode.' + id`) builds names that start as it does. This errs
 * toward "used": a key behind a built name is never reported, one that is reported is dead.
 */
export function unusedStrings(keys: readonly string[], sources: readonly string[]): string[] {
  const words = new Set<string>();
  const starts = new Set<string>();
  for (const source of sources) {
    for (const word of source.match(/\w[\w.-]*\w/g) ?? []) words.add(word);
    for (const match of source.matchAll(/`(\w[\w-]*\.[\w.-]*)\$\{/g)) starts.add(match[1] ?? '');
    for (const match of source.matchAll(/'(\w[\w-]*\.[\w.-]*)'\s*\+/g)) starts.add(match[1] ?? '');
  }
  const built = [...starts];
  return keys.filter((key) => !words.has(key) && !built.some((start) => key.startsWith(start)));
}
