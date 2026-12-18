import { STAFF_FONT } from './game/ui/staff/staffFont';

/**
 * What the page shows when something fails outside a screen (docs/architecture/maintenance.md): a start that failed (no
 * store, a piece or the staff's font not loaded) covers the page with ! and one line to reload it, as the too-small window
 * does, since there may be no game to draw in; a promise nobody handled once the game runs raises the red sign left of the gear (`main.ts`, the lost-save
 * sign with an exclamation mark; before the game runs, a small ! at the bottom left of the page that takes no press), so a working
 * game is never covered; so does an error nobody caught, and a step of the
 * game's loop that throws is reported and the loop goes on (`keepStepping`), so a screen is never left black and frozen. Both are logged. Plain DOM, outside the opt-in debug capture
 * (`src/io/debug/debugCapture.ts`), which keeps its own listener.
 */

/** The cover and the mark, each made once and shown again on a later failure. */
export interface Notices {
  cover(): void;
  mark(): void;
}

/** What of the page the notices use. */
export type NoticeDocument = Pick<Document, 'createElement' | 'getElementById'> & { body: Pick<HTMLElement, 'appendChild'> };

// a plain mark: the shipped font has no ⚠ and a computer font would draw it (d288)
const SYMBOL = '!';
const COVER_ID = 'start-failed';
const MARK_ID = 'trouble-mark';

/** Starts the game; a start that fails is logged and covers the page. Never rejects. */
export function startOrCover(start: () => Promise<void>, notices: Pick<Notices, 'cover'>): Promise<void> {
  return start().catch((error: unknown) => {
    console.error('the game could not start', error);
    notices.cover();
  });
}

/** A promise nobody handled is logged (once: the browser's own report is held back) and puts the mark up. */
export function watchRejections(target: Pick<EventTarget, 'addEventListener'>, notices: Pick<Notices, 'mark'>): void {
  target.addEventListener('unhandledrejection', (e: Event) => {
    const event = e as PromiseRejectionEvent;
    event.preventDefault();
    console.error('a promise failed and nothing handled it', event.reason);
    notices.mark();
  });
}

/**
 * An error nobody caught once the game runs (a key's handler, or a step of the game's loop handed on by `keepStepping`)
 * puts the mark up. The browser's own log of it stays: nothing else logs it.
 */
export function watchErrors(target: Pick<EventTarget, 'addEventListener'>, notices: Pick<Notices, 'mark'>): void {
  target.addEventListener('error', () => notices.mark());
}

/** The cover and the mark on `doc`, with their colours; their words are asked for when shown, so they are in the language set by then. */
export function pageNotices(doc: NoticeDocument, words: { startFailed(): string; troubleTip(): string }, colors: { back: string; ink: string; warm: string }): Notices {
  const once = (id: string, make: (element: HTMLElement) => void) => {
    if (doc.getElementById(id)) return;
    const element = doc.createElement('div');
    element.id = id;
    make(element);
    doc.body.appendChild(element);
  };
  return {
    cover: () => once(COVER_ID, (cover) => {
      // the symbol, then the line: as the too-small window's cover, the only thing on the page (above it too)
      cover.textContent = `${SYMBOL}\n${words.startFailed()}`;
      Object.assign(cover.style, {
        position: 'fixed', inset: '0', zIndex: '11', display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'pre-line',
        background: colors.back, color: colors.ink, fontWeight: 'bold', fontSize: '48px', textAlign: 'center', padding: '16px',
        // the shipped font first; it may not have loaded yet, so the generic fallback stays after it (d288)
        fontFamily: STAFF_FONT,
      });
    }),
    mark: () => once(MARK_ID, (mark) => {
      // small, in the bottom-left corner, clear of the title band and the top corners' buttons; every press goes through it to the game
      mark.textContent = SYMBOL;
      mark.setAttribute('role', 'status');
      mark.setAttribute('aria-label', words.troubleTip());
      Object.assign(mark.style, {
        position: 'fixed', bottom: '2px', left: '2px', zIndex: '9', pointerEvents: 'none',
        color: colors.warm, fontWeight: 'bold', fontSize: '24px', fontFamily: STAFF_FONT, textShadow: `0 0 2px ${colors.back}`,
      });
    }),
  };
}
