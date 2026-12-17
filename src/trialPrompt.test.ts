import { describe, expect, it } from 'vitest';
import { showTrialPrompt } from './trialPrompt';

/** A bare stand-in for the page: the prompt only builds buttons under one box. */
function fakeDoc() {
  const made: { tag: string; dataset: Record<string, string>; children: unknown[]; style: Record<string, string>; [k: string]: unknown }[] = [];
  const make = (tag: string) => {
    const el = { tag, dataset: {} as Record<string, string>, children: [] as unknown[], style: { cssText: '' } as Record<string, string>, appendChild(c: unknown) { el.children.push(c); }, setAttribute() {}, remove() {} };
    made.push(el);
    return el;
  };
  const body = { appendChild() {} };
  return { made, doc: { createElement: make, getElementById: () => null, body } as unknown as Document };
}

describe('trial prompt', () => {
  it('the game asks only revert and more when no save words are given', () => {
    const { made, doc } = fakeDoc();
    const live = showTrialPrompt;
    const timers: unknown[] = [];
    const real = globalThis.setInterval;
    globalThis.setInterval = ((f: () => void) => { timers.push(f); return 0; }) as unknown as typeof setInterval;
    try {
      live(Date.now() + 60000, { title: 't', revert: 'r', more: 'm' }, { font: 'f', back: 'b', ink: 'i', accent: 'a' }, () => undefined, doc);
    } finally {
      globalThis.setInterval = real;
    }
    expect(made.filter((e) => e.tag === 'button').map((e) => e.dataset['answer'])).toEqual(['revert', 'more']);
  });
});
