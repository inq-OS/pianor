/**
 * Small helpers of the parent's page (ft_Y_17): sums in euros, carrier names, new ids, and the placeholder pictures until the
 * painter's arrive (TODO(painter, R3) in ft_Y_17).
 */
import wanderers from '../../content/world/wanderers.json';
import type { Carrier } from '../core/errands/errands';
import { t, type StringKey } from '../core/text/strings';

/** Euro cents as the page shows them: `0.50`, `12.00` (a comma in Estonian). */
export function euros(cents: number, lang: 'et' | 'en' = document.documentElement.lang === 'en' ? 'en' : 'et'): string {
  const text = (cents / 100).toFixed(2);
  return lang === 'et' ? text.replace('.', ',') : text;
}

export function carrierName(carrier: Carrier): string {
  if (carrier.kind === 'kiur') return t('home.carrier.kiur');
  if (carrier.kind === 'visitor') return t(`home.visitor.${carrier.id}` as StringKey);
  const wanderer = wanderers.wanderers.find((w) => w.id === carrier.id);
  return wanderer ? t(wanderer.name as StringKey) : carrier.id;
}

/** A new list's id: random, lowercase kebab (`l-` and 12 hex digits). */
export function newListId(): string {
  return `l-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** AX-3 provisional: system emoji stand in for the painter's pictures of errands, tokens, carriers and coins. */
const PLACEHOLDERS: Record<string, string> = {
  bed: '🛏️', dishes: '🍽️', teeth: '🪥', 'tidy-room': '🧸', trash: '🗑️', homework: '📚', pet: '🐾', shoes: '👟', laundry: '🧺', clothes: '👕',
  table: '🍴', plants: '🪴', other: '⭐', 'movie-cassette': '📼', 'ice-cream': '🍦', ticket: '🎟️', kiur: '🐦', traveller: '🎒',
  'cinema-operator': '🎞️', 'ice-cream-seller': '🍨', 'pizza-courier': '🛵', pizza: '🍕', snippet: '🎹', 'game-coins': '🪙', 'errand-coins': '💰', none: '🏠',
};

export function placeholderPicture(id: string): string {
  return PLACEHOLDERS[id] ?? '•';
}
