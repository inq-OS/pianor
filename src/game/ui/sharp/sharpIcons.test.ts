import { describe, expect, it } from 'vitest';
import { BAR_NUMBER_MODES } from '../../../core/layout/barNumbers';
import { NOTE_PALETTES } from '../../../core/layout/noteColours';
import { inSharpFont } from '../../../core/text/sharpText';
import { recolor, type Bitmap } from '../pixel/bitmap';
import { iconNameOf } from '../pixel/iconId';
import { ICONS } from '../pixel/iconArt';
import { LANE_ICONS } from '../pixel/laneArt';
import { ACCIDENTAL_ICONS, NOTE_ICONS, REST_ICONS, signatureIcon } from '../pixel/lengthArt';
import { C } from '../pixel/palette';
import {
  ambienceSymbol, barNumbersSymbol, barsSymbol, beatLaneSymbol, chordLabelsSymbol, durationSymbol, effectsSymbol, fingersSymbol, followSymbol, keyLightsAfterSymbol,
  keyLightsSymbol, learnHandsSymbol, learnStepSymbol, linesSymbol, liveTempoSymbol, markersFromSymbol, markersSymbol, musicSymbol, namingSymbol, paceClickSymbol,
  notePaletteSymbol, resumeSymbol, scoreSymbol, staffGapSymbol,
} from '../pixel/settingArt';
import { RHYTHM_ICONS } from '../pixel/rhythmArt';
import { SIGHT_ICONS } from '../pixel/sightArt';
import { barsAgainIcon, TOOL_ICONS, VALUE_GLYPH_IDS, valueIcon, type ToolIconId } from '../pixel/toolArt';
import { STAFF_FONT } from '../staff/staffFont';
import { ADMIN_ICONS } from './adminIcons';
import { BOOK_ICONS } from './bookIcons';
import { BUTTON_ICONS } from './buttonIcons';
import { EDITOR_ICONS } from './editorIcons';
import { ITEM_ICONS } from './itemShapes';
import { SHARP_ICON_IDS, sharpIcon } from './sharpIcons';
import { LEARN_HANDS } from '../../../core/learn/plan';
import { iconColours, partBounds, shapeColours, sharpIconFont } from './shapes';

const VOLUMES = [0, 1, 2, 3] as const;
const MARKS = ['off', 'ghost', 'band', 'both'] as const;

/** The button icons of the practice screen, its bubble and band, the score screens, the trainers and the learning (piece 3). */
const PRACTICE_TOOLS: readonly ToolIconId[] = [
  'wait', 'tempo', 'tempoFirstNote', 'follow', 'autoReset', 'repeat', 'click', 'section', 'sectionShort', 'noteNames', 'noteNamesOn', 'helpFull', 'helpSoft', 'helpFaint', 'fingers',
  'listenRepeat', 'steps', 'statsPane', 'bookOpen', 'songs', 'handRight', 'handLeft', 'handsBoth', 'handsPair', 'triad', 'scale', 'play', 'stop', 'staff',
  'gapShort', 'gapWide', 'barNumbers', 'scoreColour', 'scoreNumber', 'markers', 'keyLight', 'keyLightOn', 'analyse', 'speed', 'wobble', 'spread', 'trash',
  'slower', 'faster', 'pageDown', 'pageUp', 'focus', 'focusOut', 'orderDeadline', 'link', 'learnGraph', 'drill',
  'guitar', 'band', 'bandFollows', 'bandChords', 'pianoKeys', 'swing', 'feelHeld', 'feelTurns', 'feelBroken', 'feelPompe', 'feelWalk', 'feelStyle', 'trade', 'saxophone', 'halves', 'chordLine', 'volume1', 'volume2', 'volume3', 'volume4', 'volume5',
  'softer1', 'softer2', 'softer3', 'softer4', 'softer5', 'louder1', 'louder2', 'louder3', 'louder4', 'louder5',
];
/** The practice bubble's settings that show their value under their picture (`valueIcon`). */
const VALUED: readonly ToolIconId[] = ['handsPair', 'staff', 'barNumbers', 'scoreNumber', 'follow', 'steps', 'markers', 'speed', 'click', 'insertBars', 'clickSound'];

/**
 * The pixel icons the screens of the application layer show today (settings, credits, the password screens, the circle of
 * fifths and their frame; practice, the score screens, the trainers and the learning): each must have a sharp icon of its
 * name. The settings' pictures with every choice.
 */
const SWITCHED: readonly Bitmap[] = [
  ICONS.quit, ICONS.back, ICONS.map, ICONS.settings, ICONS.admin, ICONS.freePlay, ICONS.ear,
  TOOL_ICONS.close, TOOL_ICONS.tick, TOOL_ICONS.pieces, TOOL_ICONS.learn, TOOL_ICONS.sound, TOOL_ICONS.more, TOOL_ICONS.save,
  ACCIDENTAL_ICONS.sharp, ACCIDENTAL_ICONS.flat, ACCIDENTAL_ICONS.natural,
  ...Array.from({ length: 15 }, (_, i) => signatureIcon(i - 7)),
  ...(['off', 'colour', 'number'] as const).map(scoreSymbol),
  ...NOTE_PALETTES.map(notePaletteSymbol), ...NOTE_PALETTES.map((palette) => TOOL_ICONS[`notes.${palette}`]),
  ...(['short', 'wide'] as const).map(staffGapSymbol),
  ...([1, 2, 3, 4, 'all'] as const).map(linesSymbol),
  ...(['hidden', 1, 2, 3] as const).map(followSymbol),
  ...MARKS.flatMap((m) => [durationSymbol(m, 'RH'), durationSymbol(m, 'LH')]),
  ...([1, 2] as const).map(learnStepSymbol),
  ...[true, false].map(markersSymbol),
  ...[1, 2, 3, 4, 5].map(markersFromSymbol),
  ...LEARN_HANDS.map(learnHandsSymbol),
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
  ...PRACTICE_TOOLS.map((id) => TOOL_ICONS[id]),
  ...VALUED.flatMap((id) => VALUE_GLYPH_IDS.map((value) => valueIcon(TOOL_ICONS[id], value))),
  ...Object.values(SIGHT_ICONS), ...Object.values(RHYTHM_ICONS), ...Object.values(LANE_ICONS), ...Object.values(NOTE_ICONS), ...Object.values(REST_ICONS),
  resumeSymbol('continue'), resumeSymbol('over'),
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
    // the admin set, the book's, the button icons, the piece maker's and its items (their own files and tests) add the rest
    expect([...pixel].sort()).toEqual(SHARP_ICON_IDS.filter((id) => !(id in ADMIN_ICONS) && !(id in EDITOR_ICONS) && !(id in ITEM_ICONS) && !(id in BOOK_ICONS) && !(id in BUTTON_ICONS)).sort());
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
    expect(iconNameOf(TOOL_ICONS.ribbon)?.id).toBe('tool.ribbon');
    expect(sharpIcon('tool.ribbon')).toBeNull();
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

describe('the picture of the bars marked last (core_03.AC8)', () => {
  it('writes the bars\' numbers under the loop, inside its box however long they are', () => {
    for (const bars of ['0', '7', '2-3', '12-16', '100-104']) {
      const bitmap = barsAgainIcon(bars);
      const sharp = sharpIcon(iconNameOf(bitmap)!.id)!;
      expect(sharp.parts.at(-1), bars).toMatchObject({ kind: 'text', text: bars });
      expect([sharp.width, sharp.height]).toEqual([bitmap.width, bitmap.height]);
      for (const part of sharp.parts) {
        const b = partBounds(part);
        expect(b.left, bars).toBeGreaterThanOrEqual(0);
        expect(b.right, bars).toBeLessThanOrEqual(sharp.width);
        expect(b.bottom, bars).toBeLessThanOrEqual(sharp.height);
      }
    }
  });
});
