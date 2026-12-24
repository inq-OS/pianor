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

[wait trial-end]
at      = plaza 170 228 62 38
after   = shed-marks shed-knock shed-sound
clue.et = Siit edasi pole veel midagi.
clue.en = There is nothing further on yet.
