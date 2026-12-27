# A trial of the machinery, not a part of the story: the maintainer writes that. How to write a part: docs/authoring/au12-story.md
[part trial]
version = 1
open    = no

[puzzle shed-marks]
at      = plaza 170 228 62 38
tool    = lamp 1
play    = rhythm 1 1 2 | 1 1 1 r1
clue.et = Siin on märgid.
clue.en = There are marks here.
done.et = See avanes.
done.en = It opened.

[puzzle shed-knock]
at      = plaza 170 228 62 38
after   = shed-marks
tool    = mallet 1
play    = rhythm 2 1 1 | 1 1 2
clue.et = See ootab seda rütmi.
clue.en = It waits for this rhythm.

[puzzle shed-sound]
at      = plaza 170 228 62 38
after   = shed-marks shed-knock
tool    = shell 1
play    = notes C4 D4 E4 C4 | E4 D4 C4:2
clue.et = See ootab neid noote.
clue.en = It waits for these notes.

[puzzle net-reach]
at      = plaza 100 228 50 36
tool    = rope 1
play    = notes C4 D4 C4 A4 | G4 E4 C4+C5:2
clue.et = See ootab pikki haardeid.
clue.en = It waits for long reaches.

[puzzle bunting-chords]
at      = plaza 60 312 100 36
tool    = flags 1
play    = chords C:2 F:2 | G:2 C:2
clue.et = See ootab neid akorde.
clue.en = It waits for these chords.

[puzzle bunting-tune]
at      = plaza 440 316 90 32
tool    = tune-book 1
play    = piece twinkle-twinkle
clue.et = See ootab tervet lugu.
clue.en = It waits for a whole tune.

[wait trial-end]
at      = plaza 170 228 62 38
after   = shed-marks shed-knock shed-sound net-reach bunting-chords bunting-tune
clue.et = Siit edasi pole veel midagi.
clue.en = There is nothing further on yet.
