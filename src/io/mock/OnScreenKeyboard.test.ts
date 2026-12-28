import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../../core/judge/types';
import { fakeDocument } from '../../../tests/helpers/fakeDom';
import { OnScreenKeyboard } from './OnScreenKeyboard';

function setup() {
  const parent = fakeDocument().createElement();
  let now = 0;
  const keyboard = new OnScreenKeyboard(parent as unknown as HTMLElement, { low: 60, high: 64, now: () => now });
  const root = parent.children[0]!;
  const key = (midi: number) => root.children.find((el) => el.getAttribute('data-midi') === String(midi))!;
  const notes: string[] = [];
  keyboard.onNote((e: NoteEvent) => notes.push(`${e.kind} ${e.midi} @${e.timeMs}`));
  const fire = (type: string, midi: number, pointerId: number) => {
    now += 10;
    root.dispatch(type, { target: key(midi), pointerId, preventDefault: () => undefined });
  };
  return { keyboard, parent, root, key, notes, fire };
}

describe('the on-screen keyboard', () => {
  it('draws one key per note of its range, labels the Cs, and sits in its parent', () => {
    const { parent, root, key } = setup();
    expect(parent.children).toEqual([root]);
    expect(root.children.map((el) => el.getAttribute('data-midi'))).toEqual(['60', '61', '62', '63', '64']);
    expect(key(60).textContent).toBe('C4');
    expect(key(61).getAttribute('data-black')).toBe('true');
  });

  it('a tap plays the key: note-on on press, note-off on release, with the song time and the source', () => {
    const { notes, fire, key } = setup();
    fire('pointerdown', 62, 1);
    expect(key(62).getAttribute('data-down')).toBe('true');
    fire('pointerup', 62, 1);
    expect(key(62).getAttribute('data-down')).toBe('false');
    expect(notes).toEqual(['on 62 @10', 'off 62 @20']);
  });

  it('two fingers on two keys play both, and each lifts its own key', () => {
    const { notes, fire } = setup();
    fire('pointerdown', 60, 1);
    fire('pointerdown', 64, 2);
    fire('pointercancel', 60, 1);
    fire('pointerleave', 64, 2);
    expect(notes).toEqual(['on 60 @10', 'on 64 @20', 'off 60 @30', 'off 64 @40']);
  });

  it('a second finger on a key that is already down is not a second press, and the key lifts with the last finger', () => {
    const { notes, fire, key } = setup();
    fire('pointerdown', 62, 1);
    fire('pointerdown', 62, 2);
    fire('pointerup', 62, 1);
    expect(key(62).getAttribute('data-down')).toBe('true');
    fire('pointerup', 62, 2);
    expect(notes).toEqual(['on 62 @10', 'off 62 @40']);
  });

  it('ignores a release it never saw pressed and a press outside the keys', () => {
    const { notes, fire, root } = setup();
    fire('pointerup', 60, 9);
    root.dispatch('pointerdown', { target: root, pointerId: 1, preventDefault: () => undefined });
    expect(notes).toEqual([]);
  });

  it('shows lit keys and clears the ones no longer lit', () => {
    const { keyboard, key } = setup();
    keyboard.setLitKeys([60, 64]);
    keyboard.setLitKeys([64]);
    expect(key(60).getAttribute('data-lit')).toBe('false');
    expect(key(64).getAttribute('data-lit')).toBe('true');
  });

  it('on dispose releases every held key once and leaves the page', () => {
    const { keyboard, notes, fire, parent } = setup();
    fire('pointerdown', 60, 1);
    fire('pointerdown', 60, 2);
    fire('pointerdown', 62, 3);
    keyboard.dispose();
    keyboard.dispose();
    expect(notes.filter((n) => n.startsWith('off'))).toEqual(['off 60 @30', 'off 62 @30']);
    expect(parent.children).toEqual([]);
  });

  it('ft_1_61.AC14 wears an arrowhead in its colour while it is the key asked for, over its sticker', () => {
    const { keyboard, key } = setup();
    keyboard.setKeyColours(new Map([[60, '#e53935']]));
    keyboard.setPointed(new Map([[60, '#e53935']]));
    expect(key(60).getAttribute('data-pointed')).toBe('#e53935');
    expect(key(60).style.background).toContain('#e53935 0 24%');
    keyboard.setPointed(new Map([[62, '#fb8c00']]));
    expect([key(60), key(62)].map((k) => k.getAttribute('data-pointed'))).toEqual(['', '#fb8c00']);
    keyboard.setPointed(null);
    expect(key(62).getAttribute('data-pointed')).toBe('');
  });

  it('ft_1_61.AC10 wears a coloured sticker at the foot of each key given, kept while lit, and takes them off', () => {
    const { keyboard, key } = setup();
    keyboard.setKeyColours(new Map([[60, '#e53935'], [62, '#fb8c00']]));
    expect(key(60).getAttribute('data-colour')).toBe('#e53935');
    expect(key(61).getAttribute('data-colour')).toBe('');
    keyboard.setLitKeys([60]);
    expect(key(60).getAttribute('data-colour')).toBe('#e53935');
    // lit whole in its own colour: the plain light's yellow would be another note's
    expect(key(60).style.background).not.toContain('#ffd23f');
    expect(key(60).style.background).toContain('#e53935 24%');
    // a black key has no sticker: it lights white, never yellow
    keyboard.setLitKeys([61]);
    expect(key(61).style.background).toBe('#ffffff');
    keyboard.setLitKeys([60]);
    keyboard.setKeyColours(null);
    expect(key(60).style.background).toBe('#ffd23f');
    expect(key(62).getAttribute('data-colour')).toBe('');
  });

  it('ft_1_61.AC14 shows only the keys of a range, spread over its width, and all of them again', () => {
    const { keyboard, key } = setup();
    keyboard.setRange({ low: 62, high: 64 });
    expect(key(60).style.display).toBe('none');
    expect(key(61).style.display).toBe('none');
    expect(key(62).style.display).toBe('flex');
    // D and E share the width: two white keys, each half of it
    expect(key(62).style.left).toBe('0%');
    expect(key(64).style.left).toBe('50%');
    expect(key(64).style.width).toBe('50%');
    keyboard.setRange(null);
    expect(key(60).style.display).toBe('flex');
    expect(key(60).style.left).toBe('0%');
    expect(key(64).style.left).toBe('66.66666666666666%');
  });

  it('ft_1_61.AC14 lights a key outside the part shown on its letter inside it, and in its own place again with every key shown', () => {
    const { keyboard, key } = setup();
    keyboard.setRange({ low: 62, high: 64 });
    keyboard.setLitKeys([76]); // E5, an octave above the E shown
    expect(key(64).getAttribute('data-lit')).toBe('true');
    keyboard.setRange(null);
    expect(key(64).getAttribute('data-lit')).toBe('false');
  });

  it('ft_1_61.AC14 the row\'s keys carry their letter, big, over the sticker, and give it back; pale in the game\'s turn', () => {
    const { keyboard, key } = setup();
    keyboard.setKeyColours(new Map([[60, '#e53935'], [62, '#fb8c00']]), new Map([[60, 'C'], [62, 'D']]));
    expect([60, 62, 64].map((m) => key(m).textContent)).toEqual(['C', 'D', '']);
    expect(key(62).style.fontSize).toBe('4vh');
    keyboard.setKeyColours(null);
    expect([60, 62].map((m) => key(m).textContent)).toEqual(['C4', '']);
    expect(key(60).style.fontSize).toBe('10px');
    keyboard.setPale(true);
    expect(keyboard.element.style.opacity).toBe('0.45');
    keyboard.setPale(false);
    expect(keyboard.element.style.opacity).toBe('');
  });
});

