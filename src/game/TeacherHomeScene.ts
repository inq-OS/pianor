import { setPlayers } from '../core/errands/errands';
import { withPieceChoices } from '../core/errands/lessons';
import { pieceChoices } from './teacher/phoneLessons';
import { PAUSE_SECONDS, RING_COUNTS, RING_SECONDS, nextStep, ringNotes, type RingPattern } from '../core/errands/phoneRing';
import { REGISTER } from '../core/layout/register';
import { language } from '../core/text/language';
import { t } from '../core/text/strings';
import type { HomeStatus } from '../io/home/homeClient';
import { guardPowerUser, teacherEntry } from './adminGuard';
import { contextOf } from './context';
import { giving } from './teacher/giving';
import { startScene } from './scenes';
import type { PowerUserData } from './PowerUserGateScene';
import { handKeyOver } from '../io/home/handover';
import { fixAskOf, type FixAnswer, type FixAsk, type FixState } from '../manager/fix';
import { markManagerOpen } from '../manager/gate';
import { fixRow } from './teacher/sheetFix';
import { homeAddress, qrBitmap } from './teacher/homeQr';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';
import { LOCK } from './ui/pixel/sprites';

/** The manager's pages this game opened (ft_Y_19): only their messages are taken. */
const sheetsTabs = new Set<Window>();
let listening = false;

/** An ink button on a ruled line: as wide as its label and a margin, as high as the line. */
const BUTTON = { margin: 12, h: REGISTER.row - 2 } as const;

/**
 * The errand manager (ft_Y_17 step 3, AC1): the helper's switch, a pairing code drawn as a QR code for the parent's phone,
 * and the parent's page opened here too. It belongs to a power user and opens only after their own password (ft_Y_20.AC6,
 * d317), so the port on the home network is never turned on by a player without one (AC9); a new code unpairs every phone,
 * so it is asked first. Written in her register (d145). The players are told to the book as the page opens, so the parent can pick one.
 */
export class TeacherHomeScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private status: HomeStatus | null = null;
  private trouble = '';
  /** The security log since the last look, read once as the screen opens (SEC-15). */
  private look: { refused: number; paired: number } | null = null;
  private key: string | null = null;
  /** The new code waits for the teacher's yes (it unpairs every phone). */
  private askingCode = false;
  /** The telephone's ring is being set (ft_Y_17.AC18): its buttons take the page's lines instead of the helper's notes. */
  private ringOpen = false;
  private fetched = false;
  /** The first ruled line under the title, which the right page's writing keeps to as well. */
  private firstRow = 0;
  /** Whether the pairing code is drawn now (for the tests). */
  private codeDrawn = false;
  /** Where Back leads, and whether the password is asked: the main menu (its gear, behind the password) or the room (the power user's desk, ft_Y_20.AC7). */
  private from: NonNullable<PowerUserData['back']> = 'profiles';

  constructor() {
    super('teacherHome');
  }

  init(data?: PowerUserData): void {
    // a return from the piece maker (Fix) brings no data: it keeps where Back leads
    if (data?.back) this.from = data.back;
    this.status = null;
    this.trouble = '';
    this.askingCode = false;
    this.fetched = false;
  }

  override create(): void {
    super.create();
    // from the desk in the room a power user is in already: they gave their password to play as themselves (ft_Y_20.AC7)
    guardPowerUser(this, { room: this.from === 'profile' });
    void this.fetchHome();
  }

  /**
   * Listens, once for the whole game, to the manager's pages it opened: a Fix is taken on the errand manager; on any other
   * screen (the piece maker with the last piece, a locked game) the page is told the game is busy.
   */
  private listenToSheets(): void {
    if (listening) return;
    listening = true;
    const game = this.game;
    const origin = new URL(contextOf(this).flags.pageBase).origin;
    window.addEventListener('message', (e: MessageEvent) => {
      const ask = fixAskOf(e.data);
      const tab = e.source as Window | null;
      if (!ask || e.origin !== origin || !tab || !sheetsTabs.has(tab)) return;
      const answer = (state: FixState) => {
        const said: FixAnswer = { kind: 'pianor-fixing', row: ask.row, state };
        tab.postMessage(said, origin);
      };
      const here = game.scene.isActive('teacherHome') ? (game.scene.getScene('teacherHome') as TeacherHomeScene) : null;
      if (!here) return answer('busy');
      answer('opening');
      here.fixAsked(ask.row, ask.what, answer);
    });
  }

  /**
   * Fix on the manager's page (ft_Y_19.AC4): its row's piece opens in the piece maker, which returns here. Give (AC5): the
   * piece it became waits on the teacher's screen (behind her own password) for the player whose curriculum it goes on.
   * Taken only from a page this game opened, on its own origin, while the errand manager is open (the power user's password is in).
   */
  private fixAsked(row: string, what: FixAsk['what'], answer: (state: FixState) => void): void {
    const ctx = contextOf(this);
    void fixRow(row, {
      has: (id) => ctx.ownPieces.has(id),
      importFile: (text) => ctx.ownPieces.importFile(text, {
        reservedIds: ctx.pieces.bundledIds(),
        takenTitles: ctx.pieces.list().flatMap((p) => [p.chart.title, ...(p.chart.titles?.et ? [p.chart.titles.et] : [])]),
        blankTitle: t('editor.importedTitle'),
      }),
    }).then((fixed) => {
      if (!fixed.ok || !this.scene.isActive()) return answer('failed');
      answer('opened');
      if (what === 'give') {
        giving.piece = fixed.id;
        return startScene(this, teacherEntry(this));
      }
      startScene(this, 'editor', { id: fixed.id, fix: { bars: fixed.bars, back: 'teacherHome' } });
    });
  }

  private async fetchHome(): Promise<void> {
    const ctx = contextOf(this);
    const desk = ctx.teacher;
    const [status, look] = await Promise.all([desk.home.status(), desk.home.look()]);
    if (!this.scene.isActive()) return;
    this.look = look.ok ? look.value : null;
    this.status = status.ok ? status.value : null;
    this.trouble = status.ok ? '' : t('teacherHome.unavailable');
    this.fetched = true;
    // the players and the pieces a teacher can give from the phone (ft_Y_18 step 9)
    if (status.ok) {
      void desk.home.change((book) => {
        const named = setPlayers(book, ctx.profiles.profiles.map((p) => ({ id: p.id, name: p.name.slice(0, 40) })));
        return named.ok ? { ok: true, book: withPieceChoices(named.book, pieceChoices(ctx.pieces)) } : named;
      });
    }
    this.redraw();
  }

  /** Back shuts the power user's tools too, so the main menu or room a child may see next never opens them without the password. */
  protected override back(): void {
    contextOf(this).powerLock.lock();
    startScene(this, this.from);
  }

  /** What the scene shows, for the tests. */
  get shown(): { status: HomeStatus | null; key: string | null; askingCode: boolean; code: boolean } {
    return { status: this.status, key: this.key, askingCode: this.askingCode, code: this.codeDrawn };
  }

  private async setHelper(on: boolean): Promise<void> {
    const got = await contextOf(this).teacher.home.setHelper(on);
    if (!this.scene.isActive()) return;
    if (got.ok) this.status = got.value;
    else this.trouble = t(got.why === 'public-network' ? 'teacherHome.publicNetwork' : 'admin.failed');
    this.redraw();
  }

  private async newCode(): Promise<void> {
    const desk = contextOf(this).teacher;
    const got = await desk.home.pair();
    if (!this.scene.isActive()) return;
    this.askingCode = false;
    if (got.ok) {
      // kept in this screen's memory only, while it is open (SEC-11): the laptop never keeps the key
      this.key = got.value;
      const status = await desk.home.status();
      if (status.ok) this.status = status.value;
    } else this.trouble = t('admin.failed');
    this.redraw();
  }

  /** The parent's page on this laptop: the home port on the loopback address; the key is handed over, never put in the address (SEC-11). */
  private openHere(): void {
    if (!this.status || !this.key) return;
    const origin = `http://127.0.0.1:${this.status.homePort}`;
    const child = window.open(`${origin}/?lang=${language()}`, '_blank');
    if (child) handKeyOver(child, origin, this.key);
  }

  /** The manager's page in a new tab of this browser, marked as opened from here (ft_Y_19.AC1; the new tab copies the mark). */
  private openSheets(): void {
    markManagerOpen(sessionStorage, Date.now());
    this.listenToSheets();
    const tab = window.open(`${new URL('manager.html', contextOf(this).flags.pageBase).href}?lang=${language()}`, '_blank');
    if (tab) sheetsTabs.add(tab);
  }

  protected draw(): void {
    this.codeDrawn = false;
    this.sky();
    const book = this.register();
    const { left, right } = book;
    let y = this.registerTitle(left, book.top, t('teacherHome.title')) + 4;
    this.firstRow = y;
    const lines = (text: string, color: number = C.ink, small = false) => {
      y += (small ? this.note(left, y, text, color) : this.ruledText(left, y, text, color)) * REGISTER.row;
    };
    /** Ink buttons side by side on one ruled line. */
    const presses = (...buttons: { label: string; onClick: () => void }[]) => {
      let x = left.x;
      for (const { label, onClick } of buttons) {
        const width = this.textWidth(label) + BUTTON.margin;
        this.button({ x: x + width / 2, y: y + 3, width, height: BUTTON.h, look: 'ink', inkBox: true, label, onClick, labelWidth: width });
        x += width + 16;
      }
      y += REGISTER.row;
    };
    this.ruleToFoot(book, y);
    if (!this.fetched) return;
    if (this.trouble) lines(this.trouble, C.redDark);
    const status = this.status;
    if (status) this.drawHelper(status, lines, presses);
    // the manager's piece maker (ft_Y_19) needs no helper: it reads sheets on this laptop
    // (with the helper on view it stands under the helper's buttons, above the notes, so a long language's notes never push it off the page)
    if (!this.askingCode && !status) presses(this.sheetsPress());
    if (!this.askingCode && !status) presses(this.charactersPress(), this.timingPress());
    if (status) this.drawCode(right, status);
  }

  /**
   * How the room's telephone rings for errands from home (ft_Y_17.AC18): each button steps its number round (the count to
   * ringing until answered, then on), and Try plays one ring of the set length here, so the power user hears it before a
   * list is sent (d286).
   */
  private drawRing(lines: (text: string, color?: number, small?: boolean) => void, presses: (...buttons: { label: string; onClick: () => void }[]) => void): void {
    const ring = contextOf(this).adminSettings.phoneRing;
    lines(t('teacherHome.ring'), C.umberDark, true);
    presses({ label: t('teacherHome.ring.seconds', { n: ring.ringSeconds }), onClick: () => void this.setRing({ ...ring, ringSeconds: nextStep(RING_SECONDS, ring.ringSeconds) }) });
    presses({ label: t('teacherHome.ring.pause', { n: ring.pauseSeconds }), onClick: () => void this.setRing({ ...ring, pauseSeconds: nextStep(PAUSE_SECONDS, ring.pauseSeconds) }) });
    presses({ label: ring.rings === 0 ? t('teacherHome.ring.untilAnswered') : t('teacherHome.ring.count', { n: ring.rings }), onClick: () => void this.setRing({ ...ring, rings: nextStep(RING_COUNTS, ring.rings) }) });
    presses(
      { label: t('teacherHome.ring.try'), onClick: () => { contextOf(this).soundEffects?.playNotes(ringNotes({ ...ring, rings: 1 })); } },
      { label: t('teacherHome.ring.done'), onClick: () => { this.ringOpen = false; this.redraw(); } },
    );
  }

  /** Keeps the telephone's new ring on this laptop (the device's admin settings) and shows it. */
  private async setRing(phoneRing: RingPattern): Promise<void> {
    const context = contextOf(this);
    try {
      await context.admin.setPhoneRing(phoneRing);
      context.adminSettings = { ...context.adminSettings, phoneRing };
    } catch {
      this.trouble = t('admin.failed');
    }
    if (this.sys.isActive()) this.redraw();
  }

  /** The helper's switch, the pairing code's button and the security log. */
  private drawHelper(status: HomeStatus, lines: (text: string, color?: number, small?: boolean) => void, presses: (...buttons: { label: string; onClick: () => void }[]) => void): void {
    // the telephone's ring takes the page while it is set
    if (this.ringOpen) {
      this.drawRing(lines, presses);
      return;
    }
    lines(status.on ? t('teacherHome.on') : t('teacherHome.off'), status.on ? C.ink : C.redDark);
    presses({ label: status.on ? t('teacherHome.turnOff') : t('teacherHome.turnOn'), onClick: () => void this.setHelper(!status.on) });
    if (this.askingCode) {
      lines(t('teacherHome.newCode.ask'), C.redDark);
      presses({ label: t('home.yes'), onClick: () => void this.newCode() }, { label: t('home.cancel'), onClick: () => { this.askingCode = false; this.redraw(); } });
    } else {
      // a first code unpairs nobody: no question
      presses({ label: t('teacherHome.newCode'), onClick: () => {
        if (status.paired) {
          this.askingCode = true;
          this.redraw();
        } else void this.newCode();
      } });
    }
    // the manager's piece maker (ft_Y_19) needs no helper: it reads sheets on this laptop
    if (!this.askingCode) presses(this.sheetsPress());
    // on a line of its own: the right page's pairing code stands beside these lines
    if (!this.askingCode) presses(this.charactersPress(), this.timingPress());
    if (!this.askingCode) presses({ label: t('teacherHome.ring.open'), onClick: () => { this.ringOpen = true; this.redraw(); } });
    // the question takes the note's lines (a long language would run off the page); the notes are drawn small (`HOME_NOTE_ROWS`)
    if (!this.askingCode) lines(t('teacherHome.plainHttp'), C.umberDark, true);
    // the security log since the last look (SEC-15): many refused calls mean a device on the network is trying keys
    const look = this.look;
    if (look && !this.askingCode) lines(t('teacherHome.log', { refused: look.refused, paired: look.paired }), look.refused > 0 ? C.redDark : C.umberDark, true);
  }

  private sheetsPress(): { label: string; onClick: () => void } {
    return { label: t('teacherHome.sheets'), onClick: () => this.openSheets() };
  }

  /** The admin's character dashboard for every player of this laptop (ft_1_50.AC10): only a power user's errand manager has it. */
  private charactersPress(): { label: string; onClick: () => void } {
    return { label: t('admin.cast'), onClick: () => startScene(this, 'adminCast', { from: 'teacherHome', room: this.from === 'profile' }) };
  }

  /**
   * The timing lab (ft_Y_27.AC7), on the characters' line so the notes keep their room: like the characters, among the
   * players' screens only a power user's errand manager has it. It leaves the game for its own page in this tab.
   */
  private timingPress(): { label: string; onClick: () => void } {
    return { label: t('adminPages.timing'), onClick: () => window.open(new URL('timing.html', contextOf(this).flags.pageBase).href, '_self') };
  }

  /** The right page: the pairing code for the phone, its address under it, and the page opened here. */
  private drawCode(page: { x: number; w: number }, status: HomeStatus): void {
    let y = this.firstRow;
    const key = this.key;
    if (!status.on) return;
    if (!key || !status.paired) {
      this.ruledText(page, y, status.paired ? t('teacherHome.codeHidden') : t('teacherHome.noCode'), C.umberDark);
      return;
    }
    const host = status.addresses[0];
    if (host) {
      y += this.ruledText(page, y, t('teacherHome.scan'), C.ink) * REGISTER.row;
      const url = homeAddress(host, status.homePort, key, language());
      const code = qrBitmap(url);
      this.root.add(new PixelImage(this, Math.round(page.x + (page.w - code.width) / 2), y, code));
      this.codeDrawn = true;
      y += Math.ceil((code.height + 2) / REGISTER.row) * REGISTER.row;
      this.label(page.x, y, `${host}:${status.homePort}`, C.ink, { maxWidth: page.w });
      y += REGISTER.row;
    } else {
      y += this.ruledText(page, y, t('teacherHome.noNetwork'), C.redDark) * REGISTER.row;
    }
    const label = t('teacherHome.openHere');
    const width = this.textWidth(label) + BUTTON.margin;
    this.button({ x: page.x + width / 2, y: y + 3, width, height: BUTTON.h, look: 'ink', inkBox: true, label, labelWidth: width, onClick: () => this.openHere() });
  }

  /** The lock: shuts the power user's tools before their 30 minutes are up and returns to the main menu. */
  protected override toolbarItems(): ToolbarItem[] {
    const { powerLock } = contextOf(this);
    return [{ label: t('admin.lock'), icon: LOCK, iconOnly: true, tooltip: t('admin.lock'), onClick: () => { powerLock.lock(); startScene(this, 'profiles'); } }];
  }
}
