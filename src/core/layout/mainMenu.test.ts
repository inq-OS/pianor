import { describe, expect, it } from 'vitest';
import { MAX_PLAYERS } from '../progression/playerNames';
import { ART_DETAIL, frameCorners } from './frame';
import { LANTERN_PICTURE, LANTERN_SHAPE, lanternPlan } from './lantern';
import { MAIN_MENU, mainMenuLayout } from './mainMenu';
import { rectBottom, rectRight, type Rect } from './rect';

const SCREEN = { width: 320, height: 180 };
const overlap = (a: Rect, b: Rect) => a.x < rectRight(b) && b.x < rectRight(a) && a.y < rectBottom(b) && b.y < rectBottom(a);
const inside = (r: Rect, box: Rect) => r.x >= box.x && r.y >= box.y && rectRight(r) <= rectRight(box) && rectBottom(r) <= rectBottom(box);

describe('the main menu: the lantern over Keri on the whole screen, the players down a sheet of parchment (ft_1_07)', () => {
  it('the picture is the whole target screen: nothing lies under it (no lower section)', () => {
    const { picture } = mainMenuLayout({ ...SCREEN, players: 3, canAdd: true, piano: true });
    expect(picture).toEqual({ x: 0, y: 0, w: 320, h: 180 });
    expect(picture).toEqual({ x: 0, y: 0, ...LANTERN_PICTURE });
  });

  it('the sheet holds the most players a device may have (ft_1_07.AC10: no free place once it is full)', () => {
    expect(MAIN_MENU.lines).toBe(MAX_PLAYERS);
    const full = mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS, canAdd: false, piano: true });
    expect(full.players).toHaveLength(MAX_PLAYERS);
    expect(full.add).toBeNull();
    expect(rectBottom(full.sheet)).toBeLessThanOrEqual(180 - 3);
    expect(() => mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS, canAdd: true, piano: true })).toThrow(new RegExp(`${MAX_PLAYERS} lines`));
  });

  it('the names are listed one under the other ("names listed vertically not horizontally"), the outlined "+" on the next free line', () => {
    const { players, add } = mainMenuLayout({ ...SCREEN, players: 4, canAdd: true, piano: true });
    players.forEach((line, i) => {
      expect(line.x).toBe(players[0]!.x);
      expect(line.y).toBe(players[0]!.y + i * MAIN_MENU.line.h);
    });
    expect(add).toEqual({ ...players[0]!, y: players[3]!.y + MAIN_MENU.line.h });
    // the first player ever: only the "+", on the first line
    const empty = mainMenuLayout({ ...SCREEN, players: 0, canAdd: true, piano: true });
    expect(empty.players).toEqual([]);
    expect(empty.add).toEqual(players[0]);
  });

  it('ft_1_07.AC10 the lines of eight players are as tall as one player\'s: no name is written smaller for the others', () => {
    const one = mainMenuLayout({ ...SCREEN, players: 1, canAdd: true, piano: true });
    const full = mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS, canAdd: false, piano: true });
    expect(full.players[0]).toEqual(one.players[0]);
    full.players.forEach((line, i) => expect(line).toEqual({ ...one.players[0]!, y: one.players[0]!.y + i * MAIN_MENU.line.h }));
    expect(rectBottom(full.players.at(-1)!)).toBeLessThanOrEqual(rectBottom(full.sheet));
    // the scroll's foot still curls and throws its shadow on the screen
    expect(rectBottom(full.sheet)).toBeLessThanOrEqual(180 - 12);
  });

  it('the game\'s name stands in the sky over the sheet, clear of the door, the scroll\'s head and the lantern\'s dome', () => {
    const { title, door, sheet } = mainMenuLayout({ ...SCREEN, players: 4, canAdd: true, piano: true });
    const { lantern, horizon } = lanternPlan();
    expect(overlap(title, door)).toBe(false);
    expect(rectBottom(title) * ART_DETAIL).toBeLessThan(horizon);
    // the scroll's roll rises to the right, under the word's line: only the clef's tail and the line's own scroll reach over its head
    expect(rectBottom(title) - sheet.y).toBeLessThanOrEqual(6);
    // where the word ends the dome is still narrow: a clear strip of sky lies between them
    const right = rectRight(title) * ART_DETAIL, foot = rectBottom(title) * ART_DETAIL;
    const { half } = lantern.glass, roof = lantern.glass.top - LANTERN_SHAPE.cornice * half, up = (roof - foot) / (LANTERN_SHAPE.dome * half);
    const dome = lantern.x - LANTERN_SHAPE.domeWide * half * Math.sqrt(Math.max(0, 1 - Math.max(0, up) ** 2));
    expect(right).toBeLessThan(dome);
  });

  it('the sheet is as long as the most players a device keeps, however many are written on it', () => {
    const short = mainMenuLayout({ ...SCREEN, players: 1, canAdd: true, piano: true });
    const long = mainMenuLayout({ ...SCREEN, players: 6, canAdd: true, piano: true });
    expect(long.sheet).toEqual(short.sheet);
    const full = mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS, canAdd: false, piano: true });
    expect(rectBottom(full.players[MAX_PLAYERS - 1]!)).toBeLessThanOrEqual(rectBottom(short.sheet));
  });

  it('ft_1_26.AC1 the gear is in the top right corner as on every screen, the bare piano and the academic hat under it, off the sheet, and they stay put whatever the number of players', () => {
    const first = mainMenuLayout({ ...SCREEN, players: 0, canAdd: true, piano: true });
    const corners = frameCorners(SCREEN.width, { help: true });
    expect(first.gear).toEqual(corners.settings);
    for (const n of [0, 1, 4, MAX_PLAYERS - 1]) {
      const { piano, hat, gear, title, sheet, players, add } = mainMenuLayout({ ...SCREEN, players: n, canAdd: true, piano: true });
      expect({ piano, hat, gear }).toEqual({ piano: first.piano, hat: first.hat, gear: first.gear });
      const things = [gear, piano!, hat];
      things.forEach((thing, i) => {
        expect(inside(thing, { x: 0, y: 0, w: SCREEN.width, h: SCREEN.height })).toBe(true);
        for (const other of [...things.slice(i + 1), title, sheet, corners.help!, corners.report, ...players, add!]) if (other !== thing) expect(overlap(thing, other)).toBe(false);
      });
    }
    const bare = mainMenuLayout({ ...SCREEN, players: 2, canAdd: true, piano: false });
    expect(bare.piano).toBeNull();
    expect({ hat: bare.hat, gear: bare.gear }).toEqual({ hat: first.hat, gear: first.gear });
  });

  it('the piano and the hat stand in the open sky beside the lantern\'s roof', () => {
    const { piano, hat } = mainMenuLayout({ ...SCREEN, players: 1, canAdd: true, piano: true }), { lantern } = lanternPlan();
    const { half } = lantern.glass, roof = lantern.glass.top - LANTERN_SHAPE.cornice * half;
    for (const thing of [piano!, hat]) {
      const foot = rectBottom(thing) * ART_DETAIL, up = (roof - foot) / (LANTERN_SHAPE.dome * half);
      expect(foot).toBeLessThan(roof);
      expect(thing.x * ART_DETAIL).toBeGreaterThan(lantern.x + LANTERN_SHAPE.domeWide * half * Math.sqrt(Math.max(0, 1 - up ** 2)));
    }
  });

  it('every line lies on the sheet under its roll, and no two overlap', () => {
    const { players, add, sheet } = mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS - 1, canAdd: true, piano: true });
    const all = [...players, add!];
    const page: Rect = { x: sheet.x + 2, y: sheet.y + MAIN_MENU.roll, w: sheet.w - 4, h: sheet.h - MAIN_MENU.roll };
    for (const r of all) expect(inside(r, page)).toBe(true);
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) expect(overlap(all[i]!, all[k]!)).toBe(false);
  });

  it('the sheet hangs on the left, clear of the lantern, with no board over it: its roll takes the room over its head', () => {
    const { sheet, players, picture } = mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS, canAdd: false, piano: true });
    const { lantern } = lanternPlan();
    expect(sheet.y).toBe(picture.y + MAIN_MENU.sheet.top);
    expect(players[0]!.y - sheet.y).toBe(MAIN_MENU.roll);
    // the open end of the scroll's roll and its shadow reach past the sheet's left: room for them on the picture
    expect(sheet.x).toBeGreaterThanOrEqual(picture.x + 24);
    // the curl at the scroll's foot reaches about 30 cells past the sheet's right: it stays clear of the lantern's ring
    expect(rectRight(sheet) + 30).toBeLessThan((lantern.x - lantern.ring) / ART_DETAIL);
  });

  it('on a wider or higher screen the picture stays in the middle and the sheet stays on it', () => {
    const wide = mainMenuLayout({ width: 400, height: 200, players: 2, canAdd: true, piano: true });
    expect(wide.picture).toEqual({ x: 40, y: 10, w: 320, h: 180 });
    expect(wide.sheet.x).toBe(40 + MAIN_MENU.sheet.left);
    expect(wide.sheet.y).toBe(10 + MAIN_MENU.sheet.top);
  });

  it('a screen too small, such as one not yet sized, still lays out and never throws', () => {
    const tiny = mainMenuLayout({ width: 1, height: 1, players: 2, canAdd: true, piano: true });
    expect(tiny.players[0]!.w).toBe(MAIN_MENU.line.w);
    expect(tiny.hat).toMatchObject(MAIN_MENU.tools.hat);
    expect(tiny.picture.y).toBe(0);
  });

  it('ft_1_07.AC16 the door that leaves the game is in the top left corner, where Back is on every screen, clear of the sheet and the pictures', () => {
    const { door, sheet, gear, hat } = mainMenuLayout({ ...SCREEN, players: MAX_PLAYERS, canAdd: false, piano: true });
    expect(door.y).toBeLessThanOrEqual(2);
    expect(door).toEqual(frameCorners(SCREEN.width).back);
    for (const other of [sheet, gear, hat]) expect(overlap(door, other)).toBe(false);
  });
});
