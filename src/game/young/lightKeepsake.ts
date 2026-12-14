import { LIGHT_KEEPSAKE } from '../../core/young/lightWait';
import type { GameContext } from '../context';

/** The keepsake for the young player's light gone off (ft_1_61 rule 6): a little lamp into the backpack, once. */
export async function giveLightKeepsake(context: Pick<GameContext, 'profiles'>): Promise<void> {
  const { profiles } = context;
  const player = profiles.profile.id;
  const world = await profiles.worldOf(player);
  if (world === null || world.items.includes(LIGHT_KEEPSAKE)) return;
  await profiles.saveWorld(player, { ...world, items: [...world.items, LIGHT_KEEPSAKE] });
}
