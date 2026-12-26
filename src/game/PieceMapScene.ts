import { builtLayers, stageLayers, type Gate, type SideQuest } from '../core/learn/pieceMap';
import { barMeter, barPips, pinPlace, questPlace, ROOM_MAP, roomMapLayout, roomMapPaper, stagesAhead, tuckedLayout, type MapLayout, type TuckedLayout } from '../core/layout/pieceMap';
import type { SkyPhase } from '../core/sky/skyPhase';
import { RoomPictureScene } from './room/RoomPictureScene';
import { roomLeft } from './room/roomShown';
import { angleOnTable, drawnBox, offTable, onTable, paperOnTable, tableOf, type Table } from '../core/layout/table';
import { LINE_HEIGHT } from './ui/pixel/font';
import { iconOnTable } from './ui/sharp/tableParts';
import { ART_DETAIL } from '../core/layout/frame';
import { around, rectCentre, type Rect } from '../core/layout/rect';
import { clipToWidth } from '../core/text/clip';
import { pieceTitle } from '../core/text/pieceTitle';
import { timesMark } from '../core/text/marks';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { gatesOf, LAYER_NAME, openLayer, pressGate, questsOf } from './pieceMap/pieceInHand';
import { readHand, readOtherWeekPiece, type HeldPiece } from './pieceMap/hand';
import { loadRoad } from './road/roadData';
import { startScene, type SceneKey } from './scenes';
import type { Chart } from '../core/chart';
import { HAT, hatPicture } from './ui/pixel/menuArt';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { motionAllowed } from './motion';
import { PixelImage } from './ui/pixel/PixelObjects';
import { totemFoot, type StagePrize } from './ui/pixel/paint/mapStages';
import type { StageOnMap } from './ui/pixel/paint/mapPaper';
import type { LegendMark } from './ui/pixel/paint/mapDecor';
import { INKS } from './ui/lettering/lettering';
import { fitLettering, letteringWidth } from './ui/lettering/fit';
import { paintCounter, paintTrinket, THING_QUESTS, thingsPalette } from './ui/pixel/paint/mapThings';
import { paintPushpin, pushpinPalette } from './ui/pixel/paint/pushpin';
import { spotStageOf } from '../core/learn/spots';
import { paintTotem, totemPalette } from './ui/pixel/paint/totem';
import type { SceneText } from './ui/pixel/SharpText';
import { SharpImage } from './ui/sharp/SharpImage';
import { dayLeaf, PAPER } from './ui/sharp/pieceMapShapes';
import { ellipse, loop, pt, rect } from './ui/sharp/shapes';

/** The Learn layers not built yet that the road shows: each a stage sketched in as an empty circle after the built ones, `ROOM_MAP.stages` in all (ft_1_62 rule 6). */
const AHEAD = stagesAhead(builtLayers().length, stageLayers().length);
/** The title's lettering on the map (d321's front set), in layout cells: its small letters' height, the least it is cut down to, its baseline under the title's top. */
const TITLE = { xHeight: 5.5, least: 4, baseline: ROOM_MAP.title.baseline } as const;
/** Which prize a layer's stage shows on the map: Notes the clef, Pulse the beacon, Tempo its metronome mark (ft_1_35 rule 13), a layer with no prize drawn yet a disc (Performance's final barline until slice 3 of ft_1_67). */
const STAGE_PRIZE: Record<NonNullable<Gate['prize']> | 'none', StagePrize> = { clef: 'clef', timeSignature: 'beacon', metronomeMark: 'mark', finalBarline: 'barline', eye: 'disc', touch: 'disc', ear: 'disc', mend: 'disc', none: 'disc' };

/** A stage's look on the map (the maintainer's call): an empty circle not reached, the prize's outline worked on, painted once won. */
export function stageOnMap(gate: Gate | undefined, at: { x: number; y: number }): StageOnMap {
  if (!gate) return { ...at, look: 'circle', prize: 'disc', totem: false, ahead: true };
  const look = gate.medal !== null ? 'won' : gate.next || gate.state === 'started' ? 'outline' : 'circle';
  return { ...at, look, prize: STAGE_PRIZE[gate.prize ?? 'none'], medal: gate.medal, totem: gate.next };
}
/**
 * How the tucked map swings open into the big one (ft_1_62 rule 6): from the tucked sheet's corner on the screen, turned
 * `angle` radians from the big sheet's way (its top edge's, against the tucked one's right edge, the same edge), to the big
 * sheet's corner, square.
 */
export function tuckedSwing(table: Table, flat: Rect, tucked: TuckedLayout): { from: { x: number; y: number }; to: { x: number; y: number }; angle: number } {
  const to = onTable(table, flat.x, flat.y), from = onTable(tucked.table, tucked.flat.x, tucked.flat.y);
  const big = onTable(table, flat.x + SWING_EDGE, flat.y), small = onTable(tucked.table, tucked.flat.x + SWING_EDGE, tucked.flat.y);
  const angle = Math.atan2(small.y - from.y, small.x - from.x) - Math.atan2(big.y - to.y, big.x - to.x);
  return { from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, angle };
}
/** One of the sheet's two images (the paper, its shadow) turned about the curled corner: where that corner lies with the map open, and with it tucked. */
interface SwungImage {
  readonly image: PixelImage;
  readonly open: { x: number; y: number };
  readonly shut: { x: number; y: number };
}
/** How far along the top edge the swing's angle is read, in flat cells. */
const SWING_EDGE = 30;
/** How long the map takes to swing open from where it lay tucked, in milliseconds. */
const PULL_MS = 420;
/** How long it takes to swing shut again on Back: quicker, the student is leaving. */
const ROLL_MS = 300;
/** How far round the legend's box its cartouche runs (flat cells: `CARTOUCHE` and a little more), the terrain kept off. */
const LEGEND_ROOM = { side: 33, foot: 27 } as const;

/** The legend's row of the student's road: an empty one between it and the swap, so the two marks are not read as one. */
const ROAD_ROW = 2;

/** The piece map takes no data: it always shows the active player's piece in hand (ft_1_62 rule 1). */
export interface PieceMapData {
  /** Opened from the student's road: Back returns there, not to the room. */
  from?: 'road';
}

/** A gate's numbers as the map writes them (rule 4): bars of the piece's bars, the student's own tempo, a Pulse spread (ft_1_64), a side quest's count (ft_1_68). */
export function gateNumbers(gate: Pick<Gate, 'numbers'>): string[] {
  return gate.numbers.map((n) => (n.kind === 'bars' || n.kind === 'days' || n.kind === 'count' ? `${n.done}/${n.of}` : n.kind === 'tempo' || n.kind === 'passTempo' ? `♩${n.bpm}` : `±${n.percent}%`));
}

/**
 * The piece's map, pulled out over the room (ft_1_62 rule 6): the room's one map drawn up from the room's foot over its lower
 * middle, a torn paper (the adventure layer, `paint/mapPaper.ts`) with the piece's title, the prize row, the gates on their
 * path with their numbers, and the swap written on it in the application look (d338). A gate opens its layer for the piece,
 * and Back from it returns here (rule 7); Back here rolls the map up into the room. The room lives on under it
 * (`RoomPictureScene`), only its things are not pressed. With no piece in hand it opens the
 * piece book for one at once.
 */
export class PieceMapScene extends RoomPictureScene {
  protected override sharpText = true;
  protected override keyboardNavigation = true;
  private held: HeldPiece | null = null;
  private read = false;
  /** The teacher's week piece while another is in hand: its hat stands by the swap; null with none. */
  private week: Chart | null = null;
  /** The student has a road (ft_1_45): the legend's lower rows open it. */
  private hasRoad = false;
  /** Whether the map has been drawn up from the room's foot this visit: it is drawn up once, then stays open. */
  private pulled = false;
  /** The map as drawn and how it swings, to roll it up on Back; null until it is drawn. */
  private swung: { readonly sheet: readonly SwungImage[]; readonly written: readonly Phaser.GameObjects.GameObject[]; readonly angle: number } | null = null;
  /** The map is swinging shut: the room opens once it lies tucked. */
  private rolling = false;
  /** The hour the room under the map is painted for: the map's paper takes the room's light. */
  protected phase: SkyPhase = 'day';
  private backTo: 'road' | 'profile' = 'profile';
  /** The gates drawn, for the tests. */
  gatesShown: readonly Gate[] = [];
  /** The side quests drawn beside their stages (ft_1_68 rule 1), for the tests. */
  questsShown: SideQuest[] = [];
  /** The stages inked on the paper, in their looks, for the tests. */
  stagesShown: StageOnMap[] = [];
  private readonly stageNames = new Map<string, SceneText>();

  constructor(key: SceneKey = 'pieceMap') {
    super(key);
  }

  init(data?: PieceMapData): void {
    this.backTo = data?.from === 'road' ? 'road' : 'profile';
    this.held = null;
    this.week = null;
    this.hasRoad = false;
    this.read = false;
    this.pulled = false;
    this.swung = null;
    this.rolling = false;
    this.gatesShown = [];
    this.questsShown = [];
  }

  override create(): void {
    super.create();
    this.readMap();
  }

  /** Reads what lies on the map, and draws it once read. */
  protected readMap(): void {
    void readHand(contextOf(this)).then(({ held }) => {
      if (!this.scene.isActive()) return;
      this.held = held;
      this.read = true;
      if (!held) startScene(this, 'menu', { forKiur: 'hand' });
      else {
        this.redraw();
        void loadRoad(contextOf(this)).then(({ roads }) => {
          this.hasRoad = roads.length > 0;
          if (this.hasRoad && this.scene.isActive()) this.redraw();
        }).catch(() => undefined);
        void readOtherWeekPiece(contextOf(this), held).then((week) => {
          this.week = week;
          if (week && this.scene.isActive()) this.redraw();
        });
      }
    });
  }

  /** Rolls the map up into the room (rule 6), then opens it; the road, a screen of its own, opens at once. */
  /** A stage's name under it belongs to its light. */
  override helpAreas(): ReturnType<RoomPictureScene['helpAreas']> {
    return { ...super.helpAreas(), ...Object.fromEntries([...this.stageNames].map(([layer, name]) => [layer, name.getBounds()])) };
  }

  protected override back(): void {
    if (this.rolling) return;
    if (this.backTo !== 'profile' || !this.swung || !motionAllowed()) {
      startScene(this, this.backTo);
      return;
    }
    this.rolling = true;
    this.rollUp(this.swung, () => startScene(this, this.backTo));
  }

  /** The layout shown, for the tests: the flat plan of the map, before it is laid on the table. */
  get shown(): MapLayout {
    return roomMapLayout(roomMapPaper({ w: this.px.width, h: this.mainRows }), this.gatesShown.length, AHEAD, this.px.width);
  }

  protected draw(): void {
    this.sky();
    // the living room as the student left it, living on under the map (AC10)
    if (!this.paintRoom(roomLeft(contextOf(this).profiles.profile.id))) return;
    this.phase = this.look?.phase ?? 'day';
    const held = this.held;
    // drawn anew while it swings shut (a changed window): only the room, which opens in a moment
    this.swung = null;
    if (!this.read || !held || this.rolling) return;
    const context = contextOf(this);
    this.drawMap(held.chart, gatesOf(context, held.chart), questsOf(context, held.chart), context.profiles.practiceDaysFor(held.chart.id), true);
  }

  /** The map of `chart` with its `gates`, side quests and the `days` it was practised; not `live`, it is only looked at (rule 9): no legend, nothing to press, and it lies open at once. */
  protected drawMap(chart: Chart, gates: readonly Gate[], pieceQuests: readonly SideQuest[], days: number, live: boolean): void {
    this.gatesShown = gates;
    const screen = { w: this.px.width, h: this.mainRows };
    // the map lies flat over the room's lower middle, as on a table (the maintainer's call): what is on it goes through the table
    const flat = roomMapPaper(screen), table = tableOf(flat), paper = paperOnTable(flat);
    const layout = roomMapLayout(flat, gates.length, AHEAD, this.px.width);
    // the stages are inked on the paper, each showing its prize in its state, the player's totem beside the next (look A);
    // the layers not built yet follow as empty circles, never pressed (the maintainer's call)
    const stages = layout.gates.map((g, i) => stageOnMap(gates[i], { x: g.gate.x + g.gate.w / 2, y: g.gate.y + g.gate.h / 2 }));
    // the side quests off the path beside their stages, the mark and its count (ft_1_68 rule 1); each stage's quests side by side
    const besides = new Map<string, number>();
    const quests = pieceQuests.flatMap((quest) => {
      const i = gates.findIndex((g) => g.layer === quest.beside), stage = layout.gates[i];
      if (!stage) return [];
      const k = besides.get(quest.beside) ?? 0;
      besides.set(quest.beside, k + 1);
      return [{ quest, place: questPlace(stage, i % 2 === 0, k) }];
    });
    this.questsShown = quests.map((q) => q.quest);
    this.stagesShown = stages;
    const trinkets = THING_QUESTS.flatMap((layer, i) => (pieceQuests.some((q) => q.layer === layer && q.won) ? [{ layer, place: layout.trinkets![i]! }] : []));
    const title = clipToWidth(pieceTitle(chart), layout.title.w, (text) => this.textWidth(text, true));
    // the ornaments and terrain keep off what is written: the title as long as it is, the swap, each gate's words
    const legend = layout.legend!;
    const written = [{ ...layout.title, y: layout.title.y - 8, h: ROOM_MAP.title.foot + 10 }, ...(live ? [{ x: legend.box.x - LEGEND_ROOM.side, y: legend.box.y - 4, w: legend.box.w + LEGEND_ROOM.side + 4, h: legend.box.h + LEGEND_ROOM.foot }] : []), ...layout.gates.slice(0, gates.length).map((g) => g.under), ...quests.flatMap((q) => [q.place.mark, q.place.count].map((box) => ({ x: box.x - 2, y: box.y - 2, w: box.w + 4, h: box.h + 4 }))), ...gates.flatMap((g, i) => (g.mistakes > 0 && layout.gates[i] ? [pinPlace(layout.gates[i]).count] : [])), ...(days > 0 ? [layout.days!.leaf, layout.days!.count] : []), ...trinkets.map(({ place }) => place)];
    // the map's legend at its top right (the maintainer's sketch): one inked row per thing the map does, the swap first, then
    // the student's road when they have one, a row between them, so a finished road stays in reach (core_26 rule 12); the
    // other rows wait for what the map will do
    const marks = legend.rows.map((_, i): LegendMark => (i === 0 ? 'swap' : i === ROAD_ROW && this.hasRoad ? 'road' : null));
    const sheet = this.mapPaper(flat, this.phase, stages, written, live ? { legend: { box: legend.box, marks } } : {});
    const onPaper = this.root.length;
    if (live) this.legendButtons(table, layout);
    this.mapTitle(table, layout.title, pieceTitle(chart), title);
    this.stageNames.clear();
    gates.forEach((gate, i) => {
      const place = layout.gates[i];
      if (!place) return;
      const name = t(LAYER_NAME[gate.layer]);
      const stage = gate.next ? this.totem(table, place.gate, paper.y) : drawnBox(table, place.gate);
      // the pin is part of the stage: one press over both
      const pin = this.mistakePin(table, gate, place);
      const mark = pin ? around(stage, pin) : stage;
      if (live) this.button({ ...rectCentre(mark), label: name, tooltip: name, picture: createBitmap(Math.ceil(mark.w), Math.ceil(mark.h)), onClick: () => pressGate(this, gate, chart.id, 'pieceMap', rectCentre(mark)) });
      const under = place.under, middle = under.x + under.w / 2;
      const named = this.labelOnTable(table, middle, under.y, name, PAPER.ink, { centre: true, hang: true, scale: ROOM_MAP.words.scale });
      this.stageNames.set(gate.layer, named);
      // what follows starts under the words as drawn: upright words stand taller than the flat rows they lie on
      const below = (text: { y: number; scaleY: number }): number => offTable(table, middle, text.y + LINE_HEIGHT * text.scaleY).y;
      let y = below(named) + 1;
      // the bars as pips (a short piece), then the other numbers written
      const bars = gate.numbers.find((n) => n.kind === 'bars');
      const pips = bars ? barPips(bars.done, bars.of, { x: 0, y: 0, w: under.w }) : null;
      // a piece of more than 16 bars: one filled bar, not a count that reads as a time signature
      const meter = bars && !pips ? barMeter(bars.done, bars.of, { x: 0, y: 0, w: under.w }) : null;
      if (pips || meter) {
        const h = pips ? Math.ceil(Math.max(...pips.map((p) => p.cy + p.r)) + 1) : meter!.h + 1;
        const parts = pips
          ? pips.map((p) => ellipse(p.cx, p.cy, p.r, p.r, p.filled ? { fill: PAPER.path } : { stroke: PAPER.path, width: 0.6 }))
          : [loop([pt(meter!.x, meter!.y), pt(meter!.x + meter!.w, meter!.y), pt(meter!.x + meter!.w, meter!.y + meter!.h), pt(meter!.x, meter!.y + meter!.h)], 0.6, PAPER.path), rect(meter!.x, meter!.y, meter!.fillW, meter!.h, PAPER.path)];
        this.root.add(new SharpImage(this, paper.x, paper.y, iconOnTable({ width: under.w, height: h, parts }, pt(under.x, y), table, paper), new Map(), this.root.scaleX).setName(`pips:${gate.layer}`));
        y += h + 2;
      }
      for (const line of gateNumbers({ numbers: pips || meter ? gate.numbers.filter((n) => n.kind !== 'bars') : gate.numbers })) {
        const written = this.labelOnTable(table, middle, y, line, PAPER.path, { centre: true, hang: true, scale: ROOM_MAP.words.scale });
        y = below(written) + 1;
      }
    });
    for (const { quest, place } of quests) {
      const name = t(LAYER_NAME[quest.layer]);
      // a cell up from its place's middle, so its edge clears the count's upright digits
      const mark = rectCentre(drawnBox(table, place.mark));
      this.mapThing(paintCounter(quest.layer, quest.won), mark.x, mark.y - 1, 'middle').setName(`quest:${quest.layer}:${quest.won ? 'won' : 'open'}`);
      const [count] = gateNumbers(quest);
      // the count under its own counter, in its dark ink, so it is never read as a stage's number (ergonomics review)
      if (count !== undefined) this.labelOnTable(table, place.count.x + place.count.w / 2, place.count.y, count, PAPER.ink, { centre: true, hang: true, scale: ROOM_MAP.words.scale }).setName(`questCount:${quest.layer}`);
      if (!live) continue;
      // one press target over the counter and its count, a few cells wider for a finger (ergonomics review)
      const left = Math.min(place.mark.x, place.count.x);
      const box = drawnBox(table, { x: left, y: place.mark.y - 2, w: place.count.x + place.count.w - left, h: Math.max(place.mark.y + place.mark.h, place.count.y + place.count.h) - place.mark.y + 4 });
      this.button({ ...rectCentre(box), label: name, tooltip: name, picture: createBitmap(Math.ceil(box.w), Math.ceil(box.h)), onClick: () => openLayer(this, quest.layer, chart.id, 'pieceMap') });
    }
    // the days the piece was practised, a calendar leaf and its number (rule 10)
    if (days > 0) {
      const { leaf, count } = layout.days!;
      this.root.add(new SharpImage(this, paper.x, paper.y, iconOnTable(dayLeaf(leaf.w), pt(leaf.x, leaf.y), table, paper), new Map(), this.root.scaleX).setName('dayLeaf'));
      this.labelOnTable(table, count.x, count.y, String(days), PAPER.ink, { hang: true }).setName('practiceDays');
    }
    // a trinket for each side quest won (rule 11)
    for (const { layer, place } of trinkets) {
      const at = onTable(table, place.x + place.w / 2, place.y + place.h);
      this.mapThing(paintTrinket(layer), at.x, at.y, 'foot').setName(`trinket:${layer}`);
    }
    if (!live) return;
    // a press on the room over the map rolls it up, as Back does: a young student taps the room to put the map away
    const roomFoot = paper.y;
    const room = { x: 0, y: this.cornerStrip.rows, w: this.px.width, h: roomFoot - this.cornerStrip.rows };
    const roll = t('pieceMap.roll');
    if (room.h > 0) this.button({ ...rectCentre(room), label: roll, tooltip: roll, picture: createBitmap(room.w, room.h), onClick: () => this.back() });
    this.pullOut(sheet, this.root.list.slice(onPaper), table, flat, tuckedLayout(screen, gates.length, AHEAD));
  }

  /** A small painted thing lying on the map, in the room's light: its middle, or its foot's middle, at the screen's (`x`, `y`). */
  private mapThing(picture: Bitmap, x: number, y: number, by: 'middle' | 'foot'): PixelImage {
    const top = y * ART_DETAIL - (by === 'foot' ? picture.height : picture.height / 2);
    return this.fineImage(Math.round(x * ART_DETAIL - picture.width / 2), Math.round(top), picture, thingsPalette(this.phase));
  }

  /** The presses of the legend: another piece, and the student's road when they have one. */
  private legendButtons(table: Table, layout: MapLayout): void {
    // the swap first: it sits in the top row, read before the gates under it (the keyboard's order, d293); its row shows only
    // its inked mark, no word (the maintainer's call), the whole row its press
    const swap = t('pieceMap.swap');
    const rowSeen = drawnBox(table, layout.swap);
    // the teacher's week piece waits for the swap: the hat its card wears in the book, its title in the swap's bubble
    if (this.week) this.root.add(new PixelImage(this, Math.round(rowSeen.x + rowSeen.w - HAT.w), Math.round(rowSeen.y + (rowSeen.h - HAT.h) / 2), hatPicture()).setName('weekHat'));
    this.button({ ...rectCentre(rowSeen), label: swap, tooltip: this.week ? `${swap}: ${pieceTitle(this.week)}` : swap, picture: createBitmap(Math.ceil(rowSeen.w), Math.ceil(rowSeen.h)), onClick: () => startScene(this, 'menu', { forKiur: 'hand' }) });
    if (this.hasRoad) {
      // every row under the swap is its press, larger than its mark for a finger
      const [under] = layout.legend!.rows.slice(1), last = layout.legend!.rows.at(-1)!;
      const row = drawnBox(table, { ...under!, h: last.y + last.h - under!.y }), road = t('room.roadChart');
      this.button({ ...rectCentre(row), label: road, tooltip: road, picture: createBitmap(Math.ceil(row.w), Math.ceil(row.h)), onClick: () => startScene(this, 'road', { from: 'pieceMap' }) });
    }
  }

  /**
   * The piece's title on the map in the display lettering's front set, in the book's black ink (d321, d338; the maintainer
   * asked for the lettering made for the title): standing on its baseline at the flat point under the title's top, as big
   * as the paper lies there and turned with its rows. The sharp words (`clipped`) where the lettering lacks a letter.
   */
  private mapTitle(table: Table, box: Rect, whole: string, clipped: string): void {
    const y = box.y + TITLE.baseline;
    const from = onTable(table, box.x, y), to = onTable(table, box.x + box.w, y), angle = angleOnTable(table, box.x, y);
    const scale = from.scale, room = Math.hypot(to.x - from.x, to.y - from.y);
    const opts = { set: 'front', xHeight: TITLE.xHeight * scale, least: TITLE.least * scale, room } as const;
    const lettered = this.lettering(0, 0, [whole], { ...opts, ink: INKS.book });
    if (!lettered) {
      this.labelOnTable(table, box.x, box.y, clipped, PAPER.ink).setName('pieceMapTitle');
      return;
    }
    // centred between the curled corner and the legend (the maintainer's call): its start moved along its line by half
    // the room it leaves
    const zoom = this.root.scaleX;
    const fit = fitLettering(whole, { ...opts, xHeight: Math.max(1, Math.round(opts.xHeight * zoom)), least: Math.max(1, Math.round(opts.least * zoom)), room: room * zoom });
    const width = fit ? letteringWidth(fit.text, { set: 'front', xHeight: fit.xHeight }) / zoom : room;
    const lead = Math.max(0, (room - width) / 2);
    lettered.setPosition(from.x + Math.cos(angle) * lead, from.y + Math.sin(angle) * lead).setRotation(angle).setName('pieceMapTitle');
  }

  /**
   * The pin with the mistakes counted under `gate`'s stage (ft_1_67 rule 10): a pushpin in the stage's colour stuck in the paper
   * at its gate, the count inked beside it (`×4`, so it is never read as a stage's number); returns the box both take on the screen, or null with no mistake counted.
   */
  private mistakePin(table: Table, gate: Gate, stage: { gate: Rect }): Rect | null {
    const cause = spotStageOf(gate.layer);
    if (cause === null || gate.mistakes <= 0) return null;
    const { tip, count } = pinPlace(stage);
    const at = onTable(table, tip.x, tip.y), picture = paintPushpin('map');
    const x = Math.round(at.x * ART_DETAIL - picture.width / 2), y = Math.round(at.y * ART_DETAIL - picture.height);
    this.fineImage(x, y, picture, pushpinPalette(cause, this.phase)).setName(`pin:${gate.layer}`);
    const written = this.labelOnTable(table, count.x, count.y + 1, timesMark(gate.mistakes), PAPER.ink, { hang: true }).setName(`pinCount:${gate.layer}`);
    const width = written.width * written.scaleX;
    return around({ x: x / ART_DETAIL, y: y / ART_DETAIL, w: picture.width / ART_DETAIL, h: picture.height / ART_DETAIL }, { x: written.x, y: written.y, w: width, h: LINE_HEIGHT * written.scaleY });
  }

  /**
   * The player's totem standing upright on the hill of the stage `box` (flat cells), beside the prize (`totemFoot`); returns the box it and its stage take on the screen (never above the paper's top, `paperTop`), the one press
   * that plays the stage.
   */
  private totem(table: Table, box: Rect, paperTop: number): Rect {
    const picture = paintTotem();
    const at = totemFoot(box), foot = onTable(table, at.x, at.y);
    const x = Math.round(foot.x * ART_DETAIL - picture.width / 2), y = Math.round(foot.y * ART_DETAIL - picture.height);
    this.fineImage(x, y, picture, totemPalette(this.phase)).setName('totem');
    const stage = drawnBox(table, box);
    // never above the paper: the room over it is the press that rolls the map up
    const top = Math.max(paperTop, Math.min(stage.y, y / ART_DETAIL));
    const left = Math.min(stage.x, x / ART_DETAIL);
    return { x: left, y: top, w: stage.x + stage.w - left, h: stage.y + stage.h - top };
  }

  /**
   * The map swung open from where it lay tucked at the room's lower left (the maintainer's sketch): the same sheet, turned
   * about its curled far left corner, circles out from the tucked map's place and angle to its own; what is written on it
   * shows once it is there. At once with reduced motion, and only the first time the map is drawn this visit.
   */
  private pullOut(sheet: { paper: PixelImage; shadow: PixelImage }, written: readonly Phaser.GameObjects.GameObject[], table: Table, flat: Rect, tucked: TuckedLayout): void {
    const { from, to, angle } = tuckedSwing(table, flat, tucked), c = Math.cos(angle), sin = Math.sin(angle);
    const images = [sheet.paper, sheet.shadow].map((image): SwungImage => {
      // turn about the corner: the image's origin there; the shadow keeps its place under the paper
      const dx = image.x - sheet.paper.x, dy = image.y - sheet.paper.y, open = { x: to.x + dx, y: to.y + dy };
      image.setOrigin((open.x - image.x) / image.displayWidth, (open.y - image.y) / image.displayHeight).setPosition(open.x, open.y);
      return { image, open, shut: { x: from.x + dx * c - dy * sin, y: from.y + dx * sin + dy * c } };
    });
    this.swung = { sheet: images, written, angle };
    if (this.pulled || !motionAllowed()) {
      this.pulled = true;
      return;
    }
    this.pulled = true;
    const shown = written as unknown as Phaser.GameObjects.Components.Alpha[];
    // nearly clear, never clear: a clear object takes no press, and a press on a gate or the swap must work at once
    shown.forEach((o) => o.setAlpha(0.01));
    for (const { image, open, shut } of images) {
      image.setPosition(shut.x, shut.y).setRotation(angle);
      this.tweens.add({ targets: image, ...open, rotation: 0, duration: PULL_MS, ease: 'Cubic.Out' });
    }
    this.tweens.add({ targets: shown, alpha: 1, delay: PULL_MS * 0.7, duration: PULL_MS * 0.6 });
  }

  /** The map swung shut from where it lies now, open or still opening, the way it came: what is written on it goes first, and takes no press more; `shutNow` once it lies tucked. */
  private rollUp({ sheet, written, angle }: NonNullable<PieceMapScene['swung']>, shutNow: () => void): void {
    this.tweens.killAll();
    // the keyboard reaches nothing on it either
    this.buttons.length = 0;
    for (const o of written as unknown as Phaser.GameObjects.Components.Visible[]) o.setVisible(false);
    sheet.forEach(({ image, shut }, i) => this.tweens.add({ targets: image, ...shut, rotation: angle, duration: ROLL_MS, ease: 'Cubic.InOut', ...(i === 0 ? { onComplete: shutNow } : {}) }));
  }
}
