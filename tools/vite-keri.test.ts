import { describe, expect, it } from 'vitest';
import { jsLiteral } from './vite-keri.ts';

describe('the picture loaders table', () => {
  it('writes a name as a JavaScript string that cannot end a script tag or a line', () => {
    const text = 'virtual:keri-pictures/room-day</script>\u2028"';
    const out = jsLiteral(text);
    expect(out).not.toMatch(/[<>/\u2028\u2029]/);
    expect(JSON.parse(out)).toBe(text);
  });
});

describe('a release build leaves out the closed scenes', () => {
  it('names the pictures of the closed scenes in a release and none otherwise', async () => {
    const { closedPictures } = await import('./vite-keri.ts');
    expect(closedPictures(false)).toEqual([]);
    expect(closedPictures(true).sort()).toEqual(['docks']);
  });
});

describe('each picture is cached on the files it is painted from', () => {
  it('lists an entry for every picture, and every painted file belongs to some picture', async () => {
    const { KERI_PICTURES, PICTURE_ENTRIES } = await import('./vite-keri.ts');
    const { inSources, PAINT_SOURCES, paintedFrom } = await import('./art/paintSources.ts');
    expect(Object.keys(PICTURE_ENTRIES).sort()).toEqual([...KERI_PICTURES].sort());
    const owned = new Set(Object.values(PICTURE_ENTRIES).flatMap((entries) => paintedFrom(entries)));
    const painted = paintedFrom(['tools/vite-keri.ts']).filter((file) => inSources(file, PAINT_SOURCES));
    expect(painted.filter((file) => !owned.has(file) && !file.endsWith('.test.ts'))).toEqual([]);
  });
});
