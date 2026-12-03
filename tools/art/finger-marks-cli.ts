import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fingerMarksSheet } from './fingerMarksSheet.ts';

/** `npm run art:finger-marks -- [file]`: writes the finger marks preview (ft_1_44 slice 0) as a PNG, by default `test-logs/art/finger-marks.png`. */
const file = process.argv[2] ?? 'test-logs/art/finger-marks.png';
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, fingerMarksSheet());
console.log(`wrote ${file}`);
