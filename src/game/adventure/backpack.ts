import { bandInventory } from '../../core/item/item';
import { TOOL_LEVELS, TOOLS, toolStep } from '../../core/story';
import type { Skill } from '../../core/progression/skillLevels';
import { t, type StringKey } from '../../core/text/strings';
import type { WorldState } from '../../core/island/worldState';
import type { ToolbarItem } from '../ui/pixel/PixelScene';
import { bagPicture, bundlePicture } from '../ui/pixel/prizeArt';
import { toolPicture, type PicturedTool } from '../ui/pixel/toolPictures';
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
    const picture = bagPicture(item.picture, count ?? 1) ?? bundlePicture();
    const by = earnedBy.get(item.id);
    const tooltip = rung ? t('item.rung', { name, at: rung.at, of: rung.of }) : by !== undefined ? t('item.earnedBy', { name, by }) : name;
    return { label: name, icon: picture, fineIcon: true, tooltip, onClick: () => undefined };
  });
}

/** The tools that do something in the game so far, in the order they lie in the backpack, each with its name. */
const CARRIED: Readonly<Record<PicturedTool, StringKey>> = { lamp: 'story.tool.lamp', mallet: 'story.tool.mallet', shell: 'story.tool.shell' };

/** The adventure's tools as they lie in the backpack, grown as far as the skills have come (ft_1_84 rule 11). Pressing one does nothing: a puzzle takes out the one it needs. */
export function toolsCarried(skills: Readonly<Record<Skill, { readonly level: number }>>): ToolbarItem[] {
  return (Object.keys(CARRIED) as PicturedTool[]).map((id) => {
    const name = t(CARRIED[id]), at = toolStep(skills[TOOLS[id]].level), of = TOOL_LEVELS.length;
    return { label: name, icon: toolPicture(id, at, of), fineIcon: true, tooltip: t('item.rung', { name, at, of }), onClick: () => undefined };
  });
}
