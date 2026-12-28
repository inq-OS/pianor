/**
 * The developer's mail address as the teacher typed it on this device (ft_1_26.AC6, d140). In a file of its own: the teacher's
 * desk is loaded with the game, and must not bring the issue links into a release build (ft_1_16.AC4). Pure.
 */

/** The address as it is kept, or null when it is not one mail address: nothing in it may add another field to the letter's link. */
export function mailAddress(typed: string): string | null {
  const address = typed.trim();
  return address.length <= 254 && /^[^\s@,;:?&<>"()]+@[^\s@,;:?&<>"()]+\.[^\s@,;:?&<>"()]+$/.test(address) ? address : null;
}

/** The key the contact address is kept under on this device: outside `pianor/`, so no player's export carries it (d140). */
export const CONTACT_KEY = 'pianor-teacher/contact';
export const CONTACT_SCHEMA_VERSION = 1;

export function serializeContact(address: string): string {
  return JSON.stringify({ schemaVersion: CONTACT_SCHEMA_VERSION, address });
}

/** The kept address; a missing, broken or unknown-version record is none. */
export function parseContact(text: string | null): string | null {
  if (text === null) return null;
  try {
    const value = JSON.parse(text) as { schemaVersion?: unknown; address?: unknown } | null;
    return value?.schemaVersion === CONTACT_SCHEMA_VERSION && typeof value.address === 'string' ? mailAddress(value.address) : null;
  } catch {
    return null;
  }
}
