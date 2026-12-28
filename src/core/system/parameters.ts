/**
 * The parameter sweep of the System config page (ft_1_63): every number the game's rules are tuned by, found in the code
 * itself, so a new rule's numbers appear on the page with no list to keep. Pure: the page hands in each module's exports and
 * source text (`src/system/sweep.ts` finds them with Vite's glob import).
 *
 * A parameter is an exported constant named in capitals whose value is a number, or an object or array of numbers (and
 * flags) at most three levels deep: the `*_RULES`, `*_MS`, windows and tables of the rules. A `*_RULES` object may hold words
 * among its numbers (a play mode, a scene); its own `note` and `schemaVersion` are not shown. Format versions and storage keys
 * are not parameters. A parameter's note is the doc comment above it.
 */
import { TUNABLES, type Tunable } from './tunables';

export interface ParameterRow {
  /** The constant's name in the code. */
  name: string;
  /** Its file, from the repository's root. */
  file: string;
  /** The folder it belongs to, `core/judge`, `io/midi`: the page's section. */
  area: string;
  /** Its value now, written compactly. */
  value: string;
  /** The first sentence or two of its doc comment; empty without one. */
  note: string;
  /** The tunables that are fields of it (editable on the page); empty for a read-only parameter. */
  tunables: Tunable[];
}

const NAME = /^[A-Z][A-Z0-9_]*$/;
/** Format versions, storage keys and units of measure (`MS_PER_SECOND`, `DAY_HOURS`) are not parameters. */
const NOT_PARAMETERS = /(SCHEMA_VERSION|_VERSION|_KEY|_FORMAT|_API)$|_PER_|^DAY_(HOURS|MINUTES)$/;
/** Arrays longer than this are shown by their length and ends. */
const LONG_ARRAY = 16;

function isNumbers(value: unknown, depth: number, words = false): boolean {
  if (typeof value === 'number' || typeof value === 'boolean' || value === null || (words && typeof value === 'string')) return true;
  if (depth === 0 || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  if (!Array.isArray(value) && proto !== Object.prototype) return false;
  const items = Object.values(value);
  return items.length > 0 && items.every((item) => isNumbers(item, depth - 1, words));
}

const holdsNumber = (value: unknown): boolean =>
  typeof value === 'number' || (typeof value === 'object' && value !== null && Object.values(value).some(holdsNumber));

/** A rules object without what is not a rule in it: its format version and its note for people. */
function rulesOnly(name: string, value: unknown): unknown {
  if (!name.endsWith('_RULES') || typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'note' && key !== 'schemaVersion'));
}

/** Whether an exported value is a parameter by shape; one named `*_RULES` may hold words among its numbers. */
export function isParameterValue(value: unknown, name = ''): boolean {
  return name.endsWith('_RULES') ? isNumbers(value, 3, true) && holdsNumber(value) : isNumbers(value, 3);
}

/** Whether `holder` is `value` itself or an object somewhere inside it. */
function holds(value: unknown, holder: object): boolean {
  return value === holder || (typeof value === 'object' && value !== null && Object.values(value).some((item) => holds(item, holder)));
}

function round(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10000) / 10000);
}

/** A value written compactly: `{ perfectMs: 60, goodMs: 150 }`, `[150, 200, ...]`. */
export function formatValue(value: unknown): string {
  if (typeof value === 'number') return round(value);
  if (typeof value !== 'object' || value === null) return String(value);
  if (Array.isArray(value)) {
    const items = value.length > LONG_ARRAY ? [...value.slice(0, 4).map(formatValue), `... ${value.length} items ...`, formatValue(value.at(-1))] : value.map(formatValue);
    return `[${items.join(', ')}]`;
  }
  return `{ ${Object.entries(value).map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`}: ${formatValue(v)}`).join(', ')} }`;
}

/** The doc comment just above `export const <name>`, as one line of its first two sentences; empty without one. */
export function noteOf(source: string, name: string): string {
  const at = source.search(new RegExp(`^export const ${name}\\b`, 'm'));
  if (at < 0) return '';
  const before = source.slice(0, at).trimEnd();
  if (!before.endsWith('*/')) return '';
  const start = before.lastIndexOf('/**');
  if (start < 0) return '';
  const text = before.slice(start + 3, -2).split('\n').map((line) => line.replace(/^\s*\*\s?/, '').trim()).join(' ').replace(/\s+/g, ' ').trim();
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [text];
  return sentences.slice(0, 2).join('').trim();
}

/** The area of a file: `src/core/judge/wait.ts` is `core/judge`. */
export function areaOf(file: string): string {
  const parts = file.replace(/^\/?src\//, '').split('/');
  return parts.slice(0, Math.min(2, parts.length - 1)).join('/') || parts[0]!;
}

/**
 * The parameters one module declares: its own `export const` constants of a parameter's shape (a re-export is listed where it
 * is declared), with the tunables whose rules object is one of them.
 */
export function parametersOf(file: string, exports: Readonly<Record<string, unknown>>, source: string): ParameterRow[] {
  const rows: ParameterRow[] = [];
  for (const [name, value] of Object.entries(exports)) {
    if (!NAME.test(name) || NOT_PARAMETERS.test(name) || !isParameterValue(value, name)) continue;
    if (!new RegExp(`^export const ${name}\\b`, 'm').test(source)) continue;
    const tunables = TUNABLES.filter((t) => holds(value, t.holder));
    rows.push({ name, file: file.replace(/^\//, ''), area: areaOf(file), value: formatValue(rulesOnly(name, value)), note: noteOf(source, name), tunables });
  }
  return rows;
}
