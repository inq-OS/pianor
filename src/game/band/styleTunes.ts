import stylesJson from '../../../content/styles/tunes.json';
import { parseStyleTunes } from '../../core/band/styleTune';

/** The tunes in a style the island has (ft_1_94 rule 9), played on their evenings (ft_1_82 rule 24), validated once. */
export const STYLE_TUNES = parseStyleTunes(stylesJson);
