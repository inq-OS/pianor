/**
 * The versions of a lesson on the desk (ft_1_43 rule 4): the bar over the lesson picks the master, a version, or a player to
 * see it as; in a version each changed thing wears a ◆, what is left out stands struck through with a way back, and words
 * whose master changed are shown both ways until the teacher keeps one. The rules are in `src/core/studio/variants.ts`.
 */
import { midiToSpelling } from '../core/chart/pitch';
import { LESSON_TITLE_MAX, type Block } from '../core/lessons/source';
import type { StaleText, Variant } from '../core/lessons/variant';
import type { VersionView } from '../core/studio/variants';
import { t, type StringKey } from '../core/text/strings';
import { h, svg, type Child } from './dom';
import { PAPER, PAPER_SCALE, stagedStaff } from './stage';
import { drawStaff } from './staffSvg';
import { blockName, blockSymbol, writtenName } from './tools';

export interface Player { id: string; name: string }

/** What the desk needs of the lesson's versions, and what its presses do. */
export interface VersionDesk {
  readonly all: readonly Variant[];
  readonly players: readonly Player[];
  /** The version edited, and how it stands to the master; null for the master. */
  readonly open: Variant | null;
  /** The version the open one is built on; null when that is the master. */
  readonly base: Variant | null;
  readonly view: VersionView | null;
  /** The player the lesson is looked at as: it is then only looked at. */
  readonly seenAs: string | null;
  readonly readOnly: boolean;
  /** The words of each version whose master changed since. */
  readonly stale: ReadonlyMap<string, readonly StaleText[]>;
  /** The versions the master's edits left with nothing to play or no check. */
  readonly lacking: ReadonlyMap<string, 'played' | 'check'>;
  /** Why the last edit was not made. */
  readonly refused: 'played' | 'check' | null;
  choose(version: string | null): void;
  seeAs(player: string | null): void;
  add(): void;
  remove(): void;
  rename(name: string): void;
  give(player: string, on: boolean): void;
  /** A step (or a block of it) of the master, by its place there, as the master has it. */
  takeMaster(step: number, block: number | null): void;
  keepWords(text: StaleText): void;
}

/** A version's name: the teacher's, else its players', else its number among the lesson's. */
export function versionName(version: Variant, all: readonly Variant[], players: readonly Player[]): string {
  const given = players.filter((p) => version.players?.includes(p.id)).map((p) => p.name);
  return version.title ?? (given.length > 0 ? given.join(', ') : t('studio.version.numbered', { n: all.indexOf(version) + 1 }));
}

/** What the open version is built on, by its name; null for the master. */
const baseName = ({ base, all, players }: VersionDesk) => base && versionName(base, all, players);

/** The versions as the bar shows them: each after the one it is built on. */
function inTree(all: readonly Variant[]): Variant[] {
  const under = (on: string | undefined): Variant[] => all.filter((v) => v.basedOn === on).flatMap((v) => [v, ...under(v.id)]);
  const tree = under(undefined);
  return [...tree, ...all.filter((v) => !tree.includes(v))];
}

export function drawVersionBar(desk: VersionDesk): HTMLElement {
  const { all, players, open, seenAs } = desk;
  // on a version open, the new one is built on it
  const on = open && seenAs === null ? { name: versionName(open, all, players) } : null;
  const add = h('button', { 'data-action': 'add-version', title: on ? t('studio.version.addOn.help', on) : t('studio.version.add.help'), 'aria-label': on ? t('studio.version.addOn', on) : t('studio.version.add'), onclick: () => desk.add() }, '＋ ', all.length === 0 ? t('studio.version.add') : on !== null && '↳');
  // the first version is asked for before the rest shows (rule 1)
  if (all.length === 0) return h('div', { class: 'versionBar', 'data-part': 'versions' }, add);
  const name = (v: Variant) => versionName(v, all, players);
  // seen as a player, the one that player gets is lit
  const lit = (seenAs === null ? open : all.find((v) => v.players?.includes(seenAs) && !desk.lacking.has(v.id)))?.id ?? null;
  const layer = (label: string, id: string | null, on: string | null = null) => h('button', { 'aria-pressed': String(lit === id), 'data-version': id ?? 'master', ...(on ? { title: t('studio.version.on', { name: on }) } : {}), onclick: () => desk.choose(id) },
    label, ((desk.stale.get(id ?? '')?.length ?? 0) > 0 || desk.lacking.has(id ?? '')) && ' ⚠');
  return h('div', { class: 'versionBar', 'data-part': 'versions' },
    h('div', { class: 'choices' }, layer(t('studio.version.master'), null), ...inTree(all).map((v) => {
      const base = all.find((b) => b.id === v.basedOn);
      return layer(base ? `↳ ${name(v)}` : name(v), v.id, base ? name(base) : null);
    }), add,
      h('label', { class: 'seeAs' }, `👁 ${t('studio.version.seeAs')}`, h('select', { 'aria-label': t('studio.version.seeAs'), onchange: (e) => desk.seeAs((e.target as HTMLSelectElement).value || null) },
        h('option', { value: '' }, `✎ ${t('studio.version.editing')}`), ...players.map((p) => h('option', { value: p.id, selected: p.id === seenAs }, p.name)))),
      seenAs !== null && h('button', { 'data-action': 'back-to-editing', onclick: () => desk.seeAs(null) }, `✎ ${t('studio.version.edit')}`)));
}

/** The version's own card, while no block is chosen: its name, who gets it, and its removal. */
export function versionCard(desk: VersionDesk): Child[] {
  const { all, players, open } = desk;
  if (!open || desk.readOnly) return [];
  const lack = desk.lacking.get(open.id), on = baseName(desk);
  return [h('div', { class: 'card tools', 'data-part': 'version' },
    lack !== undefined && h('p', { class: 'trouble', role: 'status' }, `⚠ ${t(`studio.version.lacks.${lack}`)}`),
    on !== null && h('p', { class: 'note', 'data-part': 'built-on' }, `↳ ${t('studio.version.on', { name: on })}`),
    h('label', {}, t('studio.version.name'), h('input', { type: 'text', maxlength: String(LESSON_TITLE_MAX), value: open.title ?? '', placeholder: versionName(open, all, players), 'aria-label': t('studio.version.name'), onchange: (e) => desk.rename((e.target as HTMLInputElement).value) })),
    h('span', {}, t('studio.version.for')),
    h('div', { role: 'group', class: 'choices', 'aria-label': t('studio.version.for') }, ...players.map((p) => {
      const on = open.players?.includes(p.id) ?? false;
      return h('button', { 'aria-pressed': String(on), 'aria-label': p.name, 'data-gives': p.id, onclick: () => desk.give(p.id, !on) }, on ? '✓ ' : '', p.name);
    })),
    h('button', { class: 'danger', title: t('studio.undoBrings'), 'data-action': 'remove-version', onclick: () => desk.remove() }, '🗑 ', t('studio.version.remove')))];
}

/** The ◆ on the picture of block `i` of step `at`, when a version has it other than the master. */
export function changedTag(view: VersionView | null, at: number, i: number, x: number, y: number): SVGElement[] {
  const standing = view?.steps[at]?.blocks[i]?.standing ?? 'master';
  return standing === 'master' ? [] : [svg('text', { x: x - 9, y: y + 10, class: 'changedTag', 'data-standing': standing, 'pointer-events': 'none' }, '◆')];
}

/** For the chosen block of a version: how it stands to the master, and the way back to it. */
export function standingTools(desk: VersionDesk, at: number, i: number): Child[] {
  const step = desk.view?.steps[at], held = step?.blocks[i];
  if (!step || !held || held.standing === 'master') return [];
  if (held.standing === 'own') return [h('p', { class: 'note', 'data-standing-is': 'own' }, `◆ ${t('studio.version.own')}`)];
  const on = baseName(desk);
  return [h('div', { class: 'standing' }, h('p', { class: 'note', 'data-standing-is': held.standing }, `◆ ${t('studio.version.changed')}`),
    // what the press would bring back is shown beside it (d286)
    h('div', { class: 'mastersOwn', 'data-part': 'masters-own' }, h('strong', {}, `${on ?? t('studio.version.master')}: `), held.master && masterPicture(held.master)),
    h('button', { 'data-action': 'take-master', onclick: () => desk.takeMaster(step.origin!, held.at) }, '↶ ', on === null ? t('studio.version.takeMaster') : t('studio.version.takeFrom', { name: on })))];
}

/** A master block in small: its staff drawn, its words, or its notes by name. */
function masterPicture(block: Block): Child {
  if (block.type === 'staff') {
    return svg('svg', { viewBox: `0 0 ${PAPER.w * PAPER_SCALE} ${PAPER.h * PAPER_SCALE}`, role: 'img', class: 'masterStaff', 'aria-label': block.notes.map((midi) => writtenName(midiToSpelling(midi))).join(' ') }, drawStaff(stagedStaff(block, true), block.notes, null));
  }
  if (block.type === 'keys' || block.type === 'sound') return block.notes.map((midi) => writtenName(midiToSpelling(midi))).join(' ');
  return inShort(block);
}

const inShort = (block: Block) => ('text' in block ? block.text : blockName(block.type));

/** What the version leaves out of this step, each with its way back. */
export function hiddenHere(desk: VersionDesk, at: number): Child[] {
  const step = desk.view?.steps[at];
  if (!step || step.hidden.length === 0) return [];
  return [h('div', { class: 'card tools', 'data-part': 'hidden' }, h('h3', {}, t('studio.version.hidden')),
    ...step.hidden.map(({ block, at: origin }) => h('div', { class: 'hiddenRow' }, h('s', {}, `${blockSymbol(block.type)} ${inShort(block)}`),
      h('button', { title: t('studio.version.back'), 'aria-label': `${t('studio.version.back')}: ${inShort(block)}`, onclick: () => desk.takeMaster(step.origin!, origin) }, '↶'))))];
}

/** The version's words whose master changed (core_17 rule 5): both, and a press that keeps one; `show` goes to their step. */
export function staleWords(desk: VersionDesk, show: (step: number) => void): Child[] {
  const texts = (desk.open && desk.stale.get(desk.open.id)) ?? [];
  if (texts.length === 0 || !desk.view) return [];
  const { steps, lesson } = desk.view, on = baseName(desk);
  return [h('div', { class: 'card tools danger', 'data-part': 'stale' }, h('h3', {}, `⚠ ${on === null ? t('studio.version.stale') : t('studio.version.staleOn', { name: on })}`), ...texts.map((text) => {
    const found = lesson.steps.findIndex((s) => s.id === text.step), at = found >= 0 ? found : lesson.steps.findIndex((s) => s.kind === text.step);
    const origin = steps[at]?.origin ?? null;
    return h('div', { class: 'stale' },
      at >= 0 && h('button', { onclick: () => show(at) }, `${at + 1} ${t(`studio.step.${lesson.steps[at]!.kind}` as StringKey)}`),
      h('p', {}, h('strong', {}, `${on ?? t('studio.version.master')}: `), text.master), h('p', {}, h('strong', {}, `${t('studio.version.here')}: `), text.variant),
      h('div', { class: 'choices' }, h('button', { 'data-action': 'keep-mine', onclick: () => desk.keepWords(text) }, t('studio.version.keepMine')),
        origin !== null && h('button', { 'data-action': 'take-master', onclick: () => desk.takeMaster(origin, text.block) }, on === null ? t('studio.version.takeMaster') : t('studio.version.takeFrom', { name: on }))));
  }))];
}
