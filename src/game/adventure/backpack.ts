import { heldHalf, OTHER_HALF, wholeTunes } from '../../core/halves';
import { bandInventory } from '../../core/item/item';
import type { ProfileData } from '../../core/progression/profile';
import { TOOL_LEVELS, TOOLS, toolStep, type ToolId } from '../../core/story';
import type { Skill } from '../../core/progression/skillLevels';
import { t, type StringKey } from '../../core/text/strings';
import type { WorldState } from '../../core/island/worldState';
import type { ToolbarItem } from '../ui/pixel/PixelScene';
import { bagPicture, bundlePicture, glowing, prizePicture } from '../ui/pixel/prizeArt';
import { toolPicture } from '../ui/pixel/toolPictures';
import { tunePagePicture } from '../ui/pixel/tunePageArt';
import { CHARACTERS, ITEMS } from './scenesData';

/** The world's items as the backpack shows them: each character's prize ladder as its best rung (ft_1_21.AC18). */
export function keptEntries(world: WorldState | null): ReturnType<typeof bandInventory> {
  return bandInventory(world?.items ?? [], ITEMS, [...CHARACTERS.values()].flatMap((c) => (c.prizes ? [c.prizes] : [])));
}

/**
 * The student's items in the backpack (ft_1_21.AC15, ft_1_20, d282): what was won, each with its painted picture and named
 * in its tooltip (a ladder's prize says which rung it is, AC18); coins pile up by their count, and one with no picture yet
 * lies there as a tied bundle. Pressing one does nothing yet.
 */
/** `earnedBy`: for a plan's prize, what was played to earn it, named in its tooltip (core_16.AC8, AX-2.2). */
export function backpackOf(world: WorldState | null, earnedBy: ReadonlyMap<string, string> = new Map()): ToolbarItem[] {
  return keptEntries(world).map(({ item, rung, count }) => {
    // several of one kind (keepsakes, ft_1_37.AC9) say how many
    const own = t(item.name as StringKey), name = count !== undefined && count > 1 ? t('item.count', { name: own, n: count }) : own;
    // coins pile up with how many there are; a thing whose colours sink into the lining lies on its backing; one with no picture yet lies there as a tied bundle, named in its tooltip
    // one won with no token lost lies there bare: its own light sets it off
    const glows = world?.glowing?.includes(item.id) === true;
    const picture = glows ? glowing(prizePicture(item.picture, count ?? 1) ?? bundlePicture()) : (bagPicture(item.picture, count ?? 1) ?? bundlePicture());
    const by = earnedBy.get(item.id);
    const named = rung ? t('item.rung', { name, at: rung.at, of: rung.of }) : by !== undefined ? t('item.earnedBy', { name, by }) : name;
    // the glow says how it was won (ft_1_52 rule 5)
    const tooltip = glows ? t('item.glows', { name: named }) : named;
    return { label: name, icon: picture, fineIcon: true, tooltip, onClick: () => undefined };
  });
}

/** Half a tune on its way to who remembers the rest, and the tunes made whole, how many of them (ft_1_88 rule 8). Pressing one does nothing: they are played with the characters. */
export function tunePages(rounds: ProfileData['rounds'] = []): ToolbarItem[] {
  const held = heldHalf(rounds), n = wholeTunes(rounds), other = held ? CHARACTERS.get(OTHER_HALF[held.by] ?? '')?.name : undefined;
  const page = (whole: boolean, label: string, tooltip = label): ToolbarItem => ({ label, icon: tunePagePicture(whole), fineIcon: true, tooltip, onClick: () => undefined });
  return [
    ...(held ? [page(false, t('item.halfTune'), other?.kind === 'generic' ? t('item.halfTune.other', { name: t(other.name as StringKey) }) : undefined)] : []),
    ...(n > 0 ? [page(true, n > 1 ? t('item.count', { name: t('item.wholeTune'), n }) : t('item.wholeTune'))] : []),
  ];
}

/** The tools in the order they lie in the backpack, each with its name. */
const CARRIED: Readonly<Record<ToolId, StringKey>> = { lamp: 'story.tool.lamp', mallet: 'story.tool.mallet', shell: 'story.tool.shell', rope: 'story.tool.rope', flags: 'story.tool.flags', 'tune-book': 'story.tool.tuneBook' };

/** The adventure's tools as they lie in the backpack, grown as far as the skills have come (ft_1_84 rule 11). Pressing one does nothing: a puzzle takes out the one it needs. */
export function toolsCarried(skills: Readonly<Record<Skill, { readonly level: number }>>): ToolbarItem[] {
  return (Object.keys(CARRIED) as ToolId[]).map((id) => {
    const name = t(CARRIED[id]), at = toolStep(skills[TOOLS[id]].level), of = TOOL_LEVELS.length;
    return { label: name, icon: toolPicture(id, at, of), fineIcon: true, tooltip: t('item.rung', { name, at, of }), onClick: () => undefined };
  });
}
