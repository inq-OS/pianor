import { t, type StringKey } from '../core/text/strings';
import { askFor, playerActions, type PlayerRow, type UserAction } from '../core/admin/adminUsers';
import { contextOf } from './context';
import { C } from './ui/pixel/palette';
import { restartScene, startScene } from './scenes';
import { AdminAskScene } from './AdminAskScene';
import type { NameData } from './NameScene';
import type { Bitmap } from './ui/pixel/bitmap';
import { LOCK, STAR_FULL } from './ui/pixel/sprites';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** Which player the page is about, and what last happened (exported, renamed). */
export interface AdminPlayerData {
  id: string;
  status?: string;
}

const MARGIN = 12;
const TITLE_Y = 6;
const NOTE_Y = 24;
const FIRST_Y = 36;
const ROW_HEIGHT = 16;
const ROW_STEP = 20;

const LABELS: Record<Exclude<UserAction, 'import' | 'powerUser'>, StringKey> = {
  export: 'admin.export', rename: 'admin.rename', delete: 'admin.delete', resetPassword: 'admin.resetPassword',
};
/** The symbol in front of each action's label. */
const SYMBOLS: Record<UserAction, Bitmap> = {
  export: TOOL_ICONS.exportFile, import: TOOL_ICONS.importFile, rename: TOOL_ICONS.rename, delete: TOOL_ICONS.trash, powerUser: STAR_FULL, resetPassword: LOCK,
};
const SYMBOL_GAP = 3;

/**
 * One player's own admin page (ft_1_07.AC15): every action on that player, one under another (export, rename, delete,
 * the power user tick, clearing the password), and nothing about any other player, so a click cannot land on a neighbour's
 * action. Every action but export asks on the card first. Rules in `core/admin/adminUsers`.
 */
export class AdminPlayerScene extends AdminAskScene {
  private id = '';
  private marked: boolean | null = null;
  private locked: boolean | null = null;
  private busy = false;

  constructor() {
    super('adminPlayer');
  }

  init(data: AdminPlayerData): void {
    this.id = data.id;
    this.marked = null;
    this.locked = null;
    this.busy = false;
    this.reset(data.status ?? '');
  }

  override create(): void {
    super.create();
    const { powerUsers, profileLocks } = contextOf(this);
    const visit = this.visit;
    void Promise.all([
      powerUsers.isMarked(this.id).catch(() => false),
      profileLocks.hasActivePassword(this.id).catch(() => false),
    ]).then(([marked, locked]) => {
      if (this.visit !== visit) return;
      this.marked = marked;
      this.locked = locked;
      this.redraw();
    });
  }

  /** This player's line; null once they are gone (deleted elsewhere). */
  private row(): PlayerRow | null {
    const { profiles } = contextOf(this);
    const player = profiles.profiles.find((p) => p.id === this.id);
    if (!player) return null;
    return { id: player.id, name: player.name, active: player.id === profiles.profile.id, powerUser: this.marked, locked: this.locked };
  }

  protected title(): string {
    return this.row()?.name ?? t('admin.players');
  }

  protected leave(): void {
    startScene(this, 'adminPlayers');
  }

  protected drawPage(): void {
    const row = this.row();
    if (!row) return;
    if (row.active) this.label(MARGIN, NOTE_Y, t('admin.playing'), C.dim);
    // what the player is, as symbols on their own beside the name (not on a button): a star for a power user, a lock for a password
    let x = this.titleX(MARGIN) + this.textWidth(row.name) * 2 + 2 * SYMBOL_GAP;
    for (const [on, bitmap] of [[row.powerUser === true, STAR_FULL], [row.locked === true, LOCK]] as const) {
      if (!on) continue;
      this.symbol(x, TITLE_Y + 3, bitmap);
      x += bitmap.width + SYMBOL_GAP;
    }
    playerActions(row, contextOf(this).profiles.profiles.length).forEach(({ action, enabled }, i) => {
      const label = action === 'powerUser' ? t(row.powerUser ? 'admin.powerUserRemove' : 'admin.powerUserMake')
        : action === 'import' ? t('admin.import') : t(LABELS[action]);
      const icon = SYMBOLS[action];
      const width = this.fit(label, icon);
      this.button({
        x: MARGIN + width / 2, y: FIRST_Y + i * ROW_STEP + ROW_HEIGHT / 2, width, height: ROW_HEIGHT, label, icon,
        ...(enabled ? {} : { disabled: true }),
        onClick: () => this.press(action, row),
      });
    });
  }

  /** Export goes at once (it changes nothing); everything else asks first. */
  private press(action: UserAction, row: PlayerRow): void {
    if (this.busy) return;
    if (action === 'export') {
      void this.run(action, row);
      return;
    }
    const { key, params } = askFor(action, row);
    this.ask(t(key, params), () => void this.run(action, row));
  }

  private async run(action: UserAction, row: PlayerRow): Promise<void> {
    const { profiles, files, powerUsers, profileLocks } = contextOf(this);
    if (action === 'rename') {
      startScene(this, 'name', renameBox(row.id, row.name));
      return;
    }
    this.busy = true;
    // a slow save that ends after the page was left, perhaps for another player's, opens nothing
    const visit = this.visit;
    const show = (status: string) => { if (this.visit === visit) restartScene(this, { id: row.id, status }); };
    try {
      if (action === 'export') {
        const text = await profiles.exportPlayer(row.id);
        files.download(`pianor-${row.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.json`, text, 'application/json');
        show(t('admin.exported'));
      } else if (action === 'delete') {
        const ok = await profiles.deletePlayer(row.id, (id) => profileLocks.hasActivePassword(id));
        // a deleted player's mark must not stay for a later player of the same id
        if (ok) await powerUsers.setMarked(row.id, false).catch(() => undefined);
        // and their password goes with them (d316)
        if (ok) await profileLocks.reset(row.id).catch(() => undefined);
        if (ok && this.visit === visit) startScene(this, 'adminPlayers', { status: t('admin.deleted') });
        else show(t(row.id === profiles.profile.id || profiles.profiles.length < 2 ? 'admin.keepOne' : 'menu.playerBusy'));
      } else if (action === 'powerUser') {
        const on = !row.powerUser;
        await powerUsers.setMarked(row.id, on);
        show(t(on ? 'admin.powerOn' : 'admin.powerOff'));
      } else if (action === 'resetPassword') {
        await profileLocks.reset(row.id);
        show(t('admin.passwordCleared'));
      }
    } catch {
      show(t('admin.failed'));
    }
  }
}

/** The name box for renaming a player, its ask naming them: a refused name keeps the box open with the reason; a saved one returns to their page. */
function renameBox(id: string, name: string): NameData {
  return {
    title: t('admin.renameAsk', { name }),
    save: (scene, name) => contextOf(scene).profiles.renamePlayer(id, name).then((result) => {
      if (result === 'ok') startScene(scene, 'adminPlayer', { id, status: t('admin.renamed') });
      return result === 'ok' ? null : t(result === 'taken' ? 'name.taken' : result === 'blank' ? 'admin.nameBlank' : result === 'busy' ? 'menu.playerBusy' : 'admin.failed');
    }),
    back: (scene) => startScene(scene, 'adminPlayer', { id }),
  };
}
