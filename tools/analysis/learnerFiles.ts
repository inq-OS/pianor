/** The files of the simulated learner's numbers: the game's own, and one fitted to a player, which stays under `private/` (ft_1_71 rule 10). */
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { loadLearnerNumbers, type LearnerNumbers } from '../../src/core/autoplay';

export const NUMBERS_HOME = 'content/dev/learners.json';

/** The file `--numbers` names, else the game's own; the flag with no file after it, or one that is not there, is an error. */
export function numbersFile(args: readonly string[]): string {
  if (!args.includes('--numbers')) return NUMBERS_HOME;
  const file = args[args.indexOf('--numbers') + 1];
  if (!file || file.startsWith('--') || !existsSync(file)) throw new Error('--numbers takes a file, such as private/learners.json');
  return file;
}

export const readNumbers = (file: string): LearnerNumbers => loadLearnerNumbers(JSON.parse(readFileSync(file, 'utf-8')));

/** Whether a path lies in the repository's `private/` folder, which git leaves out: the only place for what is made from a player's data. */
export const isPrivatePath = (path: string, root = process.cwd()): boolean => /^private[\\/]+[^\\/]/.test(relative(root, resolve(root, path)));
