import amaniOp15 from '../../content/books/amani-op15.json';
import bachAnnaMagdalena from '../../content/books/bach-anna-magdalena.json';
import bartokForChildren1 from '../../content/books/bartok-for-children-1.json';
import bartokForChildren2 from '../../content/books/bartok-for-children-2.json';
import beyerOp101 from '../../content/books/beyer-op101.json';
import burgmullerOp100 from '../../content/books/burgmuller-op100.json';
import clementiOp36 from '../../content/books/clementi-op36.json';
import czernyOp599 from '../../content/books/czerny-op599.json';
import czernyOp792 from '../../content/books/czerny-op792.json';
import czernyOp821 from '../../content/books/czerny-op821.json';
import czernyOp840 from '../../content/books/czerny-op840.json';
import duvernoyOp176 from '../../content/books/duvernoy-op176.json';
import enckhausenOp76 from '../../content/books/enckhausen-op76.json';
import fuchsOp47 from '../../content/books/fuchs-op47.json';
import gadeOp36 from '../../content/books/gade-op36.json';
import gretchaninovOp98 from '../../content/books/gretchaninov-op98.json';
import gurlittOp101 from '../../content/books/gurlitt-op101.json';
import gurlittOp74 from '../../content/books/gurlitt-op74.json';
import gurlittOp82 from '../../content/books/gurlitt-op82.json';
import hellerOp119 from '../../content/books/heller-op119.json';
import hellerOp138 from '../../content/books/heller-op138.json';
import hillerOp79 from '../../content/books/hiller-op79.json';
import hummelOp52 from '../../content/books/hummel-op52.json';
import huberJugendalbum from '../../content/books/huber-jugendalbum.json';
import kohlerOp190 from '../../content/books/kohler-op190.json';
import kuhlauSonatinas from '../../content/books/kuhlau-sonatinas.json';
import lemoineOp37 from '../../content/books/lemoine-op37.json';
import mendelssohnOp72 from '../../content/books/mendelssohn-op72.json';
import oestenOp61 from '../../content/books/oesten-op61.json';
import scharwenkaOp62 from '../../content/books/scharwenka-op62.json';
import schumannOp15 from '../../content/books/schumann-op15.json';
import schumannOp68 from '../../content/books/schumann-op68.json';
import sonatinasAndRondos from '../../content/books/sonatinas-and-rondos.json';
import streabbogOp63 from '../../content/books/streabbog-op63.json';
import tchaikovskyOp39 from '../../content/books/tchaikovsky-op39.json';
import turkHandstuecke1 from '../../content/books/turk-handstuecke-1.json';
import turkHandstuecke2 from '../../content/books/turk-handstuecke-2.json';
import vogtOp133 from '../../content/books/vogt-op133.json';
import { loadOriginalBook, type OriginalBook } from '../core/books/originalBook';

/** The old teaching books on the stack by the room's door (ft_1_59 rule 8), the one with the easiest start on top: those the game has at least half the numbers of. */
export const ORIGINAL_BOOKS: readonly OriginalBook[] = [
  beyerOp101, gurlittOp82, kohlerOp190, czernyOp599,
  turkHandstuecke1, turkHandstuecke2, bartokForChildren1, bartokForChildren2,
  gretchaninovOp98, duvernoyOp176, oestenOp61, streabbogOp63,
  lemoineOp37, schumannOp68, gurlittOp101, bachAnnaMagdalena,
  fuchsOp47, enckhausenOp76, burgmullerOp100, gurlittOp74,
  hummelOp52, tchaikovskyOp39, czernyOp792, czernyOp821,
  vogtOp133, hellerOp119, scharwenkaOp62, hellerOp138,
  hillerOp79, gadeOp36, clementiOp36, sonatinasAndRondos,
  huberJugendalbum, kuhlauSonatinas, czernyOp840, mendelssohnOp72,
  amaniOp15, schumannOp15,
].map(loadOriginalBook);

export const originalBook = (id: string): OriginalBook | undefined => ORIGINAL_BOOKS.find((b) => b.id === id);
