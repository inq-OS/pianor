import type { TrialAnswer } from './io/admin/trialKeeper';

/**
 * The question when a System config trial's time is up (ft_1_63 rule 9): save the values, try them 15 minutes more, or
 * revert, which is chosen by itself when the countdown ends. A plain box over the page, in the game and on the System config
 * page alike (d338: sharp text, the grown-ups' layer); the keeper reverts at the deadline even if the box is gone.
 */
export interface TrialWords {
  title: string;
  /** With `{seconds}` for the countdown. */
  revert: string;
  more: string;
  /** Left out where the question is not the grown-up's to save (the game, ft_1_63 rule 9): Save stays on the System config page. */
  save?: string;
}

export interface TrialPromptLook {
  font: string;
  back: string;
  ink: string;
  accent: string;
}

const PROMPT_ID = 'system-trial-prompt';

/**
 * Shows the question until `revertAt` (ms since 1970), or takes it down with null. Each press answers once; the countdown
 * counts on the page's clock.
 */
export function showTrialPrompt(revertAt: number | null, words: TrialWords, look: TrialPromptLook, answer: (a: TrialAnswer) => void, doc: Document = document, now: () => number = Date.now): void {
  const old = doc.getElementById(PROMPT_ID);
  const oldTimer = old?.dataset['timer'];
  if (oldTimer) clearInterval(Number(oldTimer));
  old?.remove();
  if (revertAt === null) return;
  const box = doc.createElement('div');
  box.id = PROMPT_ID;
  box.setAttribute('role', 'alertdialog');
  box.style.cssText = `position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:1000;padding:14px 18px;border:2px solid ${look.accent};background:${look.back};color:${look.ink};font:16px ${look.font};box-shadow:0 2px 12px rgba(0,0,0,.4)`;
  const title = doc.createElement('p');
  title.textContent = words.title;
  // docked at the top, so the values the question is about stay in sight; nothing is focused, so a stray key answers nothing
  title.style.margin = '0 0 10px';
  box.appendChild(title);
  let done = false;
  const press = (a: TrialAnswer) => {
    if (done) return;
    done = true;
    showTrialPrompt(null, words, look, answer, doc, now);
    answer(a);
  };
  const button = (label: string, a: TrialAnswer) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset['answer'] = a;
    b.style.cssText = `margin-right:8px;font:inherit;padding:4px 10px;cursor:pointer;border:1px solid ${look.accent};background:${a === 'revert' ? look.accent : look.back};color:${a === 'revert' ? look.back : look.ink}`;
    b.onclick = () => press(a);
    box.appendChild(b);
    return b;
  };
  const revert = button(words.revert, 'revert');
  button(words.more, 'more');
  if (words.save !== undefined) button(words.save, 'save');
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((revertAt - now()) / 1000));
    revert.textContent = words.revert.replace('{seconds}', String(seconds));
    if (seconds === 0) press('revert');
  };
  tick();
  box.dataset['timer'] = String(setInterval(tick, 250));
  doc.body.appendChild(box);
}
