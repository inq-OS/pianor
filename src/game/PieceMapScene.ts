import type { Gate } from '../core/learn/pieceMap';
import { barPips, mapLayout, type MapLayout } from '../core/layout/pieceMap';
import { rectCentre } from '../core/layout/rect';
import { clipToWidth } from '../core/text/clip';
import { pieceTitle } from '../core/text/pieceTitle';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { gatesOf, LAYER_NAME, openLayer, readPieceInHand, type HeldPiece } from './pieceMap/pieceInHand';
import { clefPrize, signaturePrize } from './practice/rewardNotes';
import { startScene } from './scenes';
import { createBitmap } from './ui/pixel/bitmap';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { SharpImage } from './ui/sharp/SharpImage';
import { MEDAL_FILL, PAPER, pieceMapPicture } from './ui/sharp/pieceMapShapes';
import { ellipse } from './ui/sharp/shapes';

/** The piece map takes no data: it always shows the active player's piece in hand (ft_1_62 rule 1). */
export interface PieceMapData {
  /** Opened from the student's road: Back returns there, not to the room. */
  from?: 'road';
}

/** A gate's numbers as the map writes them (rule 4): bars of the piece's bars, the student's own tempo, a Pulse spread (ft_1_64). */
export function gateNumbers(gate: Pick<Gate, 'numbers'>): string[] {
  return gate.numbers.map((n) => (n.kind === 'bars' ? `${n.done}/${n.of}` : n.kind === 'tempo' ? `♩${n.bpm}` : `±${n.percent}%`));
}

/**
 * The piece's map, pulled out over the room (ft_1_62 rule 6; the application layer, d338): the piece's title, the prize row,
 * the gates on their path with their numbers, and the swap. A gate opens its layer for the piece, and Back from it returns
 * here (rule 7); Back here rolls the map up into the room. Plain shapes from `pieceMapShapes`: the pull-out, the paper and
 * the gates are TODO(painter, R2) in ft_1_62. With no piece in hand it opens the piece book for one at once.
 */
export class PieceMapScene extends PixelScene {
  protected override sharpText = true;
  protected override keyboardNavigation = true;
  private held: HeldPiece | null = null;
  private read = false;
  private backTo: 'road' | 'profile' = 'profile';
  /** The gates drawn, for the tests. */
  gatesShown: Gate[] = [];

  constructor() {
    super('pieceMap');
  }

  init(data?: PieceMapData): void {
    this.backTo = data?.from === 'road' ? 'road' : 'profile';
    this.held = null;
    this.read = false;
    this.gatesShown = [];
  }

  override create(): void {
    super.create();
    void readPieceInHand(contextOf(this)).then((held) => {
      if (!this.scene.isActive()) return;
      this.held = held;
      this.read = true;
      if (!held) startScene(this, 'menu', { forKiur: 'hand' });
      else this.redraw();
    });
  }

  protected override back(): void {
    startScene(this, this.backTo);
  }

  /** The layout shown, for the tests. */
  get shown(): MapLayout {
    return mapLayout({ w: this.px.width, h: this.mainRows }, this.cornerStrip.rows, this.titleX(8), this.gatesShown.length);
  }

  protected draw(): void {
    this.sky();
    const held = this.held;
    if (!this.read || !held) return;
    const context = contextOf(this);
    const gates = gatesOf(context, held.chart);
    this.gatesShown = gates;
    const { width } = this.px;
    const layout = mapLayout({ w: width, h: this.mainRows }, this.cornerStrip.rows, this.titleX(8), gates.length);
    this.root.add(new SharpImage(this, 0, 0, pieceMapPicture(layout, gates, width, this.mainRows), new Map(), this.root.scaleX));
    this.label(layout.title.x, layout.title.y, clipToWidth(pieceTitle(held.chart), layout.title.w, (text) => this.textWidth(text)), PAPER.ink, { shadow: false }).setName('pieceMapTitle');
    gates.forEach((gate, i) => {
      const place = layout.gates[i];
      if (!place) return;
      const name = t(LAYER_NAME[gate.layer]);
      this.button({ ...rectCentre(place.gate), label: name, tooltip: name, picture: createBitmap(place.gate.w, place.gate.h), onClick: () => openLayer(this, gate.layer, held.chart.id, 'pieceMap') });
      const under = place.under;
      this.label(0, under.y, name, PAPER.ink, { shadow: false }).centerAt(under.x + under.w / 2);
      // the bars as pips (a short piece), then the other numbers written
      const bars = gate.numbers.find((n) => n.kind === 'bars');
      const pips = bars ? barPips(bars.done, bars.of, { x: 0, y: 0, w: under.w }) : null;
      let y = under.y + 10;
      if (pips) {
        const h = Math.ceil(Math.max(...pips.map((p) => p.cy + p.r)) + 1);
        const parts = pips.map((p) => ellipse(p.cx, p.cy, p.r, p.r, p.filled ? { fill: PAPER.path } : { stroke: PAPER.path, width: 0.6 }));
        this.root.add(new SharpImage(this, under.x, y + 1, { width: under.w, height: h, parts }, new Map(), this.root.scaleX).setName(`pips:${gate.layer}`));
        y += h + 2;
      }
      gateNumbers({ numbers: pips ? gate.numbers.filter((n) => n.kind !== 'bars') : gate.numbers }).forEach((line, k) => this.label(0, y + k * 9, line, PAPER.path, { shadow: false }).centerAt(under.x + under.w / 2));
      this.prize(gate, layout.prizes[i]);
    });
    const swap = t('pieceMap.swap');
    this.button({ ...rectCentre(layout.swap), label: swap, tooltip: swap, icon: TOOL_ICONS.pieces, iconOnly: true, onClick: () => startScene(this, 'menu', { forKiur: 'hand' }) });
  }

  /** A gate's prize in its place in the row: the clef for Notes (as the book's), the time signature for Pulse, a disc in the medal for the prizes to come. */
  private prize(gate: Gate, place: MapLayout['prizes'][number] | undefined): void {
    if (!place) return;
    // the clef as the book shows it: in its medal once won, its faint outline before
    if (gate.prize === 'clef') {
      const clef = clefPrize(gate.medal);
      this.root.add(new PixelImage(this, place.x + Math.floor((place.w - clef.width) / 2), place.y + Math.floor((place.h - clef.height) / 2), clef).setName(`prize:${gate.layer}`));
      return;
    }
    // the piece's own time signature for Pulse (ft_1_64 rule 9), as the clef: its medal once won, its outline before
    const meter = this.held?.chart.meterMap[0];
    if (gate.prize === 'timeSignature' && meter) {
      const sig = signaturePrize(meter.num, meter.den, gate.medal);
      this.root.add(new PixelImage(this, place.x + Math.floor((place.w - sig.width) / 2), place.y + Math.floor((place.h - sig.height) / 2), sig).setName(`prize:${gate.layer}`));
      return;
    }
    if (gate.medal === null) return;
    // TODO(painter, R2) in ft_1_62: each later layer's own prize symbol
    const disc = { width: place.w, height: place.h, parts: [ellipse(place.w / 2, place.h / 2, place.w / 2 - 0.5, place.h / 2 - 0.5, { fill: MEDAL_FILL[gate.medal], stroke: PAPER.ink, width: 1 })] };
    this.root.add(new SharpImage(this, place.x, place.y, disc, new Map(), this.root.scaleX).setName(`prize:${gate.layer}`));
  }
}
