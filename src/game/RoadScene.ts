import { roadLayout, ROAD_GATE, ROAD_NODE, type RoadLayout, type RoadLayoutNode } from '../core/layout/road';
import type { Medal } from '../core/curriculum/play';
import { ART_DETAIL } from '../core/layout/frame';
import { t } from '../core/text/strings';
import { ITEMS } from './adventure/scenesData';
import { contextOf } from './context';
import { loadRoad, type RoadData } from './road/roadData';
import { openRoadNode, openSuggested, openTest } from './road/openNode';
import { nodeName } from './road/nodeName';
import { startScene } from './scenes';
import { createBitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { PixelScene } from './ui/pixel/PixelScene';
import { bagPicture, bundlePicture } from './ui/pixel/prizeArt';
import { SharpImage } from './ui/sharp/SharpImage';
import { roadPicture, type RoadLook } from './ui/sharp/roadShapes';

export interface RoadSceneData {
  /** The plan to open at, by its index among the player's plans; the first when left out. */
  plan?: number;
  /** Opened from the piece's map: Back returns there, not to the room. */
  from?: 'pieceMap';
}


/** A done lesson's ring filled in its medal's colour (d139's colours, as the teacher's list). */
const MEDAL_COLOUR: Readonly<Record<Medal, number>> = { bronze: C.orange, silver: C.cream, gold: C.gold };
const DAY_MS = 86_400_000;

/**
 * The student's road full screen (ft_1_45, the application layer, d338): the plan drawn as nodes and links from its data
 * (`roadLayout`, `roadPicture`), every node a button that opens it (rule 4), the suggested one marked. No sentence on the
 * road (AC3): names only in tooltips. A long plan is paged with the arrows (rule 6) and several plans with the plan
 * buttons in the bar; Left and Right turn the page, Enter opens the suggested node, Esc goes back to the room, or to the piece's map it was opened from. A press on
 * a milestone shows its prize beside it, a press on a closed group the count it holds. Plain: TODO(painter, R3) in ft_1_45.
 */
export class RoadScene extends PixelScene {
  protected override sharpText = true;
  protected override keyboardNavigation = true;
  private roadData: RoadData | null = null;
  private plan = 0;
  private backTo: 'pieceMap' | 'profile' = 'profile';
  private page: number | undefined = undefined;
  /** The milestone whose prize is shown. */
  private shownPrize: string | null = null;

  constructor() {
    super('road');
  }

  init(data: RoadSceneData | undefined): void {
    this.plan = data?.plan ?? 0;
    this.backTo = data?.from ?? 'profile';
    this.page = undefined;
    this.roadData = null;
    this.shownPrize = null;
  }

  override create(): void {
    this.onWindowKey((event) => this.key(event));
    super.create();
    void loadRoad(contextOf(this)).then((data) => {
      if (!this.scene.isActive()) return;
      this.roadData = data;
      this.plan = Math.min(this.plan, Math.max(0, data.roads.length - 1));
      this.redraw();
    });
  }

  protected override back(): void {
    startScene(this, this.backTo);
  }

  /** The layout shown, for the tests. */
  get shown(): RoadLayout | null {
    const at = this.roadData?.roads[this.plan];
    return at ? roadLayout(at.plan, at.road, this.box(), this.page) : null;
  }

  private box(): { w: number; h: number } {
    return { w: this.px.width, h: this.mainRows - 14 };
  }

  protected draw(): void {
    this.sky();
    const roads = this.roadData?.roads ?? [];
    const at = roads[this.plan];
    if (at === undefined) return;
    const box = this.box();
    const layout = roadLayout(at.plan, at.road, box, this.page);
    this.page = layout.page;
    const look: RoadLook = { medal: this.medals(layout), daysLeft: this.daysLeft(at.due) };
    this.root.add(new SharpImage(this, 0, 0, roadPicture(layout, box.w, box.h, look), new Map(), this.root.scaleX));
    for (const node of layout.nodes) {
      const name = this.nameOf(node);
      this.button({ x: node.x, y: node.y, width: 2 * ROAD_NODE + 2, height: 2 * ROAD_NODE + 2, label: name, tooltip: name, picture: createBitmap(2 * ROAD_NODE + 2, 2 * ROAD_NODE + 2), onClick: () => this.open(node) });
      if (node.kind === 'milestone' && this.shownPrize === node.id) this.prize(node);
    }
    // a link's test is a gate on its line: a press opens the test (rule 4), whatever its state
    const tests = this.roadData?.roads[this.plan]?.road.tests ?? [];
    for (const link of layout.links) {
      if (link.test === undefined) continue;
      const a = layout.nodes.find((n) => n.id === link.from), b = layout.nodes.find((n) => n.id === link.to);
      const spec = tests.find((t) => t.from === link.from && t.to === link.to)?.test;
      if (!a || !b || spec === undefined) continue;
      const name = t('road.test');
      this.button({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width: ROAD_GATE, height: ROAD_GATE, label: name, tooltip: name, picture: createBitmap(ROAD_GATE, ROAD_GATE), onClick: () => openTest(this, spec) });
    }
    // the foot: the page arrows and, with several plans, a button a plan, numbered
    const foot = box.h + 6;
    const arrow = (x: number, glyph: string, to: number, key: 'lessons.previousPage' | 'lessons.nextPage') => {
      const mark = this.label(0, foot - 2, glyph, C.white);
      mark.centerAt(x);
      this.button({ x, y: foot, width: 16, height: 12, label: t(key), tooltip: t(key), keepCase: true, picture: createBitmap(16, 12), onClick: () => this.turnTo(to) }).attach(mark);
    };
    if (layout.page > 0) arrow(14, '<', layout.page - 1, 'lessons.previousPage');
    if (layout.page < layout.pages - 1) arrow(box.w - 14, '>', layout.page + 1, 'lessons.nextPage');
    if (roads.length > 1) {
      roads.forEach((_, i) => {
        const x = box.w / 2 + (i - (roads.length - 1) / 2) * 18;
        const number = this.label(0, foot - 2, String(i + 1), i === this.plan ? C.gold : C.white);
        number.centerAt(x);
        this.button({ x, y: foot, width: 16, height: 12, label: t('road.plan', { n: i + 1 }), tooltip: t('road.plan', { n: i + 1 }), keepCase: true, picture: createBitmap(16, 12), onClick: () => this.showPlan(i) }).attach(number);
      });
    }
  }

  /** A node's name, for its tooltip only: a closed group says its count, the rest as `nodeName`. */
  private nameOf(node: RoadLayoutNode): string {
    const plan = this.roadData?.roads[this.plan]?.plan;
    if (node.kind === 'group' && node.count) return t('road.group', { done: node.count.done, of: node.count.of });
    return plan ? nodeName(plan, node.id, contextOf(this).pieces, this.roadData?.ownLessons) : node.id;
  }

  private medals(layout: RoadLayout): Record<string, number> {
    const medals = this.roadData?.knowledge.medals ?? {};
    const out: Record<string, number> = {};
    for (const n of layout.nodes) {
      const medal = n.kind === 'lesson' && n.ref !== undefined ? medals[n.ref] : undefined;
      if (medal === 'bronze' || medal === 'silver' || medal === 'gold') out[n.id] = MEDAL_COLOUR[medal];
      // a done helper's seal: gold when it glows (every play clean), else silver (ft_1_55.AC9)
      const seal = n.kind === 'helper' ? this.roadData?.roads[this.plan]?.seals?.[n.id] : undefined;
      if (seal !== undefined) out[n.id] = seal === 'glowing' ? MEDAL_COLOUR.gold : MEDAL_COLOUR.silver;
    }
    return out;
  }

  private daysLeft(due: Readonly<Record<string, string>>): Record<string, number> {
    const today = Date.parse(`${this.roadData?.today ?? ''}T00:00:00Z`);
    return Object.fromEntries(Object.entries(due).map(([id, day]) => [id, Math.round((Date.parse(`${day}T00:00:00Z`) - today) / DAY_MS)]));
  }

  /** A milestone's prize, its picture beside the node, named in the milestone's tooltip. */
  private prize(node: RoadLayoutNode): void {
    const id = this.roadData?.roads[this.plan]?.plan.nodes.find((n) => n.id === node.id)?.prize;
    if (id === undefined) return;
    const picture = bagPicture(ITEMS.get(id)?.picture) ?? bundlePicture();
    this.fineImage((node.x + ROAD_NODE + 3) * ART_DETAIL, (node.y - ROAD_NODE) * ART_DETAIL, picture);
  }

  private open(node: RoadLayoutNode): void {
    if (node.kind === 'milestone') {
      this.shownPrize = this.shownPrize === node.id ? null : node.id;
      this.redraw();
      return;
    }
    // a piece on the road opens its stages on the piece map (d329, ft_1_62), the piece taken in hand; Back returns here
    if (node.kind === 'piece' && node.ref !== undefined && contextOf(this).pieces.find(node.ref) !== undefined) {
      const { profiles } = contextOf(this);
      void profiles.holdPiece(node.ref).then(() => { if (this.scene.isActive()) startScene(this, 'pieceMap', { from: 'road' }); });
      return;
    }
    openRoadNode(this, node, 'road', this.roadData?.roads[this.plan]?.plan);
  }

  private turnTo(page: number): void {
    this.page = page;
    this.redraw();
  }

  private showPlan(i: number): void {
    this.plan = i;
    this.page = undefined;
    this.shownPrize = null;
    this.redraw();
  }

  private key(event: KeyboardEvent): void {
    const layout = this.shown;
    if (layout === null) return;
    if (event.key === 'ArrowLeft' && layout.page > 0) this.turnTo(layout.page - 1);
    else if (event.key === 'ArrowRight' && layout.page < layout.pages - 1) this.turnTo(layout.page + 1);
    else if (event.key === 'Enter' && !event.repeat) {
      const at = this.roadData!.roads[this.plan]!;
      if (!openSuggested(this, at.road, 'road', at.plan)) return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
}
