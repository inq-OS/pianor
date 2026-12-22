/**
 * The work tags of the docs as a list (d116, `docs/how-we-work.md`): read, counted, compared with an older commit, and
 * checked for a wait that may be over. The docs stay the only place a tag lives; this is a view of them.
 */
export interface TagItem {
  file: string;
  line: number;
  kind: 'ASAP' | 'TODO' | 'NEEDS-HUMAN' | 'IDEA' | 'KERI-TODO';
  /** `painter` or empty. */
  who: string;
  /** `R1` to `R5`, `Later`, or empty where the tag names none. */
  release: string;
  text: string;
}

/** A tag with its colon: what follows is the work. One with no colon is a mention of a tag kept elsewhere. */
const TAG = /(?<![\w-])(ASAP|TODO|IDEA|NEEDS-HUMAN|KERI-TODO)(?:\(([^)]*)\))?:\s/g;
const FEATURE = /\b(?:ft_[\dY]_\d{2}[a-z]?|core_\d{2})\b/g;
const WAIT = /\b(?:waits?|waiting|once|until|needs?|after|blocked|when)\b/i;

/** The tags of one Markdown file. */
export function itemsIn(file: string, markdown: string): TagItem[] {
  let fenced = false;
  return markdown.split('\n').flatMap((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return [];
    // code spans are blanked at the same length, so an example is no tag and the places still fit the line
    const tags = [...line.replace(/`[^`]*`/g, (s) => ' '.repeat(s.length)).matchAll(TAG)];
    return tags.map((m, n) => {
      const text = line.slice(m.index + m[0].length, tags[n + 1]?.index ?? line.length);
      const parts = (m[2] ?? '').split(',').map((s) => s.trim());
      return {
        file,
        line: i + 1,
        kind: m[1] as TagItem['kind'],
        who: parts.includes('painter') ? 'painter' : '',
        release: parts.find((s) => s !== 'painter') ?? '',
        text: (line.trimStart().startsWith('|') ? text.split(' |')[0]! : text).trim(),
      };
    });
  });
}

/**
 * The lines that seem to hold a tag the list cannot read: one with a release or a painter but no colon, or one written
 * whole inside a code span. A tag that only points at the file that holds it (`TODO(R3) in ft_1_30`) is none.
 */
export function oddTags(file: string, markdown: string): string[] {
  let fenced = false;
  return markdown.split('\n').flatMap((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return [];
    const plain = line.replace(/`[^`]*`/g, '');
    const noColon = /\b(?:ASAP|TODO|IDEA)\([^)]*\)(?!:|`?\s+(?:in|of|below|above|tags?)\b)/.test(plain);
    const inCode = [...line.matchAll(/`([^`]*)`/g)].some((m) => /^(?:ASAP|TODO|IDEA)\((?:painter|R[1-5]|Later)[^)<]*\):?$/.test(m[1]!) && /^\s*:?\s*\S/.test(line.slice(m.index + m[0].length)) && !/^\s*(?:in|of|below|above|tags?)\b/.test(line.slice(m.index + m[0].length)));
    return noColon || inCode ? [`${file}:${i + 1}`] : [];
  });
}

/** The tag as it is written. */
export const label = (i: TagItem): string => {
  const inside = [i.who, i.release].filter(Boolean).join(', ');
  return inside ? `${i.kind}(${inside})` : i.kind;
};

/** How many of each tag, the most first. */
export function tally(items: readonly TagItem[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const i of items) counts.set(label(i), (counts.get(label(i)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** The other features a tag names in a sentence that speaks of waiting. */
export function waitsOn(item: TagItem): string[] {
  if (!WAIT.test(item.text)) return [];
  return [...new Set(item.text.match(FEATURE) ?? [])].filter((id) => !item.file.includes(`/${id}-`));
}

/** What came and what went from one state to another, by the words of the tag: a tag moved or given another release is neither. */
export function netChange(before: readonly TagItem[], after: readonly TagItem[]): { added: TagItem[]; gone: TagItem[] } {
  const words = (items: readonly TagItem[]) => new Set(items.map((i) => i.text));
  const [old, now] = [words(before), words(after)];
  return { added: after.filter((i) => !old.has(i.text)), gone: before.filter((i) => !now.has(i.text)) };
}

/** Comments in the code that point at a feature whose file holds no `TODO` or `IDEA` any more. */
export function deadPointers(sources: ReadonlyMap<string, string>, items: readonly TagItem[]): { file: string; line: number; id: string }[] {
  const held = new Set(items.filter((i) => i.kind === 'TODO' || i.kind === 'IDEA').map((i) => /\/(ft_[\dY]_\d{2}[a-z]?|core_\d{2})-/.exec(i.file)?.[1]));
  return [...sources].flatMap(([file, text]) =>
    text.split('\n').flatMap((line, n) =>
      [...line.matchAll(/\b(?:TODO|IDEA)(?:\([^)]*\))?`? in (ft_[\dY]_\d{2}[a-z]?|core_\d{2})\b/g)].filter((m) => !held.has(m[1])).map((m) => ({ file, line: n + 1, id: m[1]! })),
    ),
  );
}
