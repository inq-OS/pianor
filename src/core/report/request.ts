/**
 * The teacher's request to the developer (ft_1_26.AC6, d140): a bug, an improvement or a feature opens GitHub's new-issue page
 * filled in, a contact opens the mail program with the letter written. The game sends nothing: the person reads it there and
 * sends it, so no token lives in the game and nothing leaves the device unseen. Pure.
 */
import { BUG_REPORT_REPOSITORY, whereLines, type BugReportContext } from './bugReportLink';

/** The kinds that become an issue, then the one that becomes a letter. */
export const ISSUE_KINDS = ['bug', 'improvement', 'feature'] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];
export type RequestKind = IssueKind | 'contact';

export const MAX_REQUEST_TITLE = 80;
/** Short enough for the whole link to stay under the browsers' and GitHub's limit when every letter is an encoded one. */
export const MAX_REQUEST_TEXT = 800;

/** What the issue's title begins with, and its label; the issues are English like every issue, only her own words are not. */
const ISSUE: Readonly<Record<IssueKind, { title: string; label: string }>> = {
  bug: { title: 'Bug', label: 'bug' },
  improvement: { title: 'Improvement', label: 'enhancement' },
  feature: { title: 'Feature', label: 'enhancement' },
};

export interface Request {
  readonly title: string;
  readonly text: string;
}

/** GitHub's new-issue page with her words; a bug also says which build, page and browser. */
export function issueRequestUrl(kind: IssueKind, request: Request, where: Omit<BugReportContext, 'screen'>, repository: string = BUG_REPORT_REPOSITORY): string {
  const text = request.text.trim();
  const body = [
    ...(text === '' ? [] : [text, '']),
    ...(kind === 'bug' ? ['## Where (filled in by the game)', '', ...whereLines(where), ''] : []),
    "_Written on the teacher's Requests page (ft_1_26). Check that no child data (names, progress) is in the text before submitting._",
  ].join('\n');
  const params = new URLSearchParams({ title: `${ISSUE[kind].title}: ${request.title.trim()}`, body, labels: ISSUE[kind].label });
  return `https://github.com/${repository}/issues/new?${params.toString()}`;
}

/** The address as it is kept, or null when it is not one mail address: nothing in it may add another field to the letter's link. */
export function mailAddress(typed: string): string | null {
  const address = typed.trim();
  return address.length <= 254 && /^[^\s@,;:?&<>"()]+@[^\s@,;:?&<>"()]+\.[^\s@,;:?&<>"()]+$/.test(address) ? address : null;
}

/** The link that opens the mail program with the letter written to `address`. */
export function letterUrl(address: string, request: Request): string {
  const to = address.split('@').map(encodeURIComponent).join('@');
  return `mailto:${to}?subject=${encodeURIComponent(request.title.trim())}&body=${encodeURIComponent(request.text.trim().replace(/\r?\n/g, '\r\n'))}`;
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
