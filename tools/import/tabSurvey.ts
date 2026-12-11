/**
 * `npm run tab:survey -- <folder>` (ft_1_58 slice 5a): every Guitar Pro tab in a folder read as the importer reads it, one
 * line each: its parts, bars and notes, which parts write as a piece and the warnings. The measure of the tab reader, run
 * on the tabs in `private/` (d365): the report names other people's tunes, so it stays there too. Pure: the files come in
 * through `readScore`.
 */
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import type { MusicXmlResult } from '../../src/core/import/musicxml.ts';

export interface TabRow {
  file: string;
  ok: boolean;
  bars: number;
  notes: number;
  /** Each part with its name and whether it writes as a right-hand piece on its own ("p1s1 Solo guitar ✓"). */
  parts: string[];
  /** Why it could not be read, or its warnings. */
  notesText: string[];
}

/** One tab's line: each part tried on its own as the right hand, as `piece:import --rh <part>` would. */
export function surveyTab(file: string, read: MusicXmlResult): TabRow {
  if (!read.ok) return { file, ok: false, bars: 0, notes: 0, parts: [], notesText: [read.reason] };
  const parts = read.chart.tracks.map((t) => {
    const others = read.chart.tracks.filter((o) => o.id !== t.id && o.hand === 'LH').map((o) => o.id);
    const written = chartToAbc(read.chart, { tracks: { RH: t.id, ...(others.length > 0 ? { LH: others[0]! } : {}) }, gaps: true });
    const notes = read.chart.notes.filter((n) => n.track === t.id).length;
    return `${t.id} ${read.partNames?.[t.id] ?? ''} ${notes} notes ${written.ok ? '✓' : `✗ ${written.reason}`}`.replace(/\s+/g, ' ');
  });
  return { file, ok: true, bars: read.chart.bars.length, notes: read.chart.notes.length, parts, notesText: read.warnings };
}

/** The survey as markdown: a count line, then each tab with its parts and warnings. */
export function surveyReport(rows: readonly TabRow[]): string {
  const read = rows.filter((r) => r.ok).length;
  const lines = [`# Tab survey`, '', `${read} of ${rows.length} tabs read; ${rows.reduce((s, r) => s + r.notes, 0)} notes.`, ''];
  for (const r of rows) {
    lines.push(`## ${r.file}`, '', r.ok ? `${r.bars} bars, ${r.notes} notes` : `not read: ${r.notesText[0]}`, '');
    for (const p of r.parts) lines.push(`- ${p}`);
    if (r.ok) for (const w of r.notesText) lines.push(`- warning: ${w}`);
    lines.push('');
  }
  return lines.join('\n');
}
