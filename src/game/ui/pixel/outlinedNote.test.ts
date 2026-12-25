import { expect, it } from 'vitest';
import { outlinedNote } from './outlinedNote';
import { C } from './palette';

it('a note that rises from a player has an ink line round it', () => {
  const { pixels } = outlinedNote(C.white);
  expect([...pixels].filter((p) => p === C.ink).length).toBeGreaterThan(20);
  expect(pixels).toContain(C.white);
  expect(pixels[0]).toBe(0);
});
