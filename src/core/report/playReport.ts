/**
 * A bug report kept on this computer (ft_1_16): what the screen was, what the person marked and wrote. The game's own server
 * writes it to `logs/reports/<id>/`; nothing is sent anywhere until a person opens it as an issue and submits that. Pure.
 */
import { z } from 'zod';
import { fixedTextKey } from '../text/strings';
import { bugReportUrl, whereLines, type BugReportContext } from './bugReportLink';

export const REPORT_SCHEMA_VERSION = 1;
/** The longest text of a report: a link to a filled-in issue holds it whole. */
export const MAX_REPORT_TEXT = 800;

/** What is wrong, at one press: the notes (written, asked or judged), the sound, how it looks, or that nothing goes on. */
export const REPORT_KINDS = ['notes', 'sound', 'look', 'stuck'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** A box on the picture, each number a share (0 to 1) of its width or height. */
const boxSchema = z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() });
export type ReportBox = z.infer<typeof boxSchema>;

const thingSchema = z.object({ name: z.string(), box: boxSchema });
/** A button of the screen, by the key of its text (`thingName`), and where it was. */
export type ReportThing = z.infer<typeof thingSchema>;

export const reportSchema = z.object({
  schemaVersion: z.literal(REPORT_SCHEMA_VERSION),
  /** The name of its folder. */
  id: z.string().regex(/^[\w-]+$/),
  /** When it was made, on this computer's clock (ISO). */
  at: z.string(),
  screen: z.string(),
  /** Screens lying paused under it. */
  under: z.array(z.string()),
  pieceId: z.string().optional(),
  section: z.object({ first: z.number(), last: z.number() }).optional(),
  /** The bar being played, as printed. */
  bar: z.number().optional(),
  build: z.string(),
  page: z.string(),
  devServer: z.boolean(),
  language: z.string(),
  browser: z.string(),
  window: z.object({ width: z.number(), height: z.number() }),
  /** The connected piano, or `none`. */
  keyboard: z.string(),
  /** The last error nobody caught, its first line. */
  error: z.string().optional(),
  kinds: z.array(z.enum(REPORT_KINDS)),
  text: z.string().max(MAX_REPORT_TEXT),
  marks: z.array(boxSchema),
  /** The buttons picked on the picture. */
  picked: z.array(thingSchema),
  /** Every button the screen had, to pick from. */
  things: z.array(thingSchema),
  /** It was opened as an issue. */
  sent: z.boolean(),
});
export type PlayReport = z.infer<typeof reportSchema>;

/** A report as read back from the disk; null when it is broken or of another version. */
export function parseReport(text: string): PlayReport | null {
  try {
    const read = reportSchema.safeParse(JSON.parse(text));
    return read.success ? read.data : null;
  } catch {
    return null;
  }
}

/** The folder of a report made at `at` on `screen` (day, time, screen): sorted by name is sorted by time. */
export function reportId(at: Date, screen: string): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}-${screen.replace(/[^\w-]/g, '')}`;
}

/**
 * What a report calls a button: the key of its text. A label that is no fixed text of the game (a player's name, a title somebody
 * typed) is only `button`, so nothing of a player gets into a report by it.
 */
export const thingName = (label: string): string => fixedTextKey(label) ?? 'button';

/** `text` with each player's name in it as `(player)`, whatever its case; a name inside a longer word stays. */
export function hideNames(text: string, names: readonly string[]): string {
  return names.filter((name) => name.trim() !== '').sort((a, b) => b.length - a.length)
    .reduce((out, name) => out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(name.trim())}(?![\\p{L}\\p{N}])`, 'giu'), '(player)'), text);
}

/** Whether `text` as drawn shows a player's name, also one cut short to fit (`Tuv…`, `Tuv.`): the picture then covers it. */
export function showsName(text: string, names: readonly string[]): boolean {
  if (hideNames(text, names) !== text) return true;
  const cut = /^(.*\p{L}{2,})\s*(?:…|\.+)$/su.exec(text.trim())?.[1]?.toLocaleLowerCase();
  if (cut === undefined) return false;
  // the end of what is left, from any of its words on: a name of two words may be cut in the second
  const ends = [...cut.matchAll(/(?<![\p{L}\p{N}])\p{L}/gu)].map((word) => cut.slice(word.index));
  return names.some((name) => ends.some((end) => name.trim().toLocaleLowerCase().startsWith(end)));
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const percent = (share: number): string => `${Math.round(share * 100)}%`;
const boxText = (b: ReportBox): string => `${percent(b.x)} to ${percent(b.x + b.w)} across, ${percent(b.y)} to ${percent(b.y + b.h)} down`;

/** A piece the player wrote is named after its title, which is theirs. */
const publicPiece = (id: string | undefined): string | undefined => (id?.startsWith('own-') ? 'a piece of the player\'s own' : id);

/** What the person said and marked, a line each. */
function toldLines(report: PlayReport): string[] {
  return [
    ...(report.kinds.length > 0 ? [`- Wrong: ${report.kinds.join(', ')}`] : []),
    ...report.picked.map(({ name, box }) => `- Picked: \`${name}\` (${boxText(box)})`),
    ...report.marks.map((box) => `- Marked: ${boxText(box)}`),
  ];
}

function placeLines(report: PlayReport): string[] {
  const { pieceId, section } = report;
  return [
    ...whereLines({ ...contextOf(report), ...(pieceId ? { pieceId } : {}), ...(section ? { section } : {}) }),
    ...(report.bar === undefined ? [] : [`- Bar: ${report.bar}`]),
    ...(report.under.length > 0 ? [`- Over: ${report.under.map((key) => `\`${key}\``).join(', ')}`] : []),
    `- Version: \`${report.build}\``,
    `- Piano: ${report.keyboard}`,
    ...(report.error ? [`- Error: \`${report.error.replaceAll('`', '\'')}\``] : []),
  ];
}

function contextOf(report: PlayReport): BugReportContext {
  return { screen: report.screen, page: report.page, devServer: report.devServer, language: report.language, browser: report.browser, window: report.window };
}

/** The report as a page to read, `report.md` in its folder beside the pictures and the log. */
export function reportPage(report: PlayReport): string {
  return [
    `# ${report.screen}, ${report.at}`, '',
    report.text === '' ? '(no words)' : report.text, '',
    ...toldLines(report), '',
    '## Where', '', ...placeLines(report), '',
    `Pictures: \`picture.png\`${report.marks.length + report.picked.length > 0 ? ', `marked.png`' : ''}. What happened before it: \`log.txt\`. Names of players are covered.`, '',
  ].join('\n');
}

/** GitHub's new-issue page filled in with the report, `names` left out of the words: the person reads it there and submits it. */
export function reportIssueUrl(report: PlayReport, names: readonly string[]): string {
  const words = hideNames(report.text, names).trim();
  const piece = publicPiece(report.pieceId);
  const title = `Bug: ${words === '' ? `${report.screen}${piece ? ` (${piece})` : ''}` : words.split('\n')[0]!.slice(0, 80)}`;
  const told = toldLines(report);
  return bugReportUrl({
    title,
    body: [
      '## What happened', '', words, ...(told.length > 0 ? ['', ...told] : []), '',
      '## Where (filled in by the game)', '', ...placeLines({ ...report, pieceId: piece }), '',
      '_Reported from the game (ft_1_16). Check that no child data (names, progress) is in the text or in a picture you add before submitting._',
    ].join('\n'),
  });
}
