/** The styles' cells and chords as the game ships them (ft_1_58 rule 1), for tests that make passages. */
import bluesJson from '../../content/solo/blues-cells.json';
import coolJson from '../../content/solo/cool-cells.json';
import manoucheJson from '../../content/solo/manouche-cells.json';
import waltzJson from '../../content/solo/waltz-cells.json';
import formsJson from '../../content/solo/style-forms.json';
import type { StyleBook } from '../../src/core/sight/stylePassage';
import { loadCells } from '../../src/core/solo/cells';
import { loadForms } from '../../src/core/solo/chorus';

export const styleBook: StyleBook = { cells: { manouche: loadCells(manoucheJson), cool: loadCells(coolJson), blues: loadCells(bluesJson) }, waltz: loadCells(waltzJson), forms: loadForms(formsJson) };
