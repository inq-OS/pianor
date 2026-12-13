import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageNotices, startOrCover, watchErrors, watchRejections, type NoticeDocument } from './startNotice';

/** A page with just what the notices use: elements with a style, text and attributes, and a body that holds them. */
function fakePage() {
  const added: { id: string; textContent: string | null; title: string; style: Record<string, string>; attributes: Record<string, string> }[] = [];
  const doc: NoticeDocument = {
    createElement: () => {
      const element = { id: '', textContent: null as string | null, title: '', style: {} as Record<string, string>, attributes: {} as Record<string, string>, setAttribute(name: string, value: string) { this.attributes[name] = value; } };
      return element as unknown as HTMLElement;
    },
    getElementById: (id) => (added.find((e) => e.id === id) as unknown as HTMLElement | undefined) ?? null,
    body: { appendChild: (element: HTMLElement) => { added.push(element as unknown as (typeof added)[number]); return element; } } as unknown as HTMLElement,
  };
  return { doc, added };
}

/** An event target that keeps its listeners, so a test can send an event. */
function fakeWindow() {
  const listeners = new Map<string, ((e: Event) => void)[]>();
  return {
    addEventListener: (name: string, listener: (e: Event) => void) => listeners.set(name, [...(listeners.get(name) ?? []), listener]),
    send: (name: string, event: object) => (listeners.get(name) ?? []).forEach((l) => l(event as Event)),
  };
}

describe('a failure at start or later is never a blank or silent page', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('a start that fails covers the page with the notice and logs why', async () => {
    const shown = { cover: vi.fn(), mark: vi.fn() };
    await startOrCover(() => Promise.reject(new Error('no store')), shown);
    expect(shown.cover).toHaveBeenCalledTimes(1);
    expect(shown.mark).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('a start that goes through shows nothing', async () => {
    const shown = { cover: vi.fn(), mark: vi.fn() };
    await startOrCover(() => Promise.resolve(), shown);
    expect(shown.cover).not.toHaveBeenCalled();
  });

  it('a promise nobody handled after the start puts a small mark up, never the cover, and logs it', () => {
    const win = fakeWindow();
    const shown = { cover: vi.fn(), mark: vi.fn() };
    watchRejections(win, shown);
    const preventDefault = vi.fn();
    win.send('unhandledrejection', { reason: new Error('lost'), preventDefault });
    win.send('unhandledrejection', { reason: new Error('again'), preventDefault });
    expect(shown.mark).toHaveBeenCalledTimes(2);
    expect(shown.cover).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledTimes(2);
    // logged once, by us: the browser's own report is not added to it
    expect(preventDefault).toHaveBeenCalledTimes(2);
  });

  it('an error nobody caught after the start puts the small mark up, never the cover, and leaves the browser\'s own log of it', () => {
    const win = fakeWindow();
    const shown = { cover: vi.fn(), mark: vi.fn() };
    watchErrors(win, shown);
    const preventDefault = vi.fn();
    win.send('error', { error: new Error('a picture already gone'), message: 'a picture already gone', preventDefault });
    expect(shown.mark).toHaveBeenCalledTimes(1);
    expect(shown.cover).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('the cover is one element over the whole page, with the symbol and the line to reload', () => {
    const { doc, added } = fakePage();
    const notices = pageNotices(doc, { startFailed: () => 'Reload', troubleTip: () => 'Trouble' }, { back: '#000', ink: '#fff', warm: '#f80' });
    notices.cover();
    notices.cover();
    expect(added).toHaveLength(1);
    expect(added[0]!.style.position).toBe('fixed');
    expect(added[0]!.style.inset).toBe('0');
    expect(added[0]!.textContent).toContain('!');
    expect(added[0]!.textContent).toContain('Reload');
  });

  it('the mark is one small symbol that takes no press, its meaning read out by a screen reader', () => {
    const { doc, added } = fakePage();
    const notices = pageNotices(doc, { startFailed: () => 'Reload', troubleTip: () => 'Trouble' }, { back: '#000', ink: '#fff', warm: '#f80' });
    notices.mark();
    notices.mark();
    expect(added).toHaveLength(1);
    expect(added[0]!.textContent).toBe('!');
    expect(added[0]!.attributes['aria-label']).toBe('Trouble');
    expect(added[0]!.style.pointerEvents).toBe('none');
    expect(added[0]!.style.inset).toBeUndefined();
  });
});
