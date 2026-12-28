import { BAR_NUMBER_MODES } from '../../../core/layout/barNumbers';
import { NOTE_PALETTES } from '../../../core/layout/noteColours';
import { ADMIN_ICONS } from './adminIcons';
import { BOOK_ICONS, bookPicture } from './bookIcons';
import { BUTTON_ICONS } from './buttonIcons';
import { EDITOR_ICONS } from './editorIcons';
import { ICON_SHAPES } from './iconShapes';
import { ITEM_ICONS, itemSignCut } from './itemShapes';
import { PRACTICE_ICON_SHAPES, barsAgainPicture } from './practiceIcons';
import { TRAINER_ICON_SHAPES } from './trainerIcons';
import {
  accidentalShape, ambienceShape, barNumbersShape, barsShape, beatLaneShape, chordLabelsShape, durationShape, effectsShape, fingersShape, followShape, keyLightsAfterShape,
  keyLightsShape, learnHandsShape, learnStepShape, linesShape, liveTempoShape, markersFromShape, markersShape, musicShape, namingShape, notePaletteShape, paceClickShape, scoreShape,
  signatureShape, staffGapShape,
} from './settingShapes';
import { LEARN_HANDS } from '../../../core/learn/plan';
import type { SharpIcon } from './shapes';

/**
 * Every sharp icon by the name of the pixel icon it replaces (`ui/pixel/iconId.ts`): the button icons, the settings'
 * pictures with each choice (`setting.<setting>.<choice>`, as `settingArt.ts` names them), the signs and the key signatures.
 * A name with no sharp icon here keeps its pixel icon on a sharp screen. AX-3 provisional: the icons of the screens already
 * sharp (settings, credits, the password screens, the circle of fifths) are drawn first, the rest screen by screen as each
 * switches.
 */
const family = <T>(name: string, values: readonly T[], shape: (value: T) => SharpIcon): [string, () => SharpIcon][] => values.map((value) => [`setting.${name}.${String(value)}`, () => shape(value)]);

const VOLUMES = [0, 1, 2, 3] as const;
const MARKS = ['off', 'ghost', 'band', 'both'] as const;

const SHAPES: ReadonlyMap<string, () => SharpIcon> = new Map<string, () => SharpIcon>([
  ...Object.entries(ICON_SHAPES),
  ...Object.entries({ ...PRACTICE_ICON_SHAPES, ...TRAINER_ICON_SHAPES, ...ADMIN_ICONS }),
  ...Object.entries({ ...EDITOR_ICONS, ...ITEM_ICONS, ...BOOK_ICONS, ...BUTTON_ICONS }),
  ...family('score', ['off', 'colour', 'number'] as const, scoreShape),
  ...family('noteColours', NOTE_PALETTES, notePaletteShape),
  ...family('staffGap', ['short', 'wide'] as const, staffGapShape),
  ...family('lines', [1, 2, 3, 4, 'all'] as const, linesShape),
  ...family('follow', ['hidden', 1, 2, 3] as const, followShape),
  ...family('duration.RH', MARKS, (mark) => durationShape(mark, 'RH')),
  ...family('duration.LH', MARKS, (mark) => durationShape(mark, 'LH')),
  ...family('learnStep', [1, 2] as const, learnStepShape),
  ...family('markers', [true, false], markersShape),
  ...family('markersFrom', [1, 2, 3, 4, 5], markersFromShape),
  ...family('learnHands', LEARN_HANDS, learnHandsShape),
  ...family('naming', ['B', 'H'] as const, namingShape),
  ...family('fingers', ['off', 'top', 'all'] as const, fingersShape),
  ...family('chordLabels', ['notes', 'name', 'both'] as const, chordLabelsShape),
  ...family('barNumbers', BAR_NUMBER_MODES, barNumbersShape),
  ...family('liveTempo', [true, false], liveTempoShape),
  ...family('beatLane', ['above', 'between', 'off'] as const, beatLaneShape),
  ...family('paceClick', [true, false], paceClickShape),
  ...family('bars', ['auto', 2, 4] as const, barsShape),
  ...family('keyLights', [true, false], keyLightsShape),
  ...family('keyLightsAfter', [0, 1, 2, 3], keyLightsAfterShape),
  ...family('effects', VOLUMES, effectsShape),
  ...family('music', VOLUMES, musicShape),
  ...family('ambience', VOLUMES, ambienceShape),
  ...(['sharp', 'flat', 'natural'] as const).map((kind): [string, () => SharpIcon] => [`accidental.${kind}`, () => accidentalShape(kind)]),
  ...Array.from({ length: 15 }, (_, i): [string, () => SharpIcon] => [`signature.${i - 7}`, () => signatureShape(i - 7)]),
]);

/** The names that have a sharp icon. */
export const SHARP_ICON_IDS: readonly string[] = [...SHAPES.keys()];

const made = new Map<string, SharpIcon>();

/** The sharp icon named `id`, or null where the icon is still only pixel art. An item's sign cut (`itemSignCut`) and the book's sized pictures (`bookPicture`) are made for their box, the bars marked last (`barsAgainPicture`) for their numbers. */
export function sharpIcon(id: string): SharpIcon | null {
  const cached = made.get(id);
  if (cached) return cached;
  const shape = SHAPES.get(id)?.() ?? itemSignCut(id) ?? bookPicture(id) ?? barsAgainPicture(id);
  if (!shape) return null;
  made.set(id, shape);
  return shape;
}
