import { describe, expect, it } from 'vitest';
import { MAX_REPORT_TEXT, REPORT_SCHEMA_VERSION, hideNames, parseReport, reportId, reportIssueUrl, reportPage, showsName, thingName, type PlayReport } from './playReport';

const report: PlayReport = {
  schemaVersion: REPORT_SCHEMA_VERSION, id: '1999-12-13-104015-practice', at: '1999-12-13T10:40:15.000Z', screen: 'practice', under: [],
  pieceId: 'little-steps', bar: 3, build: 'abc1234', page: 'http://127.0.0.1:4173/', devServer: false, language: 'en',
  browser: 'Mozilla/5.0 (Windows NT 10.0) Chrome/141.0.7390.55 Safari/537.36', window: { width: 1536, height: 864 }, keyboard: 'EZ-220',
  error: 'RangeError: `x`', kinds: ['notes', 'stuck'], text: 'TUVI\'s second note is low.\nIt stays so.',
  marks: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.4 }], picked: [{ name: 'ui.back', box: { x: 0, y: 0, w: 0.1, h: 0.1 } }], things: [], sent: false,
};
const names = ['TUVI', 'Pääsu'];

describe('a bug report from the game (ft_1_16)', () => {
  it('ft_1_16.AC5 is read back from the disk as it was written, and a broken one or one of another version is none', () => {
    expect(parseReport(JSON.stringify(report))).toEqual(report);
    expect(parseReport('{')).toBeNull();
    expect(parseReport(JSON.stringify({ ...report, schemaVersion: 99 }))).toBeNull();
    expect(parseReport(JSON.stringify({ ...report, id: '../x' }))).toBeNull();
  });

  it('ft_1_16.AC5 lies in a folder named after its time and screen, so by name is by time', () => {
    expect(reportId(new Date(1999, 0, 2, 3, 4, 5), 'noteTrainer')).toBe('1999-01-02-030405-noteTrainer');
    expect(reportId(new Date(1999, 0, 2, 3, 4, 5), '../a b')).toBe('1999-01-02-030405-ab');
  });

  it('ft_1_16.AC5 its page says what is wrong, the words, the marks, the bar, the version, the piano and the last error', () => {
    const page = reportPage(report);
    for (const line of ['- Wrong: notes, stuck', '- Picked: `ui.back` (0% to 10% across, 0% to 10% down)', '- Marked: 10% to 40% across, 20% to 60% down', '- Piece: `little-steps`', '- Bar: 3', '- Version: `abc1234`', '- Piano: EZ-220', '- Error: `RangeError: \'x\'`']) {
      expect(page.split('\n')).toContain(line);
    }
    expect(page).toContain('second note is low.\nIt stays so.');
  });

  it('ft_1_16.AC2 the issue has the words without any player\'s name, and no title of a player\'s own piece', () => {
    const url = new URL(reportIssueUrl({ ...report, pieceId: 'own-tuvi-waltz' }, names));
    expect(url.searchParams.get('title')).toBe('Bug: (player)\'s second note is low.');
    const body = url.searchParams.get('body')!;
    expect(body).toContain('(player)\'s second note is low.\nIt stays so.');
    expect(body).toContain('- Bar: 3');
    expect(url.href.toLowerCase()).not.toContain('tuvi');
  });

  it('ft_1_16.AC1 an issue without words is titled by the screen and the piece', () => {
    expect(new URL(reportIssueUrl({ ...report, text: '' }, names)).searchParams.get('title')).toBe('Bug: practice (little-steps)');
  });

  it('ft_1_16.AC1 the longest report still fits a link GitHub opens', () => {
    expect(reportIssueUrl({ ...report, text: 'õ'.repeat(MAX_REPORT_TEXT) }, names).length).toBeLessThan(8000);
  });

  it('ft_1_16.AC2 a name is hidden whatever its case, and not inside another word', () => {
    expect(hideNames('Tuvi and PÄÄSU; tuvike', names)).toBe('(player) and (player); tuvike');
    expect(hideNames('a.b', ['a.', ' '])).toBe('a.b');
  });

  it('ft_1_16.AC2 the picture covers a text that shows a name, also one cut short, and leaves the others', () => {
    expect(['TUVI', 'Hello, tuvi!', 'Pää…', 'PÄÄS.'].map((text) => showsName(text, names))).toEqual([true, true, true, true]);
    expect(['ANNA MA…', 'Hi Mari-Li.', 'Anna…'].map((text) => showsName(text, ['Anna Maria', 'Mari-Liis']))).toEqual([true, true, true]);
    expect(['Little Steps', 'Row your…', 'Tuvike', ''].map((text) => showsName(text, names))).toEqual([false, false, false, false]);
  });

  it('ft_1_16.AC2 a button is called by the key of its text, and one with a text of a player\'s only `button`', () => {
    expect(thingName('Back')).toMatch(/^[a-z]+\.\w+/i);
    expect(thingName('TUVI')).toBe('button');
  });
});
