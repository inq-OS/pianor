import { isStringKey, t } from './strings';

/**
 * The name of somebody of the island by its id, a wanderer or a character: a wanderer may become a character (ft_1_83), and a list
 * saved before still names it. An id nobody has is shown as it is.
 */
export function personName(id: string): string {
  const key = [`wanderer.${id}.name`, `character.${id}.name`].find(isStringKey);
  return key === undefined ? id : t(key);
}
