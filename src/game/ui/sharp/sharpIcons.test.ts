import { describe, expect, it } from 'vitest';
import { BAR_NUMBER_MODES } from '../../../core/layout/barNumbers';
import { inSharpFont } from '../../../core/text/sharpText';
import { recolor, type Bitmap } from '../pixel/bitmap';
import { iconNameOf } from '../pixel/iconId';
import { ICONS } from '../pixel/iconArt';
import { ACCIDENTAL_ICONS, signatureIcon } from '../pixel/lengthArt';
import { C } from '../pixel/palette';
import {
  ambienceSymbol, barNumbersSymbol, barsSymbol, beatLaneSymbol, chordLabelsSymbol, durationSymbol, effectsSymbol, fingersSymbol, followSymbol, keyLightsAfterSymbol,
  keyLightsSymbol, learnHandsSymbol, learnStepSymbol, linesSymbol, liveTempoSymbol, markersFromSymbol, markersSymbol, musicSymbol, namingSymbol, paceClickSymbol,
  scoreSymbol, staffGapSymbol,
} from '../pixel/settingArt';
import { TOOL_ICONS } from '../pixel/toolArt';
import { STAFF_FONT } from '../staff/staffFont';
import { SHARP_ICON_IDS, sharpIcon } from './sharpIcons';
import { iconColours, partBounds, shapeColours, sharpIconFont } from './shapes';

const VOLUMES = [0, 1, 2, 3] as const;
const MARKS = ['off', 'ghost', 'band', 'both'] as const;

/**
 * The pixel icons the screens of the application layer show today (settings, credits, the password screens, the circle of
 * fifths and their frame): each must have a sharp icon of its name. The settings' pictures with every choice.
 */
const SWITCHED: readonly Bitmap[] = [
  ICONS.quit, ICONS.settings, ICONS.admin, ICONS.freePlay, ICONS.ear,
  TOOL_ICONS.close, TOOL_ICONS.tick, TOOL_ICONS.pieces, TOOL_ICONS.learn, TOOL_ICONS.sound, TOOL_ICONS.more, TOOL_ICONS.save,
  ACCIDENTAL_ICONS.sharp, ACCIDENTAL_ICONS.flat, ACCIDENTAL_ICONS.natural,
  ...Array.from({ length: 15 }, (_, i) => signatureIcon(i - 7)),
  ...(['off', 'colour', 'number'] as const).map(scoreSymbol),
  ...(['short', 'wide'] as const).map(staffGapSymbol),
  ...([1, 2, 3, 4, 'all'] as const).map(linesSymbol),
  ...(['hidden', 1, 2, 3] as const).map(followSymbol),
  ...MARKS.flatMap((m) => [durationSymbol(m, 'RH'), durationSymbol(m, 'LH')]),
  ...([1, 2] as const).map(learnStepSymbol),
  ...[true, false].map(markersSymbol),
  ...[1, 2, 3, 4, 5].map(markersFromSymbol),
  ...[true, false].map(learnHandsSymbol),
  ...(['B', 'H'] as const).map(namingSymbol),
  ...(['off', 'top', 'all'] as const).map(fingersSymbol),
  ...(['notes', 'name', 'both'] as const).map(chordLabelsSymbol),
  ...BAR_NUMBER_MODES.map(barNumbersSymbol),
  ...[true, false].map(liveTempoSymbol),
  ...(['above', 'between', 'off'] as const).map(beatLaneSymbol),
  ...[true, false].map(paceClickSymbol),
  ...(['auto', 2, 4] as const).map(barsSymbol),
  ...[true, false].map(keyLightsSymbol),
  ...[0, 1, 2, 3].map(keyLightsAfterSymbol),
  ...VOLUMES.flatMap((v) => [effectsSymbol(v), musicSymbol(v), ambienceSymbol(v)]),
];

const nameOf = (bitmap: Bitmap): string => {
  const name = iconNameOf(bitmap);
  if (!name) throw new Error(`a ${bitmap.width} x ${bitmap.height} icon has no name`);
  return name.id;
};

describe('the sharp icons of the application layer (d338)', () => {
  it('every icon of a sharp screen is named, and its name has a sharp icon in the same box', () => {
    for (const bitmap of SWITCHED) {
      const id = nameOf(bitmap);
      const sharp = sharpIcon(id);
      expect(sharp, id).not.toBeNull();
      expect([sharp!.width, sharp!.height], id).toEqual([bitmap.width, bitmap.height]);
    }
  });

  it('the sharp set and the switched pixel icons cover the same names', () => {
    const pixel = new Set(SWITCHED.map(nameOf));
    expect([...pixel].sort()).toEqual([...SHARP_ICON_IDS].sort());
  });

  it('every sharp icon draws only in its pixel icon\'s colours, so a button tints both alike', () => {
    for (const bitmap of SWITCHED) {
      const id = nameOf(bitmap);
      const pixelColours = new Set(bitmap.pixels);
      for (const colour of shapeColours(sharpIcon(id)!)) expect(pixelColours.has(colour), `${id} colour ${colour}`).toBe(true);
    }
  });

  it('every part of a sharp icon stays inside its box', () => {
    for (const id of SHARP_ICON_IDS) {
      const icon = sharpIcon(id)!;
      expect(icon.parts.length, id).toBeGreaterThan(id === 'signature.0' ? -1 : 0);
      for (const part of icon.parts) {
        const b = partBounds(part);
        const slack = 0.05;
        expect(b.left, `${id} ${part.kind}`).toBeGreaterThanOrEqual(-slack);
        expect(b.top, `${id} ${part.kind}`).toBeGreaterThanOrEqual(-slack);
        expect(b.right, `${id} ${part.kind}`).toBeLessThanOrEqual(icon.width + slack);
        expect(b.bottom, `${id} ${part.kind}`).toBeLessThanOrEqual(icon.height + slack);
      }
    }
  });

  it('no two choices of a setting look alike', () => {
    const byFamily = new Map<string, string[]>();
    for (const id of SHARP_ICON_IDS.filter((i) => i.startsWith('setting.'))) {
      const family = id.slice(0, id.lastIndexOf('.'));
      byFamily.set(family, [...(byFamily.get(family) ?? []), JSON.stringify(sharpIcon(id)!.parts)]);
    }
    for (const [family, drawn] of byFamily) expect(new Set(drawn).size, family).toBe(drawn.length);
  });

  it('no computer font: an icon\'s letters and digits are in the shipped font, drawn by its name', () => {
    expect(sharpIconFont(5, 3)).toContain(STAFF_FONT);
    expect(sharpIconFont(5, 3).startsWith('bold ')).toBe(true);
    for (const id of SHARP_ICON_IDS) {
      for (const part of sharpIcon(id)!.parts) if (part.kind === 'text') for (const ch of part.text) expect(inSharpFont(ch), `${id} "${ch}"`).toBe(true);
    }
  });

  it('a name with no sharp icon has none: the button keeps its pixel icon', () => {
    expect(iconNameOf(TOOL_ICONS.wait)?.id).toBe('tool.wait');
    expect(sharpIcon('tool.wait')).toBeNull();
    expect(iconNameOf({ width: 1, height: 1, pixels: new Uint8Array(1) })).toBeUndefined();
  });
});

describe('the colours a button shows an icon in', () => {
  it('maps each colour of the icon to the colour it is shown in, the paper taken away', () => {
    const given = { pixels: new Uint8Array([C.cream, C.ink, C.blue, C.cream]) };
    const shown = { pixels: new Uint8Array([0, C.redDark, C.blue, 0]) };
    expect([...iconColours(given, shown)]).toEqual([[C.cream, 0], [C.ink, C.redDark], [C.blue, C.blue]]);
  });

  it('a recoloured copy keeps its icon\'s name, and the sharp icon is shown in the copy\'s colours', () => {
    const locked = recolor(ICONS.freePlay, { [C.white]: C.lock });
    const name = iconNameOf(locked)!;
    expect(name.id).toBe('icon.freePlay');
    // shown as given: white is now lock, ink stays ink
    const colours = iconColours(locked, locked, name.recolour);
    expect(colours.get(C.white)).toBe(C.lock);
    expect(colours.get(C.ink)).toBe(C.ink);
    // a copy of a copy carries both changes
    const twice = recolor(locked, { [C.lock]: C.gold });
    expect(iconNameOf(twice)!.recolour!.get(C.white)).toBe(C.gold);
  });
});
