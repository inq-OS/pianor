/**
 * Words a parent typed (an errand's words, its prepared line), as the student sees them (ft_Y_17): the first letter a capital,
 * as every line of the game starts, so a list typed in lowercase on a phone reads like the game's own lines (Estonian then
 * draws the rest in small capitals, d086). The stored text stays as typed; only what is shown changes. Leading spaces go.
 */
export function parentText(typed: string): string {
  const text = typed.trimStart();
  const at = text.search(/\p{L}/u);
  // a text that begins with a number keeps it: "3 dishes" is not a sentence to capitalise
  if (at < 0 || /[\p{N}]/u.test(text.slice(0, at))) return text;
  const letter = text[at]!;
  return text.slice(0, at) + letter.toLocaleUpperCase('et') + text.slice(at + 1);
}
