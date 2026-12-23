import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * d338: a screen of `PixelScene` is an application screen and writes sharp text (`sharpText = true`, itself or in a base
 * class), unless it belongs to the adventure layer. A new screen must be switched or named here with its reason.
 */
const ADVENTURE_SCREENS: Record<string, string> = {
  AdventureScene: 'the story: speech and places',
  IntroScene: 'the story: the opening',
  KeriMapScene: 'the island map: its places are named in the adventure look',
  KiurDoorScene: 'the story: Kiur at the door',
  ProfileDashboardScene: 'the room (adventure): its words opt in one by one with `sharp: true`',
  RoomPictureScene: 'the living room painted under the room and the piece map; it writes only the name on the shield',
  ProfilesScene: 'the main menu: names in the display lettering, other words opt in with `sharp: true`',
  ArtDemoScene: 'a developer demo of the pixel kit',
};

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

interface ClassInfo { base: string; sharp: boolean }

function classes(): Map<string, ClassInfo> {
  const found = new Map<string, ClassInfo>();
  for (const file of sources(join(__dirname))) {
    const text = readFileSync(file, 'utf8');
    const heads = [...text.matchAll(/class (\w+)(?:<[^>{]*>)?\s+extends\s+([\w.]+)[^{]*\{/g)];
    heads.forEach((head, i) => {
      const end = heads[i + 1]?.index ?? text.length;
      const body = text.slice(head.index + head[0].length, end);
      found.set(head[1] as string, { base: head[2] as string, sharp: /sharpText\s*=\s*true/.test(body) });
    });
  }
  return found;
}

describe('the two layers of look (d338)', () => {
  it('every application screen writes sharp text', () => {
    const all = classes();
    const unswitched: string[] = [];
    for (const name of all.keys()) {
      let current: string | undefined = name;
      let sharp = false;
      while (current !== undefined && all.has(current)) {
        const info: ClassInfo = all.get(current) as ClassInfo;
        sharp ||= info.sharp;
        if (info.base === 'Phaser.Scene' && current === 'PixelScene') break;
        current = info.base;
      }
      const isPixelScene = current === 'PixelScene' || name === 'PixelScene';
      if (isPixelScene && !sharp && !(name in ADVENTURE_SCREENS) && name !== 'PixelScene') unswitched.push(name);
    }
    expect(unswitched).toEqual([]);
  });
});
