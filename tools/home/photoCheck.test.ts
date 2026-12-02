import { encode as encodeJpeg } from 'jpeg-js';
import { encode as encodePng } from 'fast-png';
import { describe, expect, it } from 'vitest';
import { MAX_PHOTO_BYTES, checkPhoto } from './photoCheck';

const jpeg = (width: number, height: number) => new Uint8Array(encodeJpeg({ data: Buffer.alloc(width * height * 4, 200), width, height }, 80).data);
const png = (width: number, height: number) => encodePng({ width, height, data: new Uint8Array(width * height), channels: 1 });

describe('a photo from the phone (ft_Y_18.AC3, SEC-14)', () => {
  it('takes a JPEG or PNG by its first bytes and reads its size from the header', () => {
    expect(checkPhoto(jpeg(30, 20))).toEqual({ ok: true, kind: 'jpeg', width: 30, height: 20 });
    expect(checkPhoto(png(12, 34))).toEqual({ ok: true, kind: 'png', width: 12, height: 34 });
  });

  it('refuses a text file, a PNG claiming 100 000 x 100 000 pixels and a body over 15 MB, before decoding any', () => {
    expect(checkPhoto(new TextEncoder().encode('not a photo at all, though named sheet.jpg'))).toEqual({ ok: false, why: 'kind' });
    const huge = png(2, 2);
    const view = new DataView(huge.buffer, huge.byteOffset);
    view.setUint32(16, 100_000);
    view.setUint32(20, 100_000);
    expect(checkPhoto(huge)).toEqual({ ok: false, why: 'pixels' });
    expect(checkPhoto(new Uint8Array(MAX_PHOTO_BYTES + 1))).toEqual({ ok: false, why: 'large' });
    // a JPEG cut before its frame says nothing of its size
    expect(checkPhoto(jpeg(30, 20).subarray(0, 4))).toEqual({ ok: false, why: 'kind' });
  });
});
