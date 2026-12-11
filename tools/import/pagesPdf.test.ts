// Covers ft_Y_04.AC25.
import { describe, expect, it } from 'vitest';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { IMPLICIT_TUPLETS, audiverisBookArgs } from './photo';
import { pagesPdf } from './pagesPdf';

/** synthetic: a plain grey page picture. */
const page = (width: number, height: number, grey: number) => ({ width, height, data: new Uint8Array(width * height).fill(grey) });

describe('the chosen pages as a PDF of their own (ft_Y_04.AC25)', () => {
  it('ft_Y_04.AC25 writes one page a picture, in order, sized at 300 dots an inch, that a PDF reader opens', async () => {
    const pages = [page(2480, 3508, 255), page(300, 120, 40)];
    const bytes = pagesPdf(pages.length, (i) => pages[i]!);
    expect([...bytes.subarray(9, 15)]).toEqual([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
    const doc = await pdfjs.getDocument({ data: bytes, verbosity: 0 }).promise;
    expect(doc.numPages).toBe(2);
    expect((await doc.getPage(1)).view.map((v) => Math.round(v))).toEqual([0, 0, 595, 842]);
    expect((await doc.getPage(2)).view.map((v) => Math.round(v))).toEqual([0, 0, 72, 29]);
    await doc.cleanup();
    expect(() => pagesPdf(0, () => page(1, 1, 0))).toThrow(/no page/);
  });

  it('ft_Y_04.AC25 Audiveris reads such a PDF whole, without -sheets', () => {
    expect(audiverisBookArgs('book.pdf', 'out', [])).toEqual(['-batch', '-export', '-output', 'out', '--', 'book.pdf']);
    expect(audiverisBookArgs('book.pdf', 'out', [2, 3])).toEqual(['-batch', '-export', '-output', 'out', '-sheets', '2', '3', '--', 'book.pdf']);
    expect(audiverisBookArgs('book.pdf', 'out', [], IMPLICIT_TUPLETS)).toEqual(['-batch', '-export', '-option', 'org.audiveris.omr.sheet.ProcessingSwitches.implicitTuplets=true', '-output', 'out', '--', 'book.pdf']);
  });
});
