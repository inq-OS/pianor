# A trial of the machinery, not a part of the story: the maintainer writes that. How to write a part: docs/authoring/au12-story.md
[part trial]
version = 1
open    = no

[puzzle shed-door]
at      = plaza 188 214 40 44
tool    = lamp 1
play    = rhythm 1 1 2 | 1 1 1 r1
clue.et = Uksel on märgid.
clue.en = There are marks on the door.
done.et = Uks on lahti.
done.en = The door is open.

[wait trial-end]
at      = plaza 188 214 40 44
after   = shed-door
clue.et = Siit edasi pole veel midagi.
clue.en = There is nothing further on yet.
