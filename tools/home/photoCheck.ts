/**
 * A photo sent from the phone (ft_Y_18 step 2, SEC-14 in `docs/home-network-security.md`): judged by its own first bytes,
 * never by its name, and its size read from the header before anything decodes it, so a file made to fill memory is
 * refused unread. Pure.
 */

/** The largest photo taken: a phone's full-size photo, well past what the page sends (it shrinks before sending). */
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
/** The most pixels a photo may claim. */
export const MAX_PHOTO_PIXELS = 40_000_000;
/** Photos from the phone waiting to be read, at most. */
export const MAX_PHOTOS_WAITING = 20;

export type PhotoKind = 'jpeg' | 'png';
export type PhotoCheck = { ok: true; kind: PhotoKind; width: number; height: number } | { ok: false; why: 'kind' | 'large' | 'pixels' };

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A PNG's size from its IHDR chunk, which must come first. */
function pngSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 24 || !PNG_MAGIC.every((v, i) => b[i] === v)) return null;
  if (String.fromCharCode(b[12]!, b[13]!, b[14]!, b[15]!) !== 'IHDR') return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** A JPEG's size from its first start-of-frame marker, walking the markers before it. */
function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1]!;
    // fill bytes, and markers with no length
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    const length = (b[at + 2]! << 8) | b[at + 3]!;
    if (length < 2) return null;
    // SOF0 to SOF15, but not DHT (C4), JPG (C8) or DAC (CC)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (b[at + 5]! << 8) | b[at + 6]!, width: (b[at + 7]! << 8) | b[at + 8]! };
    }
    // the image data starts with no frame seen
    if (marker === 0xda) return null;
    at += 2 + length;
  }
  return null;
}

/** Whether these bytes are a photo the laptop takes: a JPEG or PNG by its first bytes, at most 15 MB and 40 million pixels. */
export function checkPhoto(bytes: Uint8Array): PhotoCheck {
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, why: 'large' };
  const png = pngSize(bytes);
  const jpeg = png ? null : jpegSize(bytes);
  const size = png ?? jpeg;
  if (!size || size.width === 0 || size.height === 0) return { ok: false, why: 'kind' };
  if (size.width * size.height > MAX_PHOTO_PIXELS) return { ok: false, why: 'pixels' };
  return { ok: true, kind: png ? 'png' : 'jpeg', ...size };
}
