---
id: "au13"
summary: "Tunes of the student's band (`content/band/<id>/`): four jobs at two levels in one ABC file, cut into eight one-hand pieces and two for both hands"
---
# au13: Tunes of the band

Part of [piece authoring](AUTHORING.md). What a band is: [ft_1_83](../features/ft_1_83-students-band.md). The example is `content/band/up-she-rises/`, with a pick-up `content/band/greensleeves/`.

One folder a tune, `content/band/<id>/`, with two files. The compiler cuts it into eight pieces, `<id>-<part>`, which are learned, judged and paid as any piece is; they are found by their ids and stand in no list. It also puts the tune over its chords as two pieces for both hands, `<id>-both` and `<id>-both-full`, at the lowest level each fits; a tune whose hands fit no level is refused.

`tune.abc`: one file with eight voices, in the [ABC subset](au02-abc-subset.md) of a piece. The game shows one voice at a time, so each reads well alone.

| Voice | Hand | Keys | What it is |
|---|---|---|---|
| `tune`, `tune-full` | right | C4 to C6 | the melody; full: its own quicker rhythm |
| `second`, `second-full` | right | G3 to G5 | a voice under the tune, mostly thirds and sixths; full: moves on its own |
| `chords`, `chords-full` | left | C3 to E4 | whole chords, held; full: a figure |
| `bass`, `bass-full` | left | C2 to G3 | the pulse; full: walks to the next chord |

`tune.meta.json`: `schemaVersion` (1), `id`, `title`, `titles`, `status`, `phrases`, `chords` (needed here: one entry a bar, as [au01](au01-piece-files.md) says), `styles`, `source` and `license` mean what they do in a piece; `levels` gives each of the eight voices the level it is linted against.

**One round** is 8 to 16 bars, with no repeat: the band plays it round and round, so the last bar leads into the first, and it can also end there. A song that begins before the bar keeps its pick-up beside them, the tune's alone, and its last bar is short by as much (au02).

**Any band must sound right.** Whoever is missing is missing, so a tune is not whole only when all play: any one voice, and any two of different jobs, stand by themselves. A first-year student plays one of them at level 2 or 3, so the band's tunes hold some with a plain voice that easy (the bass of Up She Rises, the tune of Ode to Joy, the second voice of Jingle Bells); not every tune must.

`npm run piece:lint` reads these folders too. It lints each voice as a piece, then holds every two voices of different jobs against each other (`src/core/band/fit.ts`); where no two clash, no band does. It refuses:

- voices of unlike length, or a note outside the keys above;
- a note at the start of a chord, or held for more than two beats, that is not of the chord;
- two notes a half step apart (in any octave) on a beat, or for a beat or more, unless the chord itself has both;
- the bass over a note of the chords, or a whole step under one on a beat;
- two voices that go in octaves for more than three beats of moving notes;
- a last note that is not of the last chord;
- a bar in which every plain voice holds one note.

Then as for any piece: `npx tsx tools/analysis/autoplay-sweep-cli.ts --check content/band/<id>`, and the `piece-reviewer` agent reads each voice, some bands and the turn from the last bar to the first, before `status` becomes `approved` ([au08](au08-approval.md)). Only tunes free in the European Union and the United States ([d365](../decisions/game.md#d365)).
