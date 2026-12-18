/**
 * Block the game (ft_Y_17.AC38): the parent lays a text over the student's screen, with a button to press when it is done,
 * or none (sleep time: nothing to press, only the parent unblocks). It is a list that takes over the screen (AC33, AC35)
 * with one errand, the text, and no prize: a press on the button ticks it and waits for the parent's confirmation, or frees
 * the game at once when the parent confirmed it before; a time set closes it by itself. Pure.
 * AX-3 provisional: the text 60 letters (an errand's words), the button 24; the times are the couriers' (TODO(R3) in ft_Y_17).
 */
import { takeoverList, takeoverWaiting, type ErrandBook, type ErrandList, type ListDraft } from './errands.ts';

export const BLOCK_RULES = { text: 60, button: 24 } as const;

export interface BlockAsk {
  readonly id: string;
  readonly player: string;
  /** The words laid over the screen. */
  readonly text: string;
  /** The button's words; empty or none for nothing to press. */
  readonly button?: string;
  /** The parent confirms the press before it is made: the press frees the game at once. */
  readonly confirmed?: boolean;
  /** Minutes after which the block ends by itself, from `now` (ms since 1970). */
  readonly minutes?: number;
  readonly now?: number;
}

/** The list a block is sent as. */
export function blockList(ask: BlockAsk): ListDraft {
  const button = (ask.button ?? '').trim().slice(0, BLOCK_RULES.button);
  const tick = button === '' ? 'locked' : ask.confirmed ? 'free' : 'ask';
  return {
    id: ask.id, player: ask.player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, takeover: true,
    block: button === '' ? {} : { button },
    ...(ask.minutes ? { clock: { start: ask.now ?? Date.now(), minutes: ask.minutes, autoReject: true as const } } : {}),
    errands: [{ words: ask.text.trim().slice(0, BLOCK_RULES.text), tick }],
  };
}

/**
 * A block holds the whole game (ft_Y_17.AC44): while one is sent or on for any player, the game is not played under any
 * other player either (one made new included); only a power user plays on, and the management screens stay reachable.
 * `now` lifts a timed block as `takeoverList` does.
 */
export function gameBlock(book: ErrandBook, now?: number): ErrandList | undefined {
  for (const player of book.players) {
    const list = takeoverWaiting(book, player.id) ?? takeoverList(book, player.id, now);
    if (list?.block) return list;
  }
  return undefined;
}

