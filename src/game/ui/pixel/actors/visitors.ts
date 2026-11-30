import type { SkyPhase } from '../../../../core/sky/skyPhase';
import type { TemplateFeatures } from './features';
import { figureFrames, type FigureFrame } from './figure';

/**
 * The custom visitors who carry an errand list (ft_Y_17, d313): generic roles drawn for a kind of treat, never a real
 * person or a franchise character. Each is the template character (d142, d144) with a thing of its trade in the hand.
 * They stand in the room's doorway as the teacher does (d310): `doorwayFrames` is that pose, the visitor turned into the
 * room showing what it brings, at the doorway's size.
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

/**
 * The size a visitor is drawn at in the doorway: the teacher's place there is 68 fine pixels high (`TEACHER_BOX` in
 * ProfileDashboardScene.ts), and a grown-up is 104 at size 1. AX-3 provisional until the teacher's own figure is painted.
 */
export const DOORWAY_SCALE = 0.65;

/** A visitor in the doorway: the idle loop, its trade's thing held up, lit by the room's hour. */
export function doorwayFrames(id: VisitorId, hour: SkyPhase = 'day', scale = DOORWAY_SCALE): FigureFrame[] {
  return figureFrames(VISITORS[id], 'idle', { scale, hour });
}
