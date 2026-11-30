import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { emptyBook, deliverList, sendList, setPlayers, tickErrand, sendBack, type Step } from '../../src/core/errands/errands.ts';
import { keyHash } from './rules.ts';
import { HomeServer } from './server.ts';

// A pretend home for looking at the parent's page (ft_Y_17): `tsx tools/home/demo-cli.ts <pageDir> <dataDir> [empty]`.
// Serves the game's calls on 7173 and the home port on 7174, with the key it prints.
const [pageDir = 'dist/home', dataDir = 'node_modules/.cache/pianor-home/demo', mode = 'list'] = process.argv.slice(2);
const key = '0123456789abcdef0123456789abcdef';
const ok = (s: Step) => {
  if (!s.ok) throw new Error(s.why);
  return s.book;
};
let book = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'Mari' }, { id: 'p2', name: 'Jaan' }]));
if (mode === 'list') {
  book = ok(sendList(book, { id: 'l1', player: 'p1', carrier: { kind: 'visitor', id: 'ice-cream-seller' }, prize: { kind: 'errand-coins', count: 3 }, errands: [
    { picture: 'bed', words: 'Tee voodi korda', line: 'Padi ka!' }, { picture: 'dishes', words: 'Pane nõud masinasse' }, { picture: 'teeth', words: 'Pese hambaid' },
  ] }));
  book = ok(deliverList(book, 'l1'));
  book = ok(tickErrand(book, 'l1', 'e1'));
  book = ok(tickErrand(book, 'l1', 'e2'));
  book = ok(sendBack(ok(tickErrand(book, 'l1', 'e3')), 'l1', 'e3'));
}
mkdirSync(dataDir, { recursive: true });
const dataFile = join(dataDir, 'home.json');
writeFileSync(dataFile, JSON.stringify({ schemaVersion: 1, rev: 0, helper: { on: true }, keyHash: keyHash(key), errands: book }));
const home = new HomeServer({ dataFile, pageDir, localPort: 7173, homePort: 7174, listenHost: '127.0.0.1' });
createServer((req, res) => void home.local(req, res, () => { res.statusCode = 404; res.end(); })).listen(7173, '127.0.0.1');
await home.start();
console.log(`http://127.0.0.1:7174/#k=${key}`);
