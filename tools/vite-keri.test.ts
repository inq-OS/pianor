import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { jsLiteral, keep, pictureHour, pruneCache, readKept, sourceKey } from './vite-keri.ts';

describe('the picture loaders table', () => {
  it('writes a name as a JavaScript string that cannot end a script tag or a line', () => {
    const text = 'virtual:keri-pictures/room-day</script>\u2028"';
    const out = jsLiteral(text);
    expect(out).not.toMatch(/[<>/\u2028\u2029]/);
    expect(JSON.parse(out)).toBe(text);
  });
});

describe('a picture at an hour is a module of its own', () => {
  it('finds every picture at its hour, one with a hyphen in its name too, and nothing else', async () => {
    const { KERI_PICTURES, partsOf } = await import('./keri-painters.ts');
    for (const name of KERI_PICTURES) for (const part of partsOf(name)) expect(pictureHour(`\0virtual:keri-pictures/${name}-${part}`)).toEqual({ name, part });
    for (const other of ['room', 'room-noon', 'nowhere-day', '-day', '']) expect(pictureHour(`\0virtual:keri-pictures/${other}`)).toBeNull();
  });
});

describe('a release build leaves out the closed scenes', () => {
  it('names the pictures of the closed scenes in a release and none otherwise', async () => {
    const { closedPictures } = await import('./keri-painters.ts');
    const scenes = [{ id: 'knoll' }, { id: 'docks', closed: true }];
    expect(closedPictures(false, scenes)).toEqual([]);
    expect(closedPictures(true, scenes)).toEqual(['docks']);
    // every scene of the island as shipped is open but the view under the water, which waits for the pier it is entered from
    expect(closedPictures(true)).toEqual(['under-water']);
  });
});

describe('each picture is cached on the files it is painted from', () => {
  it('lists an entry for every picture, and every painted file belongs to some picture', async () => {
    const { KERI_PICTURES, PICTURE_ENTRIES } = await import('./keri-painters.ts');
    const { inSources, PAINT_SOURCES, paintedFrom } = await import('./art/paintSources.ts');
    expect(Object.keys(PICTURE_ENTRIES).sort()).toEqual([...KERI_PICTURES].sort());
    const owned = new Set(Object.values(PICTURE_ENTRIES).flatMap((entries) => paintedFrom(entries)));
    const painted = paintedFrom(['tools/keri-painters.ts']).filter((file) => inSources(file, PAINT_SOURCES));
    expect(painted.filter((file) => !owned.has(file) && !file.endsWith('.test.ts'))).toEqual([]);
  });
});

describe('a picture is repainted only when what it uses changes', () => {
  const room = (): string => mkdtempSync(join(tmpdir(), 'keri-key-'));
  const put = (dir: string, name: string, text: string): string => {
    writeFileSync(join(dir, name), text);
    return join(dir, name);
  };

  it('keeps the key through an edit to a comment, a name or code the picture never reaches, and changes it for code it uses', async () => {
    const dir = room();
    try {
      const shared = put(dir, 'frame.ts', 'export const ROWS = 20;\nexport const used = (n: number) => n * ROWS;\nexport const toolbar = (n: number) => n + 1;\n');
      const entry = put(dir, 'picture.ts', "import { used } from './frame.ts';\nexport const paint = () => used(3);\n");
      const before = await sourceKey([entry], []);
      writeFileSync(shared, '// a comment\nexport const ROWS = 20;\nexport const used = (n: number) => n * ROWS;\nexport const toolbar = (n: number) => n + 2;\n');
      expect(await sourceKey([entry], [])).toBe(before);
      writeFileSync(shared, 'export const ROWS = 21;\nexport const used = (n: number) => n * ROWS;\nexport const toolbar = (n: number) => n + 1;\n');
      expect(await sourceKey([entry], [])).not.toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('changes the key for a whole file that changes, and still gives one for code that does not bundle', async () => {
    const dir = room();
    try {
      const world = put(dir, 'world.json', '{"a":1}');
      const entry = put(dir, 'picture.ts', 'export const paint = () => 1;\n');
      const before = await sourceKey([entry], [world]);
      writeFileSync(world, '{"a":2}');
      expect(await sourceKey([entry], [world])).not.toBe(before);
      const broken = put(dir, 'broken.ts', 'export const paint = (;\n');
      const first = await sourceKey([broken], []);
      writeFileSync(broken, 'export const paint = (;;\n');
      expect(await sourceKey([broken], [])).not.toBe(first);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('each picture at each hour is kept as soon as it is painted', () => {
  it('reads back what was kept, and not a file cut short or still being written', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keri-kept-'));
    try {
      const folder = join(dir, 'room-0123456789abcdef01234567');
      expect(readKept(folder, 'day')).toBeUndefined();
      keep(folder, 'day', JSON.stringify({ w: 2, rows: ['ab'] }));
      expect(readKept(folder, 'day')).toEqual({ w: 2, rows: ['ab'] });
      writeFileSync(join(folder, 'night.json'), '{"w": 2, "ro');
      writeFileSync(join(folder, 'dusk.123.part'), '{"w": 2}');
      expect(readKept(folder, 'night')).toBeUndefined();
      expect(readKept(folder, 'dusk')).toBeUndefined();
      expect(readdirSync(folder).sort()).toContain('day.json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('prunes to the newest few paintings of each picture and drops files of an older cache layout', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keri-prune-'));
    try {
      const hex = (n: number): string => n.toString(16).padStart(24, '0');
      for (let i = 0; i < 5; i += 1) {
        const folder = join(dir, `room-${hex(i)}`);
        mkdirSync(folder);
        utimesSync(folder, new Date(2000, 0, 1 + i), new Date(2000, 0, 1 + i));
      }
      mkdirSync(join(dir, `map-${hex(9)}`));
      mkdirSync(join(dir, `docks-hut-${hex(9)}`));
      writeFileSync(join(dir, `knoll-${hex(1)}.json`), '{}');
      pruneCache(dir);
      expect(readdirSync(dir).sort()).toEqual([`docks-hut-${hex(9)}`, `map-${hex(9)}`, `room-${hex(2)}`, `room-${hex(3)}`, `room-${hex(4)}`]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
