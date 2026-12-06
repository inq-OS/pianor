/**
 * Text that a picture or a sound can carry beside its pixels or samples (d165). Such text is never read by the word
 * checks, so an allowed binary file must carry none of it, and a file this reader cannot follow to its end fails:
 *   - PNG: only the chunks that describe pixels and colour, ending at IEND with nothing after it
 *   - WebP: a RIFF file without EXIF or XMP chunks
 *   - MP3: ID3v2.3 or v2.4 at the start with only the encoder's own frames, no extended header, no tag at the end
 *   - ONNX: a model whose own fields hold only short technical names (the converter's name and version, operator sets, node
 *     and tensor names, a graph's "converted from" line); no other doc string, no metadata properties, no domain, no training info, no functions anywhere
 *   - WOFF2: a font with no extended metadata and no private data block, its length the file's; the font's own name table
 *     (its authors and licence, upstream text like the licence file beside it) is compressed and not read
 * Returns what was found, or null when the file is clean.
 */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** PNG chunks that hold pixels and colour, never text. */
const PNG_PIXELS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'sRGB', 'pHYs', 'cHRM', 'sBIT', 'iCCP', 'bKGD']);
/** ID3 frames an encoder writes about the file itself (the encoder's name, the length); anything else is a tag someone set. */
const ID3_TECHNICAL = new Set(['TSSE', 'TLEN', 'TENC']);

const ascii = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n));
const u32 = (b: Uint8Array, at: number): number => (((b[at] ?? 0) << 24) | ((b[at + 1] ?? 0) << 16) | ((b[at + 2] ?? 0) << 8) | (b[at + 3] ?? 0)) >>> 0;
const u32le = (b: Uint8Array, at: number): number => ((b[at] ?? 0) | ((b[at + 1] ?? 0) << 8) | ((b[at + 2] ?? 0) << 16) | ((b[at + 3] ?? 0) << 24)) >>> 0;
const syncsafe = (b: Uint8Array, at: number): number => (((b[at] ?? 0) & 0x7f) << 21) | (((b[at + 1] ?? 0) & 0x7f) << 14) | (((b[at + 2] ?? 0) & 0x7f) << 7) | ((b[at + 3] ?? 0) & 0x7f);

function png(bytes: Uint8Array): string | null {
  if (!PNG_SIGNATURE.every((v, i) => bytes[i] === v)) return 'not a PNG file';
  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = u32(bytes, at);
    const type = ascii(bytes, at + 4, 4);
    if (!PNG_PIXELS.has(type)) return `the PNG chunk ${type.replace(/[^\x20-\x7e]/g, '?')}`;
    at += 12 + length;
    if (type === 'IEND') return at === bytes.length ? null : 'bytes after the end of the PNG';
  }
  return 'a PNG without its end';
}

function webp(bytes: Uint8Array): string | null {
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return 'not a WebP file';
  for (let at = 12; at < bytes.length; ) {
    if (at + 8 > bytes.length) return 'a WebP that ends inside a chunk';
    const type = ascii(bytes, at, 4);
    if (type === 'EXIF' || type === 'XMP ') return `the WebP chunk ${type.trim()}`;
    const length = u32le(bytes, at + 4);
    if (at + 8 + length > bytes.length) return 'a WebP that ends inside a chunk';
    at += 8 + length + (length % 2);
  }
  return null;
}

function mp3(bytes: Uint8Array): string | null {
  if (bytes.length >= 128 && ascii(bytes, bytes.length - 128, 3) === 'TAG') return 'an ID3v1 tag';
  if (bytes.length >= 10 && ascii(bytes, bytes.length - 10, 3) === '3DI') return 'an ID3 tag at the end';
  if (ascii(bytes, 0, 3) !== 'ID3') return null;
  const version = bytes[3];
  if (version !== 3 && version !== 4) return `an ID3v2.${version ?? '?'} tag`;
  if (((bytes[5] ?? 0) & 0x40) !== 0) return 'an ID3 extended header';
  const end = Math.min(bytes.length, 10 + syncsafe(bytes, 6));
  for (let at = 10; at + 10 <= end; ) {
    if (bytes[at] === 0) {
      // padding: zeros to the end of the tag
      return bytes.subarray(at, end).every((b) => b === 0) ? null : 'text in the ID3 padding';
    }
    const id = ascii(bytes, at, 4);
    if (!ID3_TECHNICAL.has(id)) return `the ID3 frame ${id.replace(/[^\x20-\x7e]/g, '?')}`;
    // ID3v2.4 stores frame sizes as syncsafe integers (7 bits a byte), v2.3 as plain ones
    at += 10 + (version === 4 ? syncsafe(bytes, at + 4) : u32(bytes, at + 4));
  }
  return null;
}

function woff2(bytes: Uint8Array): string | null {
  if (ascii(bytes, 0, 4) !== 'wOF2' || bytes.length < 48) return 'not a WOFF2 file';
  if (u32(bytes, 8) !== bytes.length) return 'a WOFF2 whose length is not the file\'s';
  if (u32(bytes, 32) !== 0) return 'WOFF2 extended metadata';
  if (u32(bytes, 44) !== 0) return 'a WOFF2 private data block';
  return null;
}

/** One protobuf field: its number, its wire type, and for a length-delimited field its bytes. */
interface Field {
  number: number;
  wire: number;
  bytes: Uint8Array;
}

/** The fields of a protobuf message, or null when it cannot be followed to its end. */
function fields(bytes: Uint8Array): Field[] | null {
  const out: Field[] = [];
  let at = 0;
  const varint = (): number | null => {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const b = bytes[at++];
      if (b === undefined) return null;
      value += (b & 0x7f) * 2 ** shift;
      if (b < 0x80) return value;
    }
    return null;
  };
  while (at < bytes.length) {
    const key = varint();
    if (key === null) return null;
    const number = Math.floor(key / 8);
    const wire = key % 8;
    if (wire === 0) {
      if (varint() === null) return null;
      out.push({ number, wire, bytes: new Uint8Array(0) });
    } else if (wire === 2) {
      const length = varint();
      if (length === null || at + length > bytes.length) return null;
      out.push({ number, wire, bytes: bytes.subarray(at, at + length) });
      at += length;
    } else if (wire === 1 || wire === 5) {
      const size = wire === 1 ? 8 : 4;
      if (at + size > bytes.length) return null;
      out.push({ number, wire, bytes: new Uint8Array(0) });
      at += size;
    } else return null;
  }
  return out;
}

/** ONNX field numbers that carry free text: a doc string, metadata properties, a domain, training info, functions. */
const ONNX_MODEL_TEXT = new Set([4, 6, 14, 20, 25]);
/** The converter's own doc string of a graph (`converted from <name>`) is the one text a graph may carry. */
const ONNX_CONVERTER_NOTE = /^converted from [\w.-]{1,40}$/;
const ONNX_GRAPH_TEXT = new Set([15]);
const ONNX_NODE_TEXT = new Set([6, 9]);
const ONNX_TENSOR_TEXT = new Set([12, 16]);
const TECHNICAL_NAME = /^[\w. +-]{0,40}$/;

function onnx(bytes: Uint8Array): string | null {
  const model = fields(bytes);
  if (model === null || model.length === 0) return 'not an ONNX file';
  for (const f of model) {
    if (ONNX_MODEL_TEXT.has(f.number)) return `the ONNX model field ${f.number}`;
    if ((f.number === 2 || f.number === 3) && !TECHNICAL_NAME.test(ascii(f.bytes, 0, f.bytes.length))) return 'a producer name that is not a technical name';
  }
  const graph = model.find((f) => f.number === 7);
  const graphFields = graph ? fields(graph.bytes) : null;
  if (graphFields === null) return 'an ONNX model with no graph that can be read';
  for (const f of graphFields) {
    if (ONNX_GRAPH_TEXT.has(f.number) || (f.number === 10 && !ONNX_CONVERTER_NOTE.test(ascii(f.bytes, 0, f.bytes.length)))) return `the ONNX graph field ${f.number}`;
    const inner = f.number === 1 ? ONNX_NODE_TEXT : f.number === 5 ? ONNX_TENSOR_TEXT : null;
    if (inner === null) continue;
    const parts = fields(f.bytes);
    if (parts === null) return 'an ONNX node or tensor that cannot be read';
    if (parts.some((p) => inner.has(p.number))) return `ONNX text in a ${f.number === 1 ? 'node' : 'tensor'}`;
  }
  return null;
}

export function binaryMetadata(file: string, bytes: Uint8Array): string | null {
  if (/\.png$/i.test(file)) return png(bytes);
  if (/\.webp$/i.test(file)) return webp(bytes);
  if (/\.mp3$/i.test(file)) return mp3(bytes);
  if (/\.woff2$/i.test(file)) return woff2(bytes);
  if (/\.onnx$/i.test(file)) return onnx(bytes);
  return `a ${file.split('.').pop() ?? ''} file, which the check cannot read`;
}
