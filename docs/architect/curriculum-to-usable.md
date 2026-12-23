# The curriculum, from core to usable

What is left of making the curriculum programme ([program-curriculum.md](program-curriculum.md)) usable end to end. **Usable** means a player, a teacher or a power user reaches it from the menu in the running game, proven by an end-to-end test that starts at the menu; merged core code is not usable on its own.

Built and reached from the menu: plans given by the teacher, tests on the road, the starter, assignments in the room, review nodes, the teacher's marks and recall cards, lessons in blocks with short forms, the studio with its lessons desk and Play this step, and finger marks on the keys.

Each piece below is built failing test first, with the before-pr skill and a fresh reviewer; a piece that adds or moves a control has the ergonomics review (d293). Screens are plain, in the application layer (d338), every choice a child makes shown as a picture, every commit previewed (d286); the painter dresses them later. Sizing is the model and effort a fresh thread would take the piece with (d340).

| Piece | Features | Size | Done when (end-to-end, from the menu) |
|---|---|---|---|
| **Marks on the staff**: bracket, box, arrow, numeral, colour on a note head, free strokes, and the studio's drawing tools. | ft_1_44 slice 3 | Opus, high | a mark drawn in the studio shows on the staff of the lesson screen |
| **Variants**, See it as, stale texts, on the studio's lessons desk. | ft_1_43 slice 2, core_17 slice 3 | Opus, medium | a player's variant plays without its hidden block |
| **The plans desk**, then the give desk, then live mode. | ft_1_43 slices 3 to 5 | Opus, high | per slice |

## Not here

- The base course's year 1 as a plan waits on the mapping of its strands to topic ids ([base-curriculum.md](base-curriculum.md) section 3).
- Hardware checks and playtests (`NEEDS-HUMAN`), and the painter's dressing of every new page.
