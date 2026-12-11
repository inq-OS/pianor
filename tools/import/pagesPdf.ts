/**
 * The chosen pages of a book as a PDF of their own (ft_Y_04 slice 6): each page the grey picture the browser drew of it,
 * at 300 dots an inch. Audiveris reads such a PDF whole, every movement in its own file and a piece that runs over a page
 * break as one movement; given the chosen pages of the full PDF with `-sheets` instead, Audiveris 5.11 names every
 * movement alike and keeps only the last one written. Written by hand (a few objects and a cross-reference table), so
 * the importer needs no PDF library.
 */
import { deflateSync } from 'node:zlib';
import type { Gray } from './clean.ts';

/** The dots an inch the pages are drawn at (`PAGE_WIDTH` 2480 on an A4 page). */
const DPI = 300;

/**
 * A PDF of `count` pages, one picture each, in order; `pageAt(i)` gives page i's picture when it is written, so only one
 * page is held at a time (a book's page is about 9 MB of grey).
 */
export function pagesPdf(count: number, pageAt: (i: number) => Gray): Uint8Array {
  if (count === 0) throw new Error('no page to write');
  const ascii = (text: string) => new TextEncoder().encode(text);
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const put = (bytes: Uint8Array) => {
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (n: number, head: string, stream?: Uint8Array) => {
    offsets[n] = length;
    put(ascii(`${n} 0 obj\n${head}\n`));
    if (stream) {
      put(ascii('stream\n'));
      put(stream);
      put(ascii('\nendstream\n'));
    }
    put(ascii('endobj\n'));
  };
  // objects: 1 catalogue, 2 page tree, then per page: page, picture, drawing
  const pageObject = (i: number) => 3 + i * 3;
  // the second line's bytes above 127 tell a reader the file is binary
  put(new Uint8Array([...ascii('%PDF-1.4\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const indexes = Array.from({ length: count }, (_, i) => i);
  object(2, `<< /Type /Pages /Kids [${indexes.map((i) => `${pageObject(i)} 0 R`).join(' ')}] /Count ${count} >>`);
  for (const i of indexes) {
    const page = pageAt(i);
    const [p, picture, drawing] = [pageObject(i), pageObject(i) + 1, pageObject(i) + 2];
    const w = (page.width * 72) / DPI;
    const h = (page.height * 72) / DPI;
    const size = `${w.toFixed(2)} ${h.toFixed(2)}`;
    object(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size}] /Resources << /XObject << /P ${picture} 0 R >> >> /Contents ${drawing} 0 R >>`);
    const pixels = deflateSync(page.data);
    object(picture, `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${pixels.length} >>`, pixels);
    const draw = ascii(`q ${size.split(' ')[0]} 0 0 ${size.split(' ')[1]} 0 0 cm /P Do Q`);
    object(drawing, `<< /Length ${draw.length} >>`, draw);
  }
  const objects = pageObject(count);
  const xref = length;
  const rows = ['0000000000 65535 f ', ...offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n `)];
  put(ascii(`xref\n0 ${objects}\n${rows.join('\n')}\ntrailer\n<< /Size ${objects} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
