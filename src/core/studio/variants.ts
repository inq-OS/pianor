/**
 * The versions of a teacher's lesson (core_17 rules 1, 3 and 5, ft_1_43 rule 4): the desk edits a version as if it were a
 * lesson of its own (`versionView`), and each edit is written back as the version's operations on the master (`editVersion`):
 * other words replace the master's, a master block changed in any other way is hidden with the version's own copy after it,
 * and what is put in or taken out is added or hidden. An edit of the master (`editMaster`) keeps every version on the blocks
 * it was written for. Each returns a new studio (undo keeps the old one). Pure: no DOM.
 * `AX-3 provisional:` a version is always built on the master; one built on another (`basedOn`) is not made here yet.
 */
import { midiToSpelling, noteName } from '../chart/pitch';
import { LESSON_TITLE_MAX, blockSchema, stepWithWay, type Block, type LessonSource, type LessonStep } from '../lessons/source';
import { checkVariant, namedByKind, overlay, regroupedAs, resolveLesson, textHash, variantSchema, type Variant } from '../lessons/variant';
import { followStaff } from './spotEdit';
import { draftLesson, studioLesson, type Studio } from './studio';

type Op = Variant['ops'][number];

/** A block of a version: its place in the master's step (null: the version's own), and whether the version hides it. */
interface Held { block: Block; origin: number | null; hidden: boolean; /** The hash of the master's words its own replaced. */ was?: string; /** The version's changed copy of the master block it hides right before it. */ instead?: true }
interface HeldStep { step: LessonStep; origin: number | null; hidden: boolean; blocks: Held[] }

/** How an op names step `at` of the master: its id, else its kind (then it is the first of that kind, see `withStepIds`). */
const refOf = (master: LessonSource, at: number): string => master.steps[at]!.id ?? master.steps[at]!.kind;

/** The lesson with an id on every step that is not the first of its kind, so a version can name each. */
export function withStepIds(lesson: LessonSource): LessonSource {
  const taken = new Set(lesson.steps.flatMap((s) => (s.id === undefined ? [] : [s.id])));
  const steps = lesson.steps.map((step, i) => {
    if (step.id !== undefined || lesson.steps.findIndex((s) => s.kind === step.kind) === i) return step;
    const base = step.kind.toLowerCase();
    let n = 2;
    while (taken.has(`${base}-${n}`)) n++;
    taken.add(`${base}-${n}`);
    return { ...step, id: `${base}-${n}` };
  });
  return steps.every((s, i) => s === lesson.steps[i]) ? lesson : { ...lesson, steps };
}

function read(master: LessonSource, version: Variant): HeldStep[] {
  return overlay(master, [version]).map(({ step, hidden, blocks }) => {
    const at = master.steps.indexOf(step), origin = at < 0 ? null : at;
    const replaced = version.ops.filter((op) => op.op === 'replace' && origin !== null && op.step === refOf(master, origin));
    return {
      step, origin, hidden,
      blocks: blocks.map((b) => {
        const op = b.origin === null ? undefined : replaced.filter((r) => r.block === b.origin).at(-1);
        const instead = b.origin === null && version.ops.some((o) => o.op === 'add' && o.instead && o.add === b.block);
        return { ...b, ...(op?.op === 'replace' ? { was: op.was } : {}), ...(instead ? { instead: true as const } : {}) };
      }),
    };
  });
}

/** A block as it reads: its fields in one order, and no names where they only say what the notes are called anyway. */
function written(block: Block | undefined): string {
  if (!block) return '';
  const read = blockSchema.parse(block);
  if (read.type === 'staff' && read.names === read.notes.map((midi) => noteName(midiToSpelling(midi))).join(' ')) delete read.names;
  return JSON.stringify(read);
}
const same = (a: Block | undefined, b: Block | undefined) => a === b || written(a) === written(b);

/** The version's operations that make `steps` of the master; one after the same anchor is added before the one it follows. */
function write(master: LessonSource, steps: readonly HeldStep[]): Op[] {
  const ops: Op[] = [];
  let anchor = refOf(master, 0), own: Op[] = [];
  for (const held of steps) {
    if (held.origin === null) {
      own.unshift({ op: 'add', step: anchor, add: { ...held.step, id: held.step.id!, blocks: held.blocks.map((b) => b.block) } });
      continue;
    }
    ops.push(...own);
    own = [];
    anchor = refOf(master, held.origin);
    if (held.hidden) ops.push({ op: 'hide', step: anchor });
    ops.push(...blockOps(anchor, held.blocks));
  }
  return [...ops, ...own];
}

function blockOps(step: string, blocks: readonly Held[]): Op[] {
  const ops: Op[] = [];
  let after: number | null = null, own: Op[] = [];
  for (const { block, origin, hidden, was, instead } of blocks) {
    if (origin === null) {
      own.unshift({ op: 'add', step, ...(after === null ? {} : { block: after }), ...(instead ? { instead } : {}), add: block });
      continue;
    }
    ops.push(...own);
    own = [];
    after = origin;
    if (hidden) ops.push({ op: 'hide', step, block: origin });
    if (was !== undefined && 'text' in block) ops.push({ op: 'replace', step, block: origin, text: block.text, was });
  }
  return [...ops, ...own];
}

/** For each of `after`, its place in `before`, or null for a new one: the same object, else a changed one, in order, `alike` it. */
function matched<T>(before: readonly T[], after: readonly T[], alike: (a: T, b: T) => boolean): (number | null)[] {
  const kept = after.map((x) => before.indexOf(x));
  const loose = before.flatMap((_, i) => (kept.includes(i) ? [] : [i]));
  return kept.map((at, i) => {
    if (at >= 0) return at;
    const found = loose.findIndex((b) => alike(before[b]!, after[i]!));
    return found < 0 ? null : loose.splice(found, 1)[0]!;
  });
}
const sameType = (a: Block, b: Block) => a.type === b.type;
const sameKind = (a: LessonStep, b: LessonStep) => a.kind === b.kind;

/** A step's blocks after an edit on the shown ones (`shown`, places in `blocks`): `after` is what the step then shows. */
function editBlocks(master: LessonStep | null, blocks: readonly Held[], after: readonly Block[]): Held[] {
  const shown = blocks.filter((b) => !b.hidden);
  const from = matched(shown.map((b) => b.block), after, sameType);
  const next: Held[] = [];
  // what each shown block becomes, and what is new after it
  const becomes = new Map<Held, Held[]>();
  let last: Held | null = null;
  const atStart: Held[] = [];
  after.forEach((block, i) => {
    const at = from[i];
    if (at === null || at === undefined) {
      (last ? becomes.get(last)! : atStart).push({ block, origin: null, hidden: false });
      return;
    }
    last = shown[at]!;
    becomes.set(last, changed(master, last, block));
  });
  next.push(...atStart);
  for (const held of blocks) {
    if (held.hidden) next.push(held);
    else if (becomes.has(held)) next.push(...becomes.get(held)!);
    else if (held.origin !== null) next.push({ ...held, hidden: true });
  }
  return next;
}

/** `held` with `block` in its place: its own changes, a master's words are replaced, any other master block is hidden and its copy follows. */
function changed(master: LessonStep | null, held: Held, block: Block): Held[] {
  if (held.block === block) return [held];
  if (held.origin === null) return [{ ...held, block }];
  const of = master!.blocks[held.origin]!;
  if (same(of, block)) return [{ block: of, origin: held.origin, hidden: false }];
  if ('text' in of && 'text' in block && same({ ...of, text: block.text }, block)) return [{ ...held, block, was: held.was ?? textHash(of.text) }];
  return [{ block: of, origin: held.origin, hidden: true }, { block, origin: null, hidden: false, instead: true }];
}

function shownLesson(master: LessonSource, steps: readonly HeldStep[]): LessonSource {
  const shown = steps.filter((s) => !s.hidden);
  return { ...master, steps: regroupedAs(master, shown.map((s) => ({ ...namedByKind(master, s.step), blocks: s.blocks.filter((b) => !b.hidden).map((b) => b.block) })), shown.map((s) => s.step)) };
}

/** How a block of a version stands to the master: as the master has it, with other words, a changed copy, or the version's own. */
export type Standing = 'master' | 'words' | 'copy' | 'own';

export interface VersionStep {
  /** For each block shown, how it stands, and the place in the master's step of the one it is or stands for, with that one as the master has it. */
  readonly blocks: readonly { readonly standing: Standing; readonly at: number | null; readonly master: Block | null }[];
  /** Whether the whole step is the version's own. */
  readonly own: boolean;
  /** The master's blocks the version hides here, with no copy of its own in their place: their places in the master's step. */
  readonly hidden: readonly { readonly block: Block; readonly at: number }[];
  /** The step's place in the master; null for the version's own. */
  readonly origin: number | null;
}

/** What the desk shows of a version: the lesson as it makes it (with the teacher's own notes), and how each part stands to the master. */
export interface VersionView {
  readonly lesson: LessonSource;
  readonly steps: readonly VersionStep[];
  /** The master's steps the version hides, by their place there. */
  readonly hiddenSteps: readonly { readonly step: LessonStep; readonly at: number }[];
}

const isCopied = (blocks: readonly Held[], i: number) => blocks[i]!.hidden && blocks[i + 1]?.instead === true;

/** Whether a hidden block's copy after it was changed back to what the master has: then the master's own stands again. */
const isUnchangedCopy = (blocks: readonly Held[], i: number) => isCopied(blocks, i) && same(blocks[i]!.block, blocks[i + 1]!.block);
const settled = (blocks: readonly Held[]): Held[] => blocks.flatMap((b, i) => (isUnchangedCopy(blocks, i) ? [{ ...b, hidden: false }] : i > 0 && isUnchangedCopy(blocks, i - 1) ? [] : [b]));

export function versionView(master: LessonSource, version: Variant): VersionView {
  const steps = read(master, version);
  const standing = ({ origin: step, blocks }: HeldStep, i: number): VersionStep['blocks'][number] => {
    const { origin, was } = blocks[i]!;
    const as = (how: Standing, at: number | null) => ({ standing: how, at, master: step === null || at === null ? null : master.steps[step]!.blocks[at]! });
    if (origin !== null) return as(was === undefined ? 'master' : 'words', origin);
    return i > 0 && isCopied(blocks, i - 1) ? as('copy', blocks[i - 1]!.origin) : as('own', null);
  };
  return {
    lesson: shownLesson(master, steps),
    steps: steps.filter((s) => !s.hidden).map((s) => ({
      own: s.origin === null, origin: s.origin,
      blocks: s.blocks.flatMap((b, i) => (b.hidden ? [] : [standing(s, i)])),
      hidden: s.blocks.flatMap((b, i) => (b.hidden && !isCopied(s.blocks, i) ? [{ block: b.block, at: b.origin! }] : [])),
    })),
    hiddenSteps: steps.flatMap((s) => (s.hidden && s.origin !== null ? [{ step: s.step, at: s.origin }] : [])),
  };
}

/** The versions of a lesson, in the order made. */
export const versionsOf = (studio: Studio, lesson: string): Variant[] => studio.variants.filter((v) => v.lesson === lesson);

const withVersion = (studio: Studio, version: Variant): Studio => ({ ...studio, variants: studio.variants.map((v) => (v.id === version.id ? variantSchema.parse(version) : v)) });

/** A new version of the lesson, last in the list, the same as the master until it is changed. */
export function newVersion(studio: Studio, lesson: string): Studio {
  const held = studioLesson(studio, lesson);
  if (!held) return studio;
  const source = withStepIds(held.source);
  let n = 1;
  while (studio.variants.some((v) => v.id === `${lesson}-v${n}`)) n++;
  return {
    ...studio,
    lessons: source === held.source ? studio.lessons : studio.lessons.map((l) => (l === held ? { ...l, source } : l)),
    variants: [...studio.variants, { id: `${lesson}-v${n}`, lesson, version: source.version, ops: [] }],
  };
}

export const removeVersion = (studio: Studio, id: string): Studio => ({ ...studio, variants: studio.variants.filter((v) => v.id !== id) });

/** The version under a name of the teacher's; an empty name calls it by its players again. */
export function nameVersion(studio: Studio, id: string, name: string): Studio {
  const title = name.trim().slice(0, LESSON_TITLE_MAX).trim();
  return { ...studio, variants: studio.variants.map((v) => {
    if (v.id !== id) return v;
    const bare = { ...v };
    delete bare.title;
    return title === '' ? bare : { ...bare, title };
  }) };
}

/** Whether `player` gets the version: a player given one version leaves the lesson's others. */
export function giveVersion(studio: Studio, id: string, player: string, on: boolean): Studio {
  const version = studio.variants.find((v) => v.id === id);
  if (!version) return studio;
  return { ...studio, variants: studio.variants.map((v) => {
    if (v.lesson !== version.lesson) return v;
    const others = (v.players ?? []).filter((p) => p !== player);
    return v.id === id && on ? { ...v, players: [...others, player] } : v.players?.includes(player) ? { ...v, players: others } : v;
  }) };
}

/** What an edit of a version came to: the studio as it then is, or as it was with the reason it cannot be so. */
export interface VersionEdit { readonly studio: Studio; readonly refused: 'played' | 'check' | null }

/**
 * What a version leaves out that every lesson keeps (core_17.AC3): a step to play, or the check; null when it has both. A
 * master still being written may lack them itself: then its versions need none.
 */
export function lacks(master: LessonSource, version: Variant): 'played' | 'check' | null {
  if (checkVariant(master, []) !== null) return null;
  const why = checkVariant(master, [version]);
  return why === null ? null : why.includes('check') ? 'check' : 'played';
}

/** Keeps `steps` as the version, unless the version would then leave the student nothing to play or no check (core_17.AC3). */
function keepSteps(studio: Studio, master: LessonSource, version: Variant, steps: readonly HeldStep[]): VersionEdit {
  const next: Variant = { ...version, version: master.version, ops: write(master, steps.map((s) => ({ ...s, blocks: settled(s.blocks) }))) };
  const refused = lacks(master, next);
  return refused !== null && lacks(master, version) === null ? { studio, refused } : { studio: withVersion(studio, next), refused: null };
}

function held(studio: Studio, id: string): { master: LessonSource; version: Variant } | null {
  const version = studio.variants.find((v) => v.id === id), master = version && studioLesson(studio, version.lesson)?.source;
  return version && master ? { master, version } : null;
}

/** The step leading where `way` says, the steps in it by the names they go by now; one gone (null) is led to no more. */
function withWay(step: LessonStep, way: LessonStep['way'], renamed: ReadonlyMap<string, string | null>): LessonStep {
  const now = (ref: string | undefined) => { const to = ref === undefined ? undefined : renamed.get(ref); return to === undefined ? ref : to ?? undefined; };
  return stepWithWay(step, { right: now(way?.right), wrong: now(way?.wrong) });
}

/** The version `id` as `change` makes the lesson it shows (`versionView`); its steps keep the master's order. */
export function editVersion(studio: Studio, id: string, change: (lesson: LessonSource) => LessonSource): VersionEdit {
  const kept = held(studio, id);
  if (!kept) return { studio, refused: null };
  const { master, version } = kept, steps = read(master, version);
  const shown = steps.filter((s) => !s.hidden), before = shownLesson(master, steps), after = change(before);
  if (after === before) return { studio, refused: null };
  const from = matched(before.steps, after.steps, sameKind);
  const order = from.filter((at) => at !== null);
  if (order.some((at, i) => i > 0 && at < order[i - 1]!)) return { studio, refused: null };
  const taken = new Set(steps.map((s) => s.step.id));
  // the version names what it adds itself: the ways to a step added now follow its new name
  const renamed = new Map<string, string>();
  const named = after.steps.map((step, at) => {
    if (from[at] !== null) return step;
    let n = 1;
    while (taken.has(`own-${n}`)) n++;
    const id = `own-${n}`;
    taken.add(id);
    if (step.id !== undefined) renamed.set(step.id, id);
    return { ...step, id };
  });
  const next: HeldStep[] = [];
  let i = 0;
  const news = () => {
    for (; i < after.steps.length && from[i] === null; i++) {
      const step = named[i]!;
      next.push({ step: withWay(step, step.way, renamed), origin: null, hidden: false, blocks: step.blocks.map((block) => ({ block, origin: null, hidden: false })) });
    }
  };
  for (const step of steps) {
    const at = shown.indexOf(step);
    if (at < 0) { next.push(step); continue; }
    if (from[i] === at) {
      next.push({ ...step, step: step.origin === null ? withWay({ ...after.steps[i]!, id: step.step.id! }, after.steps[i]!.way, renamed) : step.step, blocks: editBlocks(step.origin === null ? null : master.steps[step.origin]!, step.blocks, after.steps[i]!.blocks) });
      i++;
      news();
    } else if (step.origin !== null) next.push({ ...step, hidden: true });
  }
  return keepSteps(studio, master, version, next);
}

/** A master step the version hides, or a master block it hides, changed or gave other words, as the master has it again. */
export function takeMaster(studio: Studio, id: string, step: number, block: number | null): Studio {
  const kept = held(studio, id);
  if (!kept) return studio;
  const { master, version } = kept;
  const steps = read(master, version).map((s): HeldStep => {
    if (s.origin !== step) return s;
    if (block === null) return { ...s, hidden: false };
    const at = s.blocks.findIndex((b) => b.origin === block);
    const copied = isCopied(s.blocks, at);
    return { ...s, blocks: s.blocks.flatMap((b, i) => (i === at ? [{ block: master.steps[step]!.blocks[block]!, origin: block, hidden: false }] : copied && i === at + 1 ? [] : [b])) };
  });
  return keepSteps(studio, master, version, steps).studio;
}

/** The version's words kept though the master's changed (core_17 rule 5): they are now written against those. */
export function keepWords(studio: Studio, id: string, step: string, block: number): Studio {
  const kept = held(studio, id);
  if (!kept) return studio;
  const of = (kept.master.steps.find((s) => s.id === step) ?? kept.master.steps.find((s) => s.kind === step))?.blocks[block];
  if (!of || !('text' in of)) return studio;
  return withVersion(studio, { ...kept.version, ops: kept.version.ops.map((op) => (op.op === 'replace' && op.step === step && op.block === block ? { ...op, was: textHash(of.text) } : op)) });
}

/**
 * The master `id` as `change` makes it, kept as a draft (`draftLesson`), with every version of it still on the blocks it was
 * written for; what a version changed in a block or a step no longer there goes with it, what it added stays in its place.
 * A version may then lack what a lesson keeps (`lacks`): the desk says so, and its players get the master until it is mended.
 */
export function editMaster(studio: Studio, id: string, change: (lesson: LessonSource) => LessonSource): Studio {
  const before = studioLesson(studio, id)?.source;
  if (!before) return studio;
  const versions = versionsOf(studio, id), after = change(before);
  if (versions.length === 0) return draftLesson(studio, after);
  const source = withStepIds(after);
  const from = matched(before.steps, after.steps, sameKind);
  const blocksFrom = after.steps.map((s, i) => (from[i] == null ? [] : matched(before.steps[from[i]]!.blocks, s.blocks, sameType)));
  const renamed = new Map(before.steps.map((_, was) => { const now = from.indexOf(was); return [refOf(before, was), now < 0 ? null : refOf(source, now)] as const; }));
  const moved = versions.map((version): Variant => {
    const steps = follow(read(before, version), from, (i, was) => {
      const step = source.steps[i]!;
      const blocks = follow<Held>(was ? stillCopies(was.blocks, blocksFrom[i]!) : [], was ? blocksFrom[i]! : step.blocks.map(() => null), (b, held) => {
        const block = step.blocks[b]!;
        return held?.was !== undefined && 'text' in held.block && 'text' in block
          ? { block: { ...block, text: held.block.text }, origin: b, hidden: held.hidden, was: held.was }
          : { block, origin: b, hidden: held?.hidden ?? false };
      });
      return { step, origin: i, hidden: was?.hidden ?? false, blocks: was ? withStaff(before.steps[from[i]!]!, step, blocksFrom[i]!, blocks) : blocks };
    }).map((held) => (held.origin === null && held.step.way ? { ...held, step: withWay(held.step, held.step.way, renamed) } : held));
    // the last step it showed may be gone from the master: then it shows the master's again
    return { ...version, ops: write(source, steps.every((s) => s.hidden) ? steps.map((s) => ({ ...s, hidden: false })) : steps) };
  });
  return moved.reduce(withVersion, draftLesson(studio, source));
}

/**
 * A version's lights and drawings (`blocks`) after the master's step `was` became `now`: its own follow the master's staff, and
 * where the version has a staff of its own the master's stay on the notes of that one, as the version's copies.
 */
function withStaff(was: LessonStep, now: LessonStep, blocksFrom: readonly (number | null)[], blocks: readonly Held[]): Held[] {
  const at = was.blocks.findIndex((b) => b.type === 'staff'), before = was.blocks[at];
  const after = now.blocks[blocksFrom.indexOf(at)];
  if (before?.type !== 'staff' || after === before) return [...blocks];
  const own = blocks.some((b) => b.origin === null && b.block.type === 'staff');
  return blocks.flatMap((held): Held[] => {
    if (held.origin === null) {
      const block = own ? held.block : followStaff(held.block, before, after?.type === 'staff' ? after : null);
      return block ? [{ ...held, block }] : [];
    }
    const old = was.blocks[blocksFrom[held.origin] ?? -1];
    if (!own || held.hidden || !old || (old.type !== 'spotlight' && old.type !== 'drawing') || same(old, held.block)) return [held];
    return [{ ...held, hidden: true }, { block: old, origin: null, hidden: false, instead: true }];
  });
}

/** `blocks` where a copy whose master block is gone (`from`: the places kept) is one of the version's own. */
const stillCopies = (blocks: readonly Held[], from: readonly (number | null)[]): Held[] => blocks.map((b, i) => {
  if (!b.instead || from.includes(blocks[i - 1]?.origin ?? null)) return b;
  return { block: b.block, origin: null, hidden: false };
});

/** The things of a version after the master's changed: `from` gives each master thing its old place, `make` its new form; a version's own follow the one they stood after. */
function follow<T extends { origin: number | null }>(held: readonly T[], from: readonly (number | null)[], make: (at: number, was: T | null) => T): T[] {
  const start: T[] = [], after = new Map<number, T[]>();
  let anchor = start;
  for (const one of held) {
    if (one.origin === null) anchor.push(one);
    // the own things of one taken out go on standing after the one before it
    else if (from.includes(one.origin)) after.set(one.origin, (anchor = []));
  }
  return [...start, ...from.flatMap((was, i) => [make(i, was === null ? null : held.find((one) => one.origin === was) ?? null), ...(was === null ? [] : after.get(was) ?? [])])];
}

/** The lesson as `player` gets it (core_17 rule 4): their version when it has what a lesson keeps, else the master, with nothing in it that is the teacher's alone. */
export function lessonFor(studio: Studio, id: string, player: string): LessonSource | null {
  const master = studioLesson(studio, id)?.source;
  if (!master) return null;
  const version = versionsOf(studio, id).find((v) => v.players?.includes(player) && lacks(master, v) === null);
  return resolveLesson(master, version ? [version] : [], { role: 'student', player });
}
