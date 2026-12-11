---
id: "ft_1_58"
title: "Smooth jazz: jazz manouche and cool as building blocks and pieces"
scope: "Jazz on the smooth side beside the beginner and classical material: the idioms of jazz manouche (romantic minor first) and of the cool trumpet ballad as figures, cells, cadences, textures and harmony frames the phrase generator, the templates and the concept characters draw on; chromatic steps, harmonic minor, swing feel and a style's weights in the generator; whole pieces where the law lets them, the rest private"
effort: "large"
status: "slices 2, 3, 5 and 5a built: style figures entered by hand (nine of jazz manouche, five of cool) with chromatic steps spelled by their letters, drawn by the phrase generator when a request names a style, every such pair playing one; manouche plays minor keys as harmonic minor where the raised seventh is read; swing feel (core_09.AC80) and staccato, accent and fermata (core_09.AC79) are read, heard, judged and drawn; Guitar Pro tabs are read into notes (rule 7); a beginner arrangement of a score or tab is written by `piece:import --beginner` (rule 8); the cool range, a swing flag on made pairs, chord symbols, text tabs, the pieces and the characters are planned"
completeness: 35
depends_on: ["core_21", "core_01", "ft_Y_22"]
---
# ft_1_58: Smooth jazz

Index: [FEATURES.md](FEATURES.md). Plan, sources, idioms and slices: [program-jazz.md](../architect/program-jazz.md). Sources and where each may live: [d365](../decisions/game.md#d365).

AX-0: a style is learned by reading and playing its notes; the idioms join the repository the generator draws from, so every exchange and drill can carry them. AX-1: chromatic and swung phrases come in only where the student's levels hold their notes.

## Rules

1. **Building blocks first:** each idiom of program-jazz section 3 is a short shape in `content/templates/style-figures.json` (kind `style-figures`), entered by hand with its style and idiom as its reason (as rule 14 of core_21 does for a ladder level), never a quoted phrase of a recording or a protected tune. A style figure holds its letters (`steps`), each note's semitones from its `anchor` note (null where the scale gives it), the scale `degrees` its anchor may sit on and the `mode` of key it is played in; its id is its shape (`sty-u2-u4-u5-a0-0-3-7-9`, the minor-sixth arpeggio).
2. **Chromatic steps:** a note is spelled by its letter, moved by the half step its semitones ask, so a rising approach is sharpened and a falling one flattened; a placement is kept only where every note is a single sharp, flat or natural the company reads (the sharps and flats of reading levels 16 and 17 and up). The made pair's ABC writes the accidental and, later in the bar, the natural or sign back.
3. **Harmonic minor:** a manouche request plays a minor key as harmonic minor where every seventh of the scale the student reads is also read raised; the seventh is raised wherever it sounds (its sign written in each bar), so the leading note falls to the home note in the answer's cadence. Other requests keep the natural minor.
4. **A style's weights:** a request may name a style (`manouche`, `cool`); its figures join the draw as figures met in `STYLE_FIGURE_PIECES` pieces (AX-3 provisional), the chain keeps only tunes that play at least one of them, the keys are those where one can be placed, and manouche draws a minor key as often as C (`MANOUCHE_MINOR_WEIGHT`, AX-3 provisional). Without a style none is drawn. Planned: the cool style's company rule (range within an octave and a half).
5. **Swing feel:** a piece or made pair marked swing plays its even eighths long and short (`SWING_RATIO` 2 to 1, AX-3 provisional); the staff shows the mark and even eighths; Tempo mode judges an eighth at either place.
6. **Pieces:** only the public-domain and our own; a tune in the public domain in the EU but protected in the US stays in `private/pieces/` on the player's computer (d365). The guitarist's own ballads come first (Nuages, Manoir de mes rêves, Anouman), private.
7. **Guitar tabs as a source:** openly found tabs and Guitar Pro files of the guitarist's tunes and recorded solos (his own works, EU public domain like his tunes) are kept and mined in `private/` only. The reader (built for Guitar Pro 3 to 8: `.gp3`, `.gp4`, `.gp5`, `.gpx`, `.gp`; `tools/import/guitarpro.ts`, parsed by `guitarpro-parser`) writes each track with pitches as one part of the score `piece:import` reads, a guitar or bass written an octave above its sound as its staff has it, spelled in the tab's key, its eighth-note triplet feel read as swing; muted notes are left out, bends, slides, hammer-ons, harmonics and trills play as the fretted note, and each is counted in the warnings; an overfull bar is cut at its bar line. `npm run tab:survey` measures it on a folder of tabs. Planned: text tabs; the idioms found across several solos become style figures.
8. **Beginner arrangements:** `piece:import -- <score or tab> --beginner` writes the chosen part's tune one note a beat (`--grid eighth`: an eighth): the note struck on the beat, else the note held into it (an anticipation moves onto its beat), else the first struck inside it; the top note of a chord (a run's last note held into the next beat is struck again there); runs, triplets, graces and ornaments fold into the beat's note; a pick-up shorter than the grid keeps its note. `--rh p1s1,p3s1` takes the tune from several parts in order, a later part heard only where those before it play nothing (the melody passes between instruments in a band's tab). The tune keeps one band: a note more than a major sixth from the one before moves by octaves to the nearest place, and every note lies in G3 to C6. With `--chords "Am7b5 D7 | G6 | %"` (bar by bar, a bar's chords sharing it evenly, `%` the chord before) the left hand plays each chord's bass note (the root, or the note after a slash) in E2 to D#3 (`--lh` is refused: the left hand comes from the chords). The arrangement starts a draft like any import; the person tunes it by hand. `AX-3 provisional:` the grid, the bass range, the top note as the tune, the sixth and the G3 to C6 band; TODO(R2) a chromatic note spelled as the tab spells it (B flat read as A sharp in D major), not by its harmony; TODO(R2) a gentler left hand (root and fifth) once the student reads the bass clef well.

## Acceptance criteria

- **ft_1_58.AC1** A figure with a chromatic step is read and drawn; the made note is spelled by its letter with one sharp, flat or natural the company reads, and the pair passes every check of a made pair.
- **ft_1_58.AC2** A harmonic minor pair plays its raised seventh and ends on the minor home note.
- **ft_1_58.AC3** A request naming a style plays one of its figures in every pair; one without a style plays none, the same pairs as before the style figures existed.
- **ft_1_58.AC7** The cool style's pairs stay within an octave and a half.
- **ft_1_58.AC4** A swing piece plays each pair of even eighths 2 to 1 and Tempo mode judges an eighth right at its even or its swung place (`src/core/chart/swing.test.ts`; built for pieces, made pairs not yet marked swing).
- **ft_1_58.AC5** Every committed piece of the style carries a public-domain or own licence; the private ones are not in the repository.
- **ft_1_58.AC8** A Guitar Pro tab is read into a chart: each track with pitches a part, a guitar written an octave above its sound in the tab's key, ties and chords kept, the triplet feel read as swing, what the piano cannot play counted in the warnings, a pick-up bar short and an overfull bar cut.
- **ft_1_58.AC9** A beginner arrangement keeps the note on each beat, folds a run or triplet into it, moves an anticipation onto its beat, takes a chord's top note, keeps the tune in one band, takes it from several parts in order, and gives the left hand each chord's bass note low for its share of the bar, saying when the chords and bars do not match (`src/core/import/beginner.test.ts`, `tools/import/piece.test.ts`).
- **ft_1_58.AC6** The by-ear board of each style passes (no more than four of twenty refused) [human].

## TODO

- TODO(R2): slices 4 and 6 to 9 of program-jazz section 5; text tabs in the tab reader (rule 7).
- TODO(R2): a by-ear board per style (AC6).
- TODO(R2): the tab reader refuses a whole tab where `guitarpro-parser` is strict: a hammer-on with no later note on its string (GP7), a note with no fret (GP5); 2 of 33 tabs on the maintainer's computer. Play the first as struck and leave the second out, through a fix upstream or a retry.
- IDEA: tabs in the game: a piece shown as guitar tab beside or instead of the staff, for a student who also plays guitar.
