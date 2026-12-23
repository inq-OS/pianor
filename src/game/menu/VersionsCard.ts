import type Phaser from 'phaser';
import { versionsCardLayout } from '../../core/layout/versionsCard';
import { rectCentre, type Rect } from '../../core/layout/rect';
import { versionGroups } from '../../core/piece/versions';
import { likelySongs, withJoined, withSeparated, type VersionsByHand } from '../../core/piece/versionsByHand';
import { plateLabel } from '../../core/text/clip';
import { pieceTitle } from '../../core/text/pieceTitle';
import { t } from '../../core/text/strings';
import type { GameContext } from '../context';
import type { Piece } from '../pieceList';
import { songVersions, versionFacts, versionLabel, versionPieces, wholeSong } from '../songVersions';
import { panelBitmap } from '../ui/pixel/frames';
import { LINE_HEIGHT, sharpMeasure } from '../ui/pixel/font';
import { C } from '../ui/pixel/palette';
import { PixelButton, PixelImage } from '../ui/pixel/PixelObjects';
import { SharpText } from '../ui/pixel/SharpText';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import type { SharpIcon } from '../ui/sharp/shapes';
import { SharpImage } from '../ui/sharp/SharpImage';
import { cutSign, joinSign, pageSign, versionRow, versionRowWidth, type VersionFacts } from '../ui/sharp/versionShapes';
import { dither } from './PieceInfoCard';

/**
 * What the card shows (ft_1_80 rule 8): the song's versions; the pieces one may be joined to it; or, before anything is
 * kept (d286), the versions as they would be with `other` joined to the song (`join`) or gone from it (`apart`).
 */
export type VersionsView =
  | { show: 'list' | 'pick'; page: number }
  /** `page` null: the page the joined song is on. `from`: the page of the pick list it was found on, for the way back. */
  | { show: 'join'; other: string; page: number | null; from: number }
  | { show: 'apart'; other: string; page: number };

export interface VersionsCardHost {
  scene: Phaser.Scene;
  /** The scene's root container, in art pixels, and the screen in them. */
  root: Phaser.GameObjects.Container;
  width: number;
  height: number;
  context: GameContext;
  /** The piece whose details are open. */
  id: string;
  /** Whether this player may join and separate (a superuser, as for the drafts). */
  mayChange: boolean;
  /** The last change could not be saved: the heading says so. */
  failed: boolean;
  view: (next: VersionsView) => void;
  /** A version was pressed: its details. */
  turn: (id: string) => void;
  keep: (next: VersionsByHand) => void;
  /** Takes the last change back; null when there is none since the screen was opened. */
  undo: (() => void) | null;
  close: () => void;
}

/** Whether the details of this piece have a versions tab: it has other versions, or this player may join one to it. */
export function hasVersionsTab(context: GameContext, id: string, mayChange: boolean): boolean {
  return mayChange ? versionPieces(context).some((p) => p.id === id) : songVersions(context).has(id);
}

/** The view one step back, or null when the card closes. */
export function versionsViewBack(view: VersionsView): VersionsView | null {
  if (view.show === 'join') return { show: 'pick', page: view.from };
  return view.show === 'list' ? null : { show: 'list', page: 0 };
}

const HEADING = { list: 'results.tab.versions', pick: 'versions.pick', join: 'versions.join', apart: 'versions.apart' } as const;
/** Between a row's edge and its signs, and between the signs and the title. */
const ROW_PAD = 5;

export interface VersionsCard {
  /** Its buttons, which the scene owns; the pieces of a preview are none. */
  buttons: PixelButton[];
  /** Turns the page (the wheel and Page Up and Down), round from the last to the first. */
  turnPage: (step: number) => void;
}

/** Draws the card over the details screen. */
export function drawVersionsCard(host: VersionsCardHost, view: VersionsView): VersionsCard {
  const { scene, root, context, id } = host;
  const record = context.versionsByHand.now();
  const offered = versionPieces(context);
  const groups = songVersions(context);
  const own = groups.get(id) ?? [id];
  // the card shows the outcome of the change by the rules that will hold after it, never a guess of its own
  const stay = view.show === 'apart' ? own.filter((v) => v !== view.other) : own;
  const changed = view.show === 'join' ? withJoined(record, [...own, ...(groups.get(view.other) ?? [view.other])])
    : view.show === 'apart' ? withSeparated(record, view.other, wholeSong(context, view.other).filter((v) => v !== view.other)) : record;
  const after = (v: string): readonly string[] => versionGroups(offered, changed).get(v) ?? [v];
  const ids = view.show === 'pick' ? pickList(id, offered, groups, own) : view.show === 'apart' ? [...after(stay[0]!), view.other] : after(id);
  const pieces = ids.flatMap((v) => context.pieces.find(v) ?? []);
  const leaving = view.show === 'apart' ? view.other : null;
  const isNew = (v: string): boolean => (view.show === 'join' && !own.includes(v)) || v === leaving;
  const { panel, heading, rows, slice, foot } = versionsCardLayout(host.width, host.height, pieces.length, view.page ?? { of: pieces.findIndex((p) => isNew(p.chart.id)) }, view.show === 'apart');
  const turnPage = (step: number): void => { if (slice.paged) host.view({ ...view, page: (slice.page + step + slice.pages) % slice.pages }); };

  const backdrop = new PixelImage(scene, 0, 0, dither(host.width, host.height));
  const plate = new PixelImage(scene, panel.x, panel.y, panelBitmap(panel.w, panel.h, 'bubble'));
  backdrop.setInteractive();
  plate.setInteractive();
  root.add([backdrop, plate]);
  const write = (x: number, y: number, value: string, color: number, scale = 1): SharpText => {
    const text = new SharpText(scene, x, y, value, { color }, root.scaleX).setScale(scale);
    root.add(text);
    return text;
  };
  const title = plateLabel(t(host.failed ? 'pieces.saveFailed' : HEADING[view.show]), heading.w, 1, sharpMeasure);
  write(heading.x, heading.y, title.text, C.ink, title.scale);

  const buttons: PixelButton[] = [];
  const press = (at: Rect, label: string, onClick: () => void, options: { sign?: SharpIcon; icon?: 'tick' | 'close' | 'undo' } = {}): PixelButton => {
    const icon = options.icon && TOOL_ICONS[options.icon];
    const button = new PixelButton(scene, root, {
      ...rectCentre(at), width: at.w, height: at.h, label, tooltip: label, sharp: true,
      ...(icon ? { icon, iconOnly: true, sharpIcon: true } : options.sign ? { ownLabel: true } : {}), onClick,
    });
    if (options.sign) {
      const { sign } = options;
      const drawing = new SharpImage(scene, at.x + (at.w - sign.width) / 2, at.y + (at.h - sign.height) / 2, sign, new Map(), root.scaleX);
      root.add(drawing);
      button.attach(drawing);
    }
    buttons.push(button);
    return button;
  };

  // the songs to pick from are told apart by their titles: note counts are for versions that look the same
  const facts = view.show === 'pick' ? pieces.map((p) => versionFacts([p])[0]!) : versionFacts(pieces);
  const signs = Math.max(...facts.map(versionRowWidth));
  rows.forEach(({ row, side }, i) => {
    const piece = pieces[slice.first + i]!;
    const v = piece.chart.id;
    const lit = view.show === 'list' && v === id;
    drawRow(row, piece, facts[slice.first + i]!, lit, view.show === 'pick' ? () => host.view({ show: 'join', other: v, page: null, from: slice.page }) : view.show === 'list' ? () => host.turn(v) : null);
    if (view.show === 'list' && host.mayChange && own.length > 1) press(side, t('versions.cut'), () => host.view({ show: 'apart', other: v, page: Infinity }), { sign: cutSign(C.white) });
    // before the change: a plus by the versions that come, scissors by the one that goes
    else if (isNew(v)) {
      const sign = view.show === 'join' ? '+' : null;
      if (sign) write(side.x + side.w / 2 - sharpMeasure(sign), row.y + (row.h - 2 * LINE_HEIGHT) / 2 + 2, sign, C.ink, 2);
      else root.add(new SharpImage(scene, side.x + (side.w - 10) / 2, row.y + (row.h - 10) / 2, cutSign(C.ink), new Map(), root.scaleX));
    }
  });

  if (slice.paged) {
    press(foot.previous, t('menu.previous'), () => turnPage(-1), { sign: pageSign(false, C.white) });
    press(foot.next, t('menu.next'), () => turnPage(1), { sign: pageSign(true, C.white) });
    const number = `${slice.page + 1}/${slice.pages}`;
    write(foot.page.x - sharpMeasure(number) / 2, foot.page.y, number, C.ink);
  }
  if (view.show === 'join' || view.show === 'apart') press(foot.left, t('versions.yes'), () => host.keep(changed), { icon: 'tick' });
  else if (view.show === 'list' && host.mayChange) press(foot.left, t('versions.add'), () => host.view({ show: 'pick', page: 0 }), { sign: joinSign() });
  if (view.show === 'list' && host.undo) press(foot.undo, t('pieces.undo'), host.undo, { icon: 'undo' });
  if (view.show === 'list') press(foot.right, t('info.close'), host.close);
  else press(foot.right, t('versions.no'), host.close, { icon: 'close' });
  return { buttons, turnPage };

  /** One version: its signs, then its title; a plate to press, or in ink on the card while the change is asked about. */
  function drawRow(at: Rect, piece: Piece, fact: VersionFacts, lit: boolean, onClick: (() => void) | null): void {
    const name = pieceTitle(piece.chart);
    const room = at.w - signs - 3 * ROW_PAD;
    const label = plateLabel(name, room, 1, sharpMeasure);
    const button = onClick && new PixelButton(scene, root, { ...rectCentre(at), width: at.w, height: at.h, label: name, tooltip: versionLabel(fact), ownLabel: true, onClick });
    button?.setActive(lit);
    const ink = lit || !button;
    const drawing = new SharpImage(scene, at.x + ROW_PAD, at.y + (at.h - 16) / 2, versionRow(fact, ink), new Map(), root.scaleX);
    root.add(drawing);
    const text = write(at.x + signs + 2 * ROW_PAD, at.y + (at.h - LINE_HEIGHT * label.scale) / 2 + 1, label.text, ink ? C.ink : C.white, label.scale);
    if (!button) return;
    button.attach(drawing, text);
    buttons.push(button);
  }
}

/** The songs one may join, each once as the version most like the piece, the likeliest first. */
function pickList(id: string, offered: ReturnType<typeof versionPieces>, groups: ReadonlyMap<string, readonly string[]>, own: readonly string[]): string[] {
  const piece = offered.find((p) => p.id === id);
  if (!piece) return [];
  const seen = new Set<string>();
  return likelySongs(piece, offered, new Set(own)).flatMap((v) => {
    if (seen.has(v)) return [];
    for (const same of groups.get(v) ?? [v]) seen.add(same);
    return [v];
  });
}
