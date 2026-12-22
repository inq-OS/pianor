import type { Criterion } from './criteria.ts';
import type { Issue } from './lint.ts';
import type { TagItem } from './todo.ts';

/**
 * What a work tag waits on (`docs/how-we-work.md`), written so that the pull request that removes the obstacle finds the
 * tag: a criterion (`waits on ft_1_07.AC11`), free once a test names it; the words of another open tag
 * (`waits on ft_1_32 "a song taught in levels"`), free once no tag of that file has them; or a person's part.
 */
export interface Wait {
  /** The sentence from "waits on" to its end. */
  clause: string;
  criteria: string[];
  tags: { id: string; words: string }[];
  /** Features named with neither a criterion nor a tag's words: nothing tells when they are ready. */
  bare: string[];
  /** It names what only a person can give. */
  person: boolean;
}

const ID = String.raw`(?:ft_[\dY]_\d{2}[a-z]?|core_\d{2})`;
const PERSON = /\b(?:maintainer|home trial|playtest|players?|parent|real (?:keyboard|piano|play|scores)|EZ-220|photos?)\b/i;
const OPEN = new Set(['ASAP', 'TODO', 'NEEDS-HUMAN', 'IDEA', 'KERI-TODO']);

/** The text without its link targets. */
const plain = (text: string): string => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

const ownId = (file: string): string | undefined => new RegExp(`/(${ID})-`).exec(file)?.[1];

export function waitsOf(item: TagItem): Wait[] {
  return [...plain(item.text).matchAll(/\b[Ww]aits on ((?:"[^"]*"|\.(?=AC\d)|[^".;:])+)/g)].map((m) => {
    const clause = m[1]!.trim();
    const own = ownId(item.file);
    const criteria = [...clause.matchAll(new RegExp(String.raw`(?:\b(${ID})\.|(?<![\w.]))(AC\d+)\b`, 'g'))].flatMap((c) => (c[1] ?? own ? [`${c[1] ?? own}.${c[2]}`] : []));
    const tags = [...clause.matchAll(new RegExp(String.raw`\b(${ID}) "([^"]+)"`, 'g'))].map((t) => ({ id: t[1]!, words: t[2]! }));
    const bare = [...clause.matchAll(new RegExp(String.raw`\b(${ID})\b(?!\.AC| ")`, 'g'))].map((t) => t[1]!);
    return { clause, criteria, tags, bare, person: PERSON.test(clause) };
  });
}

/** The waits that are over, and those that nothing would ever end. One on a person's part ends by that person's answer. */
export function lintWaits(items: readonly TagItem[], criteria: readonly Criterion[]): Issue[] {
  const byId = new Map(criteria.map((c) => [c.id, c]));
  // what a tag says of its own work: the words it quotes from the tag it waits on keep no one waiting
  const texts = new Map<string, string[]>();
  for (const i of items) {
    const id = ownId(i.file);
    if (id !== undefined && OPEN.has(i.kind)) texts.set(id, [...(texts.get(id) ?? []), waitsOf(i).reduce((text, wait) => text.replace(wait.clause, ''), plain(i.text))]);
  }
  return items.flatMap((item) => {
    const problem = (message: string): Issue => ({ severity: 'error', file: item.file, line: item.line, message: `${message} (docs/how-we-work.md, "Waiting")` });
    return waitsOf(item).flatMap((wait) => [
      ...wait.criteria.flatMap((id) => {
        const c = byId.get(id);
        if (!c) return [problem(`this tag waits on ${id}, which no feature file lists: say what it waits on`)];
        return !c.human && c.coveredBy.some((f) => /\.(?:test|spec)\.ts$/.test(f)) ? [problem(`${id} is built, so this tag is free: do the work, or say what it still waits on`)] : [];
      }),
      ...wait.tags.filter((t) => !(texts.get(t.id) ?? []).some((text) => text.includes(t.words)))
        .map((t) => problem(`no open tag of ${t.id} says "${t.words}" any more, so this tag is free: do the work, or say what it still waits on`)),
      ...(wait.person ? [] : wait.bare).map((id) => problem(`this tag waits on ${id} but not on which part: name its criterion (${id}.AC1) or the words of its open tag (${id} "…")`)),
      ...(wait.criteria.length + wait.tags.length + wait.bare.length === 0 && !wait.person ? [problem(`nothing tells when "waits on ${wait.clause}" is over: name a criterion, the words of an open tag, or whose part it is`)] : []),
    ]);
  });
}

/** Tags that ask for no work: a look again at a choice, which the text already marks `AX-3 provisional:`. */
export function lintIdle(items: readonly TagItem[]): Issue[] {
  return items.filter((i) => i.kind === 'TODO' && /^(?:`?AX-3 provisional|(?:to be )?(?:confirm|review|revisit)(?:ed)?\b(?! agent))/i.test(i.text)).map((i) => ({
    severity: 'error', file: i.file, line: i.line, message: 'a TODO names work to do: keep the choice as "AX-3 provisional:" in the text with no tag, or write the work first (AX-3)',
  }));
}
