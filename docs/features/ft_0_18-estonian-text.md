---
id: "ft_0_18"
title: "Estonian text in capitals"
scope: "Every word the student sees is Estonian and in capitals: a catalog per language, the letter case applied at the render boundary, the Estonian capitals Õ Ä Ö Ü Š Ž in the pixel font, Estonian piece titles where given; a player may choose English, and small letters in the characters' talk; the tests open the English game with a URL switch"
effort: "medium"
status: "in progress: built, human checks and the song titles on the Pieces page open"
completeness: 65
---
# ft_0_18: Estonian text in capitals

The whole game is in Estonian and in capitals, because the game is made for Estonian players and a beginning reader reads block capitals first. Decisions: [d081](../decisions/game.md#d081), [d086](../decisions/art.md#d086) (small capitals). Index: [FEATURES.md](FEATURES.md).

## Rules

1. Catalogs keep normal sentence case (`src/core/text/strings.et.ts`, typed, every English key has an Estonian entry with the same placeholders). The case is applied once where text is drawn (`displayText`, `PixelText`): a capital is a full capital, every other letter a small capital (d086).
2. Language: the page's is Estonian, and `?lang=en` gives the English game (`src/core/text/language.ts`); end-to-end tests open with it (`tests/e2e/helpers.ts`). A player may choose their own (rule 10).
3. Õ Ä Ö Ü Š Ž have their marks inside the capital height in the pixel font (`src/game/ui/pixel/font.ts`).
4. Estonian piece titles: optional `titles.et` in piece meta and chart (`src/core/text/pieceTitle.ts`; about two pieces in three; generated pieces get one too).
5. A new Estonian player defaults to letter naming `H` (`defaultNoteNaming`).
6. Note-name hints, finger numbers and section marks are not words and are never changed.
7. Label fit is measured (`labelFit`, `tests/e2e/button-fit.spec.ts`) over menu, settings, pieces, profiles, room, admin, credits, editor, practice and the stats screen with no saved play; results, rundown and the stats numbers need saved play and are not checked.
8. A key with a name is named in the language shown, through a string key: the space bar is `tühik` in Estonian (`key.space`, `hotkeyLabel`); letters, Shift, Enter, Esc, Tab and Ctrl are printed so on the keys and stay.
9. Labels changed for the student to check: settings `1. takt`, editor `Tühista` (undo) and `Uuesti` (redo).

10. **Each player's own texts** (AC8; `settings.text`, optional, no save bump, d069): on the settings' third page, Sound and text, the language (Estonian or English) and the letters of the characters' talk (capitals, or capitals and small letters as written). What a player has not chosen is as the page has it; letters not chosen follow the language (Estonian in capitals, English in small letters). The choice shows at once, holds from the start of the game for the player who was last open, and changes with the player (`showTextOf`, told by `ProfileService`'s `onChanged`). The language's row is named in both languages, so either reader finds the way back. The application's own screens are sharp text (d338) and always as written, so the letters change only the pixel text of the adventure. The first player of a new install, and every new one, starts from the page's language. `AX-3 provisional:` the row stands beside the sound, for the other two pages are full.

## Acceptance criteria

- **ft_0_18.AC1** With no URL switch, every screen the student reaches shows Estonian in capitals (small capitals for the letters that are lowercase in the text, d086). The English catalog and the test switch are covered by AC5.
- **ft_0_18.AC2** Every key of the English catalog has an Estonian entry (a typed catalog, `src/core/text/strings.et.ts`), with the same placeholders, and every Estonian string, as drawn, has no missing-glyph block.
- **ft_0_18.AC3** Õ Ä Ö Ü Š Ž draw as small capitals with their marks inside the capital height, with no clipping, so a label with a mark is as tall as one without (d086). [human] the font sheet is checked by a native reader.
- **ft_0_18.AC4** Piece titles and displayed content names show in Estonian where given, and fall back to the English field where not.
- **ft_0_18.AC5** `?lang=en` gives the English game; the end-to-end tests open with it (`tests/e2e/helpers.ts`).
- **ft_0_18.AC6** No text overflows its button or panel in Estonian capitals. [human] checked on screenshots.
- **ft_0_18.AC7** Note-name hints, finger numbers and section marks are unchanged. [human]
- **ft_0_18.AC8** A player chooses Estonian or English, and capitals or small letters for the characters' talk, in the settings; both show at once, are saved, hold after a restart and are that player's alone; lowercase õ ä ö ü š ž are drawn with their marks (`src/core/text/language.test.ts`, `src/game/ui/pixel/estonianFont.test.ts`, `tests/progression/profile-service.test.ts`, `tests/e2e/estonian.spec.ts`).

## TODO

Work tags ([how-we-work.md](../how-we-work.md)).

- NEEDS-HUMAN: the visual check of the screens (AC6), the native-speaker check of the wording and the font sheet (AC3), and the changed labels in rule 8.
- TODO(R2): the Pieces page lists a song by its English title in Estonian too (`PiecesScene`, which takes `song.title` and not `pieceTitle`; AC4).
- TODO(painter, R2): the settings band's loudspeaker opens Sound and text: add a letter to it, so a grown-up who reads no Estonian finds the language there.
