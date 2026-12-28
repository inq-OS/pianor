/**
 * What a pull request is told the moment one of its browser tests has failed for good (both tries), while the rest of the run
 * goes on (docs/testing.md section 10): one comment a part of the run, to which its later failures are added. A part writes only
 * its own comment, because two that add to one text at the same moment lose each other's words. Pure: no file or network access.
 */
import type { TestRecord } from './runLog.ts';

export interface RunPlace {
  /** The Actions run, and which try of it this is (a second try plays the failed parts again). */
  run: string;
  attempt: number;
  /** Which part of the run plays here, `3/10`. */
  part: string;
  /** The run's page. */
  url: string;
}

const marker = (at: RunPlace): string => `<!-- browser-test-failed run=${at.run} try=${at.attempt} part=${at.part} -->`;
const FOOTER = '\n\n---\n_Written by the browser tests while they run (`tools/e2e/tellNow.ts`)._';

/** Text as code: nothing in it is read as Markdown, as a mention or as the end of the code. */
const code = (text: string): string => `\`${text.replace(/[`\s]+/g, ' ').trim()}\``;

const line = (test: TestRecord): string =>
  `- ${code(`${test.file}:${test.line}`)} ${code(test.title)}: ${code(test.error || 'no message')}`;

/** Whether `body` is the comment of this part of this run. */
export const isOf = (body: string, at: RunPlace): boolean => body.startsWith(marker(at));

/** The comment for the part's first failure. */
export function firstWords(at: RunPlace, test: TestRecord): string {
  const next = at.attempt === 1
    ? 'Not caused by this change: leave it; after a CI run the failed parts are played once more by themselves.'
    : `This is try ${at.attempt} on a new machine, so chance is less likely.`;
  return [
    marker(at),
    `**A browser test failed twice in a row (part ${at.part}); the rest of [the run](${at.url}) goes on.** Red on main already: not listed here.`,
    '',
    `Caused by this change: start on it now. Push once the run has shown what else fails, or at once if the cause is broad; a push stops this run. ${next}`,
    '',
    line(test),
  ].join('\n') + FOOTER;
}

/** The comment with one more failure under the others. */
export function withMore(body: string, test: TestRecord): string {
  const more = line(test);
  if (body.includes(more)) return body;
  const end = body.lastIndexOf(FOOTER);
  return end < 0 ? `${body}\n${more}` : `${body.slice(0, end)}\n${more}${body.slice(end)}`;
}
