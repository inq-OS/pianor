/**
 * How a player likes the staff: how many lines are on the screen at once and how many bars a line holds. Saved per player
 * (`core/progression`, profile version 2); `layoutForSettings` turns it into a staff layout.
 */
import { z } from 'zod';
import type { Chart } from '../chart/schema.ts';
import { PPQ } from '../chart/time.ts';
import { layoutStaff, type StaffLayout, type StaffLayoutOptions } from './staff.ts';
import type { ScrollFollow } from './sheetScroll.ts';

/**
 * The staff space, in pixels, below which "auto" gives a piece of sixteenths one bar on a line (core_09.AC44): the size
 * bundled pieces keep on the laptop with one line at a time. A line's width is set by its shortest note, so sixteenths
 * make a two-bar line twice as wide as eighths. AX-3 provisional: one bar a line, not tighter spacing.
 */
export const READABLE_STAFF_SPACE = 20;

export const staffSettingsSchema = z.object({
  /**
   * Lines shown at once; the staff turns a page when the cursor reaches a line that is not shown. "all" fits the whole piece.
   * A grand staff's pair of staves is one line. 3 and 4 widen the union, so an older save still reads (no bump, d069.3).
   */
  lines: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal('all')]),
  /**
   * Bars on a line. "auto" takes 2 or 4, whichever draws the bigger notes (4 when they are equal); a piece with notes
   * shorter than an eighth may get 1 (core_09.AC44).
   */
  barsPerLine: z.union([z.literal('auto'), z.literal(2), z.literal(4)]),
  /**
   * When the practice sheet, one strip of lines, glides on (ft_0_16 rule 11): "hidden" as the line played leaves the window,
   * or a number of lines under the line played always kept in sight. Absent in older saves: `FOLLOW_DEFAULT` (no bump, d069.3).
   */
  follow: z.union([z.literal('hidden'), z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /** The names of the song's chords in a row over the staff (ft_1_81 rule 19). Absent reads as off (no bump, d069.3). */
  chords: z.boolean().optional(),
});

export type StaffSettings = z.infer<typeof staffSettingsSchema>;
/** The settings as a screen of its own may ask them: any number of bars on a line, as a tune whose lines begin with a pick-up. */
export type StaffAsked = Omit<StaffSettings, 'barsPerLine'> & { readonly barsPerLine: number | 'auto' };

/**
 * Two lines on the screen: more bars ahead of the cursor, so the student can prepare what comes next. Notes are
 * smaller than with one line (see ft_0_16). New players only: a saved player keeps their
 * choice, and the migration from version 1 still fills in one line.
 */
export const DEFAULT_STAFF_SETTINGS: StaffSettings = { lines: 2, barsPerLine: 'auto' };

/**
 * The sheet keeps one line under the line played in sight: the eye reads ahead while the hands play (AX-0).
 * AX-3 provisional: one line ahead by default. The playtest settles it (ft_0_16).
 */
export const FOLLOW_DEFAULT: NonNullable<StaffSettings['follow']> = 1;

/** The follow the settings ask for, as the strip's scrolling takes it (`core/layout/sheetScroll`). */
export function followOf(settings: Pick<StaffSettings, 'follow'>): ScrollFollow {
  const follow = settings.follow ?? FOLLOW_DEFAULT;
  return follow === 'hidden' ? { mode: 'hidden' } : { mode: 'ahead', lines: follow };
}

/** Lay a chart out the way the settings ask. `options` gives the viewport and anything else `layoutStaff` takes. */
export function layoutForSettings(chart: Chart, options: StaffLayoutOptions, settings: StaffAsked): StaffLayout {
  const lines = settings.lines === 'all' ? {} : { linesPerPage: settings.lines };
  if (settings.barsPerLine === 'auto' && settings.lines === 'all') return layoutStaff(chart, options);
  const choices = settings.barsPerLine === 'auto' ? [4, 2] : [settings.barsPerLine];
  let best: StaffLayout | null = null;
  for (const barsPerLine of choices) {
    const layout = layoutStaff(chart, { ...options, ...lines, barsPerLine });
    // what fits beats what does not; then bigger notes; on a tie the earlier choice (more bars, fewer page turns) stays
    if (best === null || (layout.fits && !best.fits) || (layout.fits === best.fits && layout.staffSpace > best.staffSpace)) best = layout;
  }
  if (settings.barsPerLine === 'auto' && best!.staffSpace < READABLE_STAFF_SPACE && chart.notes.some((n) => n.dur < PPQ / 2)) {
    const one = layoutStaff(chart, { ...options, ...lines, barsPerLine: 1 });
    if (one.fits && one.staffSpace > best!.staffSpace) best = one;
  }
  return best!;
}

/**
 * A short tune that goes round with no time to turn a page (ft_1_83): the whole of it on one page whatever the player's lines
 * are, in two lines when that holds it, else in as many as fit. The bars on a line stay the player's where they can.
 */
export function layoutOnOnePage(chart: Chart, options: StaffLayoutOptions, settings: StaffAsked): StaffLayout {
  const two = layoutForSettings(chart, options, { ...settings, lines: 2 });
  return two.fits && two.pageCount === 1 ? two : layoutForSettings(chart, options, { ...settings, lines: 'all', barsPerLine: 'auto' });
}

/**
 * A few bars whole in a rectangle, all of their lines: on one line, or on lines of as many bars as `perLine` names, tried in its
 * order: what fits beats what does not, then the bigger notes (ft_1_22.AC20).
 */
export function layoutInRect(chart: Chart, options: StaffLayoutOptions, perLine: readonly number[]): StaffLayout {
  if (perLine.length === 0) return layoutStaff(chart, options);
  return perLine.map((barsPerLine) => layoutStaff(chart, { ...options, barsPerLine }))
    .reduce((best, layout) => ((layout.fits && !best.fits) || (layout.fits === best.fits && layout.staffSpace > best.staffSpace) ? layout : best));
}

/**
 * A section of a piece (`sliceChart`) laid out at the size of the whole piece: the same staff space, so the clef and
 * the notes keep their size, the same bars per line and the same lines per page. Choosing a section changes which bars
 * are shown, not how big they are. `whole` is the whole piece laid out with the same viewport and settings.
 */
export function layoutSection(section: Chart, whole: StaffLayout, options: StaffLayoutOptions, settings: StaffAsked): StaffLayout {
  const lines = settings.lines === 'all' ? {} : { linesPerPage: settings.lines };
  // a rest of many bars takes the place of one (core_09.AC94)
  const inRests = (whole.restRuns ?? []).filter((r) => r.system === 0 && r.staff === 0).reduce((sum, r) => sum + r.count - 1, 0);
  return layoutStaff(section, { ...options, ...lines, barsPerLine: whole.systems[0]!.barCount - inRests, staffSpace: whole.staffSpace, keepBarWidth: true });
}

/** The most bars a short phrase may have on one line of a paper. */
const SHORT_PHRASE_BARS = 6;
/** A staff that is all on its paper: a phrase just over four bars on one line where that makes its notes bigger; music too long for the paper is laid out in pages of two lines, or one, that turn with the cursor. */
export function layoutOnPaper(chart: Chart, options: StaffLayoutOptions, settings: StaffSettings): StaffLayout {
  const whole = layoutForSettings(chart, options, settings), count = chart.bars.length;
  const paged = whole.fits ? whole : ([2, 1] as const).map((lines) => layoutForSettings(chart, options, { ...settings, lines })).find((each) => each.fits) ?? whole;
  if (settings.barsPerLine === 'auto' && count > 4 && count <= SHORT_PHRASE_BARS) {
    const line = layoutStaff(chart, { ...options, barsPerLine: count });
    if (line.fits && (!paged.fits || line.staffSpace > paged.staffSpace)) return line;
  }
  return paged;
}

/** As `layoutOnPaper`, but never in pages: a tune to find a place in is seen whole, for no cursor leads to its later lines. */
export function layoutWholeOnPaper(chart: Chart, options: StaffLayoutOptions, settings: StaffSettings): StaffLayout {
  const paged = layoutOnPaper(chart, options, settings), count = chart.bars.length;
  return paged.pageCount === 1 ? paged : layoutInRect(chart, options, [1, 2, 3].map((lines) => Math.ceil(count / lines)));
}

/** How often the paper is made lower for what stands at its foot. */
const FOOT_TRIES = 12;
/**
 * A staff on a paper `height` high with something under it: `lay` lays it out for a height, `past` tells how far (pixels) what stands
 * under it then reaches past the paper's foot, 0 or less where it fits. The staff is laid out over the foot's own room, as big as
 * that leaves it, and never smaller than `least` for it; the paper keeps its height.
 */
export function layoutOverFoot(lay: (height: number) => StaffLayout, height: number, past: (layout: StaffLayout) => number, least: number): StaffLayout {
  let layout = lay(height), room = height;
  for (let tries = 0; tries < FOOT_TRIES && layout.staffSpace > least + 1; tries++) {
    const over = past(layout);
    if (over <= 0) break;
    room -= Math.max(1, over);
    const lower = lay(room);
    if (!lower.fits) break;
    layout = lower;
  }
  return { ...layout, height };
}
