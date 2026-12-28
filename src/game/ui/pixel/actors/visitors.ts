import { hallSpot, roomCamera, VISITOR_HEIGHT } from '../../../../core/layout/room';
import type { SkyPhase } from '../../../../core/sky/skyPhase';
import type { TemplateFeatures } from './features';
import { figureFrames, type FigureFrame } from './figure';

/**
 * The custom visitors who carry an errand list (ft_Y_17, d313): generic roles drawn for a kind of treat, never a real
 * person or a franchise character. Each is the template character (d142, d144) with a thing of its trade in the hand.
 * One waits in the hallway behind the room's open door (`hallSpot`), framed by the doorway: `hallwayFrames` is that
 * pose, the visitor turned into the room showing what it brings, at the room's size there.
 */
export const VISITOR_IDS = ['cinema-operator', 'ice-cream-seller'] as const;
export type VisitorId = (typeof VISITOR_IDS)[number];

export const VISITORS: Readonly<Record<VisitorId, TemplateFeatures>> = {
  // a projectionist: flat cap, waistcoat over a shirt, a film reel
  'cinema-operator': {
    skin: 'fair', hair: 'short', hairColour: 'ash', headwear: 'cap', beard: 'moustache', nose: 'long', top: 'vest', topColour: 'red',
    accentColour: 'cream', bottom: 'trousers', bottomColour: 'black', feet: 'shoes', feetColour: 'black', trimColour: 'red',
    held: 'reel', heldColour: 'grey', build: 'thin', height: 'tall',
  },
  // an ice cream seller: folded paper cap, white jacket with red trim, a cone of strawberry
  'ice-cream-seller': {
    skin: 'ruddy', hair: 'curly', hairColour: 'auburn', headwear: 'papercap', nose: 'button', face: 'lips', top: 'jacket', topColour: 'sail',
    accentColour: 'scarlet', bottom: 'trousers', bottomColour: 'navy', feet: 'shoes', feetColour: 'leather', trimColour: 'rose',
    held: 'cone', heldColour: 'gold', build: 'stout', belly: 'belly', height: 'short',
  },
};

/** A grown-up's height at size 1, in fine pixels (the template, d142). */
const GROWN_UP = 104;

/** The size a visitor is drawn at in the hallway: a grown-up's height (`VISITOR_HEIGHT`) at the picture's scale there. */
export function hallwayScale(): number {
  return (VISITOR_HEIGHT * hallSpot(roomCamera()).scale) / GROWN_UP;
}

/**
 * A visitor waiting in the hallway: the idle loop (or its talk while it speaks), its trade's thing held up, lit by the room's hour, turned to face
 * into the room (mirrored), so the thing it brings is held out past the doorway's jamb toward the student.
 */
export function hallwayFrames(id: VisitorId, hour: SkyPhase = 'day', scale = hallwayScale(), state: 'idle' | 'talk' = 'idle'): FigureFrame[] {
  return inHallway(VISITORS[id], hour, state, scale);
}

/** Anybody waiting in the hallway as a visitor does: the teacher too, by her actor's features (ft_1_27.AC2). */
export function inHallway(features: Readonly<Record<string, string>>, hour: SkyPhase, state: 'idle' | 'talk', scale = hallwayScale()): FigureFrame[] {
  return figureFrames(features, state, { scale, hour }).map(mirrored);
}

/** The frame turned left for right, about its anchor. */
function mirrored(f: FigureFrame): FigureFrame {
  const rgba = new Uint8Array(f.rgba.length);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) rgba.set(f.rgba.subarray((y * f.w + x) * 4, (y * f.w + x) * 4 + 4), (y * f.w + (f.w - 1 - x)) * 4);
  return { w: f.w, h: f.h, rgba, anchor: { x: f.w - 1 - f.anchor.x, y: f.anchor.y } };
}
