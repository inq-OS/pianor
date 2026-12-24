/**
 * The first step of the CI `static checks`, `unit tests` and `art rules` jobs (d090): with `PR_BASE` set (a pull request), compares the head
 * with `origin/<PR_BASE>`; prints whether code changed and writes `CODE=true|false` to the file `GITHUB_ENV` names, so
 * the later steps can skip. Node built-ins only and no shell syntax, so it runs the same on any runner
 * and on Linux.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { artChanged, codeChanged, musicChanged } from './codeChanged.ts';

const base = process.env['PR_BASE'];
// a renamed file counts under both names: a piece moved out of a folder a job reads changes that folder
const files = base ? execFileSync('git', ['diff', '--name-only', '--no-renames', `origin/${base}...HEAD`], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean) : null;
const code = codeChanged(files);
const music = musicChanged(files);
const art = artChanged(files);
console.log(`code=${code} music=${music} art=${art}`);
const env = process.env['GITHUB_ENV'];
if (env) appendFileSync(env, `CODE=${code}\nMUSIC=${music}\nART=${art}\n`);
