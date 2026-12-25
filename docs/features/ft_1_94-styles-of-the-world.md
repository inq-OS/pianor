---
id: "ft_1_94"
title: "Styles: flamenco, bossa nova, tango, musette and others"
scope: "Twelve styles of music the band can play in: flamenco rumba and soleá, bossa nova, tango, klezmer, valse musette, French chanson, labajalg, choro, blues, ragtime and noir jazz, each with its rhythm, bass, meter, tempo and chords; chosen in the backing tracks, with hand percussion; later in the island's evenings and in passages and pieces the student reads"
effort: "large"
status: "built: the twelve styles as ways of playing in the backing tracks, over their own chords, the player's or a song's; the maintainer liked a clip of each; hand claps, shaker, box drum and sticks beat with seven of them; a rumba and a musette waltz for the island's players are written and tested, not yet called by an evening; twelve pieces of our own for two hands, one a style, are in the piece book, each with a beginner's version, and a course goes through them; left: that evening, island tunes in the other styles, brushes for noir, passages to read"
completeness: 70
depends_on: ["ft_1_81"]
---
# ft_1_94: Styles

Release R2. Index: [FEATURES.md](FEATURES.md). What makes each style known, with sources and how sure they are, is in [music-styles.md](../knowledge/music-styles.md). Swing guitars, a walking bass and jazz phrases to read are [ft_1_81](ft_1_81-backing-tracks.md)'s and [ft_1_58](ft_1_58-smooth-jazz.md)'s.

AX-0: a style is learned by playing in it: its rhythm in the left hand, its scale in the right. AX-2: a rumba is a reason to sit down at the piano.

## Rules

1. **A style is rows of signs** (`src/core/backing/figures.ts`): what the chords and the bass do in each small step of one, two or four bars, with its meter, its tempo and what plays the chords. A new style is a few lines there, its chords in `content/backing/progressions.json` and its name in both languages.
2. **A new chord begins on its root** and is always heard: where the row has no bass or no stroke while it lasts, it gets one; a chord that stays lets the bass go on to its fifth, third or sixth as the row says. Every note is the chord's own but the blues bass's sixth.
3. **It is chosen where the other ways of playing are,** in the backing screen's menu "How it is played", by name.
4. **On a track of the player's own** a style brings its meter, tempo and instrument. It brings its own chords too while the track is one progression nobody has changed; chords set by hand, and a form of several sections, stay, their bars shared out anew in the new meter. Undo takes it all back at once. A style whose meter would make the track longer than can be kept cannot be picked.
5. **A song keeps its meter, tempo and chords,** so it is offered only the styles in its meter: a waltz can be a musette, no rumba.
6. **The style's own chords** stand in the menu of progressions while the track is played in it.
7. **The title names the way of playing and the meter,** "My tracks: Tango, 4/4": the styles share one picture on the settings bar. In the menu they stand apart from the plain ways. Soleá is written "Soleares" there, its other name, for the pixel font has no "á".
8. **Hands beat beside the band** in the styles that have them (`taps` in `FIGURES`; `src/io/audio/Taps.ts`): claps and a box drum in the rumba, claps in the soleares, hard on its five accents, shaker and sticks in the bossa, a shaker in choro and blues, the box drum in klezmer and as the foot on the floor in the labajalg. Tango, musette, chanson and ragtime are played without. A beat is placed by the moment it first comes near its loudest, for a shaker takes about 30 to 45 ms to get there. While the attached keyboard plays the band they are silent (ft_1_81 rule 22), and under a song's page in practice there are none: the student counts there.
9. **A tune in a style for the island** (`content/styles/tunes.json`: parts with their chords and notes, and a form) is played by one with the tune over another's guitar or harp, or by a guitar alone (`src/core/band/styleTune.ts`). What lies under it is the style's own rows, so it sounds as on the student's track. A guitar alone plays them with the whole hand in the bars without a tune; under the tune the thumb has the bass and two soft strings fill where the tune strikes nothing, never above it, and no low fret is held under a high note. A phrase of four bars swells to its third; a blown tune holds its last note over the last chord. Accordions play no chords there: their long notes blur the tune. The tunes are ours, a minute and a half to two minutes, cut every four bars so somebody can leave. There are four: a rumba and a slow bossa ("Rain on Six Strings", for a rainy evening) for a guitar alone, a French waltz for the accordion over a guitar, and an Estonian waltz for a harmonica or fiddle over a harp or guitar, whose first part is the piece "Barn Floor", so the student can hear on the island what they can learn to play. Which evening calls them is ft_1_82 rule 24.
10. **A piece in each style:** twelve of our own for two hands (level 7, open from level 6), a tune in the right hand over the rhythm that makes the style in the left, simple enough for one hand: `fire-circle` (rumba, three, three and two), `dry-well` (soleares, chords on 3, 6, 8 and 10 of twelve), `warm-sand` (bossa nova, its two-bar pattern), `two-chairs` (tango, the habanera bass), `button-dance` (klezmer, home on the fifth's major chord), `barn-floor` (labajalg, one and three), `paper-lamps` (valse musette), `quick-kettle` (choro), `late-ferry` (twelve-bar blues, a shuffle of fifths and sixths), `cracked-teacup` (ragtime, a stride), `wet-street` (noir, two chords a bar), `grey-umbrella` (chanson, a broken waltz). Each keeps its chords, so the band can play under it, and has its style's tag. Blind readers marked them.
11. **A beginner's version of each** (level 6, `<id>-beginner`), the same song in the book (ft_1_80): the tune on the beats, one note at a time, over the style's bass in single notes, a fifth slower. Three-three-two, the soleares accents and the blues walk stay in the left hand, the tango has the four even beats of its marcato and the bossa a plain half of its pattern; choro and ragtime are written in quarters and keep one short-long-short figure in the tune, the blues in swung eighths.
12. **The course "Twelve styles"** (`content/curricula/styles.json`), a shipped plan the teacher gives from the Plans page (core_16): for a student at level 6: three beats, off the beat, dark scales, blues, night chords, each with its lessons first and then the beginner's pieces built on them; then the full pieces, the ones with a plain bass and chords first. What a lesson asks from before the course (note values, eighth notes, ties, triads and the like) is not in it, as in the manouche course (ft_1_58 rule 11). Nothing in it is locked.

`AX-3 provisional:` the order of the course; the numbers of `styleTune.ts`; the rows, tempos, instruments and hands of `FIGURES`; that the labajalg leans on one and three.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | (built) Twelve styles in the backing tracks | medium |
| 2 | (built) Hand percussion from free recordings: claps, shaker, box drum, sticks; brushes for noir wait for a free recording | simple |
| 3 | The styles on the island: (built) a rumba for one guitar and a waltz for accordion and guitar; an evening that calls their players, with [ft_1_82](ft_1_82-characters-hum.md); then tunes in other styles | medium |
| 4 | (built) The tunes of the sketches as pieces for two hands | medium |
| 5 | (built) Beginners' versions and a course through the styles | medium |
| 6 | Read in a style: First sight passages, the left hand of each style by steps | large |

- IDEA: brushes on a snare for noir jazz; FreePats' set has none.
- TODO(R2): the labajalg's accents from an Estonian source.
- NEEDS-HUMAN: how the twelve pieces lie under the hands on the EZ-220.
- NEEDS-HUMAN: how the twelve sound in the game, on the computer's guitar and on the EZ-220's piano.

## Acceptance criteria

- **ft_1_94.AC1** Every style's rows fill whole bars, bass and chords come round together, and the known ones have their accents: rumba in three, three and two, soleá on 3, 6, 8, 10 and 12, bossa on its two-bar pattern.
- **ft_1_94.AC2** Every style plays its own chords as a track that is kept and heard, a new chord on its root, and no two styles are the same.
- **ft_1_94.AC3** Chords set by hand stay under a style, in its meter; a progression nobody changed gives way to the style's own; undo brings both back.
- **ft_1_94.AC4** From the menu a student opens their own tracks, picks a style by name, hears it and finds it again later; a song offers only the styles of its meter.
- **ft_1_94.AC5** Claps, shaker, box drum and sticks beat in whole bars with the styles that have them, each heard on its time, no two strokes in a row the same recording, and stop with the band.
- **ft_1_94.AC6** A tune in a style is heard whole in the order of its form over the style's rhythm, by those who can play it, every note where its instrument sounds like itself and where a hand can hold it, in a minute and a half to three; one alone keeps the rhythm under it.
- **ft_1_94.AC7** Each of the twelve pieces is our own, approved and tagged with its style, keeps a chord for every bar, and has its style's rhythm in the left hand (`tools/piece/stylePieces.test.ts`).
- **ft_1_94.AC8** Each piece has a beginner's version of the same title and chords, one note a hand at a time, slower and with fewer notes (`tools/piece/stylePieces.test.ts`).
- **ft_1_94.AC9** The course teaches what a style asks before its first piece, no lesson before one it needs, and each beginner's piece before the full one; a teacher gives it to a student, whose road then shows it (`src/game/road/shippedPlans.test.ts`, `tests/e2e/teacher-plans.spec.ts`).
