/**
 * Text that a picture or a sound can carry beside its pixels or samples (d165). Such text is never read by the word
 * checks, so an allowed binary file must carry none of it, and a file this reader cannot follow to its end fails:
 *   - PNG: only the chunks that describe pixels and colour, ending at IEND with nothing after it
 *   - WebP: a RIFF file without EXIF or XMP chunks
 *   - MP3: ID3v2.3 or v2.4 at the start with only the encoder's own frames, no extended header, no tag at the end
 *   - ONNX: a model whose every field is on a list of numbers, weights and names (the converter's name and version, operator
 *     sets, node, tensor and value names as short identifiers, weights of exactly dims times element size, a graph's
 *     "converted from" line), each field with its expected wire type; no other doc string, no metadata properties,
 *     no string tensor, no external data, no training info, no functions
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

/** One protobuf field: its number, its wire type, for a length-delimited field its bytes, for a varint its value. */
interface Field {
  number: number;
  wire: number;
  bytes: Uint8Array;
  value: number;
}

/** The fields of a protobuf message, or null when it cannot be followed to its end. */
function fields(bytes: Uint8Array): Field[] | null {
  const out: Field[] = [];
  let at = 0;
  const varint = (): number | null => {
    let value = 0;
    for (let shift = 0; shift < 70; shift += 7) {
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
      const value = varint();
      if (value === null) return null;
      out.push({ number, wire, bytes: new Uint8Array(0), value });
    } else if (wire === 2) {
      const length = varint();
      if (length === null || at + length > bytes.length) return null;
      out.push({ number, wire, bytes: bytes.subarray(at, at + length), value: 0 });
      at += length;
    } else if (wire === 1 || wire === 5) {
      const size = wire === 1 ? 8 : 4;
      if (at + size > bytes.length) return null;
      out.push({ number, wire, bytes: new Uint8Array(0), value: 0 });
      at += size;
    } else return null;
  }
  return out;
}

/**
 * ONNX is protobuf, and a model's names are free text to a writer, so a field is read only when its number is on a list
 * (those of `onnx.proto`) AND its wire type is the one the list names: a number field holds a varint (or packed varints
 * that decode to the end), a name holds an identifier (letters, digits and `_ . / : ; + -`, no space, no run of letters
 * longer than 24, a short length), and a tensor's weights are one byte block whose length is exactly the element count times
 * the element size. This catches metadata a tool wrote by accident (a name, a note, a path). It does not catch what a person
 * could hide on purpose: words joined by dots or slashes in names, text in the bits of the weights, or extra tensors of
 * bytes (uint8, int8, bool) that pass as weights. That the model is the published one is the job of its source and licence
 * row in `docs/assets.md` and of the review of the pull request that adds it. Fields the real model does not use (float, string and double data, model version, functions) are
 * refused until a model needs them.
 */
const NAME = /^(?=.{0,64}$)(?:[A-Za-z0-9_]{1,24}(?:[./:;+-]|$))*$/;
const PATH = /^(?=.{0,400}$)(?:[A-Za-z0-9_]{1,24}(?:[./:;+-]|$))*$/;
const VALUE = /^(?=.{0,32}$)(?:[A-Za-z0-9_]{1,24}(?:[./:;+-]|$))*$/;
const PRODUCER = /^(?!.*[A-Za-z0-9_]{25})[\w.+-]{1,32}$/;
const PRODUCER_VERSION = /^(?!.*[A-Za-z0-9_]{25})[\w.+-]{1,32}(?: [\w.+-]{1,32})?$/;
/** The converter's own doc string of a graph (`converted from <name>`) is the one free text a graph may carry. */
const ONNX_CONVERTER_NOTE = /^converted from (?!.*[A-Za-z0-9_]{25})[\w.-]{1,32}$/;
/** Bytes of one element by ONNX data type: float, uint8, int8, int32, int64, bool, float16, double. */
const ELEMENT_BYTES: Readonly<Record<number, number>> = { 1: 4, 2: 1, 3: 1, 6: 4, 7: 8, 9: 1, 10: 2, 11: 8 };

type Reader = (f: Field) => string | null;
const text = (f: Field): string => (f.bytes.length > 2000 ? '\u0000' : ascii(f.bytes, 0, f.bytes.length));

/** The numbers of `bytes` if all of it decodes as at most `MAX_NUMBERS` packed varints (a shape, an axis list), else null:
 * ASCII text is valid varints, so a long array could be a sentence. */
const MAX_NUMBERS = 8;
function packedVarints(bytes: Uint8Array): number[] | null {
  if (bytes.length > MAX_NUMBERS * 10) return null;
  const out: number[] = [];
  let value = 0;
  let shift = 0;
  for (const b of bytes) {
    if (shift >= 70) return null;
    value += (b & 0x7f) * 2 ** shift;
    shift += 7;
    if (b < 0x80) {
      out.push(value);
      value = 0;
      shift = 0;
    }
  }
  return shift === 0 && out.length <= MAX_NUMBERS ? out : null;
}

/** A message whose fields are `allowed`: number to a reader that checks the wire type and the value. */
function message(bytes: Uint8Array, what: string, allowed: Readonly<Record<number, Reader>>): string | null {
  const parts = fields(bytes);
  if (parts === null) return `an ONNX ${what} that cannot be read`;
  for (const f of parts) {
    const reader = allowed[f.number];
    if (reader === undefined) return `the ONNX ${what} field ${f.number}`;
    const found = reader(f);
    if (found !== null) return found;
  }
  return null;
}

const number = (what: string): Reader => (f) => (f.wire === 0 ? null : `an ONNX ${what} that is not a number`);
const numbers = (what: string): Reader => (f) => (f.wire === 0 || (f.wire === 2 && packedVarints(f.bytes) !== null) ? null : `an ONNX ${what} that is not numbers`);
const named = (what: string, pattern: RegExp): Reader => (f) => (f.wire === 2 && pattern.test(text(f)) ? null : `an ONNX ${what} that is not an identifier`);
const nested = (what: string, allowed: Readonly<Record<number, Reader>>): Reader => (f) => (f.wire === 2 ? message(f.bytes, what, allowed) : `an ONNX ${what} that is not a message`);

/** A tensor: dims and type say how many weight bytes it has, and `raw_data` has exactly that many. */
const tensor: Reader = (f) => {
  if (f.wire !== 2) return 'an ONNX tensor that is not a message';
  const parts = fields(f.bytes);
  if (parts === null) return 'an ONNX tensor that cannot be read';
  let dims: number[] = [];
  let dataType = 0;
  let raw: Field | undefined;
  const seen = new Set<number>();
  for (const p of parts) {
    // a field that holds one value is read once: a second copy would hide from the weights check
    if (p.number !== 1 && seen.has(p.number)) return `an ONNX tensor with field ${p.number} twice`;
    seen.add(p.number);
    if (p.number === 1) {
      const d = p.wire === 0 ? [p.value] : p.wire === 2 ? packedVarints(p.bytes) : null;
      if (d === null) return 'an ONNX tensor dims that are not numbers';
      dims = dims.concat(d);
      if (dims.length > MAX_NUMBERS) return 'an ONNX tensor dims that are not numbers';
    } else if (p.number === 2) {
      if (p.wire !== 0) return 'an ONNX tensor type that is not a number';
      dataType = p.value;
    } else if (p.number === 8) {
      const found = named('tensor name', PATH)(p);
      if (found !== null) return found;
    } else if (p.number === 9) {
      if (p.wire !== 2) return 'an ONNX tensor weights that are not bytes';
      raw = p;
    } else if (p.number === 14) {
      if (p.wire !== 0 || p.value !== 0) return 'an ONNX tensor with data outside the file';
    } else return `the ONNX tensor field ${p.number}`;
  }
  if (raw === undefined) return 'an ONNX tensor without weights';
  const size = ELEMENT_BYTES[dataType];
  if (size === undefined) return 'an ONNX tensor of a type that has no size';
  const count = dims.reduce((a, b) => a * b, 1);
  return raw.bytes.length === count * size ? null : 'an ONNX tensor whose weights are not dims times element size';
};

const ATTRIBUTE: Readonly<Record<number, Reader>> = { 1: named('attribute name', NAME), 3: number('attribute number'), 4: named('attribute value', VALUE), 5: tensor, 8: numbers('attribute numbers'), 20: number('attribute type') };
const NODE: Readonly<Record<number, Reader>> = { 1: named('node input', PATH), 2: named('node output', PATH), 3: named('node name', PATH), 4: named('operator', NAME), 5: nested('attribute', ATTRIBUTE), 7: named('node domain', NAME) };
const DIMENSION: Readonly<Record<number, Reader>> = { 1: number('dimension'), 2: named('dimension name', NAME) };
const SHAPE: Readonly<Record<number, Reader>> = { 1: nested('dimension', DIMENSION) };
const TENSOR_TYPE: Readonly<Record<number, Reader>> = { 1: number('element type'), 2: nested('shape', SHAPE) };
const TYPE: Readonly<Record<number, Reader>> = { 1: nested('tensor type', TENSOR_TYPE) };
const VALUE_INFO: Readonly<Record<number, Reader>> = { 1: named('value name', PATH), 2: nested('type', TYPE) };
const GRAPH: Readonly<Record<number, Reader>> = {
  1: nested('node', NODE),
  2: named('graph name', NAME),
  5: tensor,
  10: (f) => (f.wire === 2 && ONNX_CONVERTER_NOTE.test(text(f)) ? null : 'an ONNX graph doc string that is not the converter\'s note'),
  11: nested('graph input', VALUE_INFO),
  12: nested('graph output', VALUE_INFO),
  13: nested('value info', VALUE_INFO),
};
const OPSET: Readonly<Record<number, Reader>> = { 1: named('operator set domain', NAME), 2: number('operator set version') };
const MODEL: Readonly<Record<number, Reader>> = {
  1: number('IR version'),
  2: (f) => (f.wire === 2 && PRODUCER.test(text(f)) ? null : 'a producer name that is not a technical name'),
  3: (f) => (f.wire === 2 && PRODUCER_VERSION.test(text(f)) ? null : 'a producer name that is not a technical name'),
  7: nested('graph', GRAPH),
  8: nested('operator set', OPSET),
};

function onnx(bytes: Uint8Array): string | null {
  const model = fields(bytes);
  if (model === null || model.length === 0) return 'not an ONNX file';
  if (!model.some((f) => f.number === 7)) return 'an ONNX model with no graph that can be read';
  return message(bytes, 'model', MODEL);
}

export function binaryMetadata(file: string, bytes: Uint8Array): string | null {
  if (/\.png$/i.test(file)) return png(bytes);
  if (/\.webp$/i.test(file)) return webp(bytes);
  if (/\.mp3$/i.test(file)) return mp3(bytes);
  if (/\.woff2$/i.test(file)) return woff2(bytes);
  if (/\.onnx$/i.test(file)) return onnx(bytes);
  return `a ${file.split('.').pop() ?? ''} file, which the check cannot read`;
}
