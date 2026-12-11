---
id: "ft_1_58"
title: "Smooth jazz: jazz manouche and cool as building blocks and pieces"
scope: "Jazz on the smooth side beside the beginner and classical material: the idioms of jazz manouche (romantic minor first) and of the cool trumpet ballad as figures, cells, cadences, textures and harmony frames the phrase generator, the templates and the concept characters draw on; chromatic steps, harmonic minor, swing feel and a style's weights in the generator; whole pieces where the law lets them, the rest private"
effort: "large"
status: "planned: sources searched and the plan written; nothing built"
completeness: 5
depends_on: ["core_21", "core_01", "ft_Y_22"]
---
# ft_1_58: Smooth jazz

Index: [FEATURES.md](FEATURES.md). Plan, sources, idioms and slices: [program-jazz.md](../architect/program-jazz.md). Sources and where each may live: [d365](../decisions/game.md#d365).

AX-0: a style is learned by reading and playing its notes; the idioms join the repository the generator draws from, so every exchange and drill can carry them. AX-1: chromatic and swung phrases come in only where the student's levels hold their notes.

## Rules

1. **Building blocks first:** each idiom of program-jazz section 3 is a short shape in the template repository (core_21), entered by hand with the style it belongs to as its reason (as rule 14 of core_21 does for a ladder level), never a quoted phrase of a recording or a protected tune.
2. **Chromatic steps:** a figure step may leave the key by a half step; the made note is spelled by the key (sharp in a sharp key and going up, flat in a flat key and going down, AX-3 provisional) and its accidental is read on the reading ladder like any other.
3. **Harmonic minor:** a minor key may be drawn with its raised seventh where the reading level holds the accidental.
4. **A style's weights:** a request may name a style (`manouche`, `cool`); its templates are drawn likelier (`STYLE_WEIGHT`, AX-3 provisional) and its company rules hold (cool: range within an octave and a half).
5. **Swing feel:** a piece or made pair marked swing plays its even eighths long and short (`SWING_RATIO` 2 to 1, AX-3 provisional); the staff shows the mark and even eighths; Tempo mode judges an eighth at either place.
6. **Pieces:** only the public-domain and our own; a tune in the public domain in the EU but protected in the US stays in `private/pieces/` on the player's computer (d365).

## Acceptance criteria

- **ft_1_58.AC1** A figure with a chromatic step is read, reflected and drawn; the made note is spelled by the key and the pair's demand holds its accidental.
- **ft_1_58.AC2** A harmonic minor pair plays its raised seventh and ends on the minor home note.
- **ft_1_58.AC3** A request naming a style draws its templates in a larger share than one without, and the cool style's pairs stay within an octave and a half.
- **ft_1_58.AC4** A swing piece plays each pair of even eighths 2 to 1 and Tempo mode judges an eighth right at its even or its swung place.
- **ft_1_58.AC5** Every committed piece of the style carries a public-domain or own licence; the private ones are not in the repository.
- **ft_1_58.AC6** The by-ear board of each style passes (no more than four of twenty refused) [human].

## TODO

- TODO(R2): slices 2 to 9 of program-jazz section 5.
- NEEDS-HUMAN: which pieces come first (program-jazz section 7).
