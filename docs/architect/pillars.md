# The four pillars of play

The game is four kinds of play on one shared ground ([d354](../decisions/game.md#d354)). This page says what each pillar is for, what it owns, what it shares with the others, how they lean on each other, and which code and docs belong to it. A new feature names its pillar; a feature that fits none is questioned (AX-0). Section 5 sets the levels per concept (d355).

## 1. At a glance

| Pillar | The student's question | Direction | Why it exists | It grows by |
|---|---|---|---|---|
| **1. The sandbox** (the room) | What can I play? | the student goes to the instrument | free practice and experiment with anything musical; it shows everything the engine can do, which the other pillars then use | engine features: notation, trainers, play modes |
| **2. The teacher** (the curriculum) | What should I play this week? | the plan comes to the student | makes the school's pieces worth playing through the game; the reason the project began | plans, lessons and pieces the teacher brings |
| **3. Concept characters** | Who comes today, and what do they ask? | people come to you | teaches music as a whole: each character is a concept that rises by level, and the student's own pieces are the words they trade (d352, d353) | concepts, levels and visitors, never new places |
| **4. The adventure** | What is over there? | you go to places | makes the world feel bigger and mysterious: an homage to the early point-and-click adventure genre, painted by us, never a copy of any game | places, close-ups and islands, only when the maintainer asks for one |

AX-0 holds in every pillar: each one is reading and playing from the staff, and a note played in any pillar counts as practice everywhere.

## 2. Each pillar

### 2.1 The sandbox

**Purpose.** The student may try anything: a level 1 player may open a nocturne and learn it bar by bar, and a student who already works on several classics at school brings them all in. Nothing is locked by level, plan or story (d113, d305).

**Owns.** The room (ft_1_07), the piece book and the training piano (ft_1_12), practice and results (ft_0_09, ft_0_15, ft_0_16), learning a piece bar by bar (ft_1_32), songs (ft_1_36), the trainers (ft_0_17, ft_1_10, ft_1_29, ft_1_48, ft_1_49, ft_1_51), the circle of fifths (ft_1_28), the lesson book (ft_1_39), the piece maker (ft_1_02a to ft_1_02e, ft_1_30, ft_1_33), import (ft_Y_04), Kiur in the room (ft_1_15), the rank shield (ft_1_09).

**Never.** Waits on another pillar, asks the student for anything, or hides a feature.

**The room is private.** Only two kinds of visit enter it: the teacher who reviews the student's progress, and the deliveries of errands from home. Every other character stands in the scenes; the rest of the warden's house is to be painted for them later. Kiur lives in the room and is not a visitor. For now the teacher's helpers do not come in person: a helper is a note left behind, on the window sill or the doorstep, which the student finds and opens.

**Code and docs.** `src/game/` room, practice, learn, song, trainer, lesson and editor scenes (`room/`, `practice/`, `editor/`, `*TrainerScene.ts`, `LessonScene.ts`); `src/core/learn`, `trainer`, `sight`, `lessons`, `editor`, `song`; `docs/notation.md`, `docs/authoring/`, `docs/knowledge/theory/`.

### 2.2 The teacher

**Purpose.** The grown-ups set the direction: a plan of topics and pieces, tests on its links, the week's piece, recall of what fades. The student meets it as the road on the room's wall, Kiur's due cards and the helpers the teacher sends.

**Owns.** Evaluation and the curriculum core (core_12, core_14 to core_17), the teacher's screens (ft_1_26, ft_1_27, ft_1_34, ft_1_43, ft_1_44), the student's road (ft_1_45), Kiur on the shoulder (ft_1_46), the skill chart (ft_1_47), the teacher's cast and wanderers (ft_1_37), the teacher's helpers (ft_1_55), snippet missions (ft_Y_21), style courses (ft_Y_22), the teacher's phone and the manager's piece maker (ft_Y_18, ft_Y_19); [program-curriculum.md](program-curriculum.md), [base-curriculum.md](base-curriculum.md).

**Never.** Puts teacher-written words in a character's mouth (d326); dresses a grown-up's screen in art (d338).

**Code and docs.** `src/core/curriculum`, `knowledge`, `recall`, `plans`, `studio`, `report`; `src/game/Teacher*Scene.ts`, `teacher/`, `RoadScene.ts`, `KiurAsksScene.ts`; `src/studio/`, `src/manager/`.

### 2.3 Concept characters

**Purpose.** Characters come to the student, each standing for one musical concept (register, note values, steps and skips, a key, a rhythm), and trade question and answer phrases cut from the student's learned pieces, changed by their concept and harder with each level. The repertoire is the vocabulary and the concepts are the grammar, so the game keeps growing without new places (d353).

**Owns.** Phrases and pairs (core_18), the exchange (ft_1_21), the phrase book (ft_1_22), text by age (ft_1_23), who stands where today (ft_1_25, shared with the adventure), the admin's character dashboard (ft_1_50), the planned variation engine, concept characters, visitors, allies and concept packages; [program-concepts.md](program-concepts.md), [cast-and-phrases.md](cast-and-phrases.md).

**Never.** Needs a new painted place; rigs an exchange either way (AX-4); takes away what was earned (AX-1.1).

**Code and docs.** `src/core/exchange`, `character`, `dialogue`, `visit`, presence in `src/core/world`; `src/game/adventure/talkView.ts`, `teachView.ts`, `tugView.ts`, `characterTug.ts`, `src/game/visit/`.

### 2.4 The adventure

**Purpose.** The student walks Keri: the map, painted scenes, and close-ups whose painted lines are the staff, where a built trainer runs as a job that changes the island for good (d302). Its minigames and puzzles are solved at the keyboard, by reading and playing, never by combining items; nothing on the island must be solved before the student may play. Later the sea chart takes the student island to island (ft_Y_16). The island's lore opens in layers by player level, and the lighthouse is the summit.

**The story is the maintainer's.** The maintainer writes the adventure's story part by part, beside the other work, and sets bottlenecks that hold the player until the next part is ready. We build what carries it (puzzles, clues, bottlenecks, an easy way to add a part) and write no story unasked. A bottleneck closes the adventure's next part only, never the room, a piece, a trainer or a character. `AX-3 provisional:` it reads as waiting (fog, a boat due back), never as a puzzle, so nobody hunts for an answer that does not exist yet.

**Owns.** The walk (ft_1_17), Keri and its map (ft_1_18), the scenes (ft_1_19), the scene runtime and walkers (ft_1_24), close-ups (ft_1_38), the story in parts (ft_1_84), the sea chart (ft_Y_16), the sky (ft_1_14), place sounds and quiet music (ft_1_40, ft_1_41), seasonal looks (ft_Y_14); [art-direction.md](../art-direction.md), [keri.md](../keri.md), [painter-project.md](painter-project.md).

**Never.** Opens a place the maintainer has not confirmed (d113), or grows faster than the painting allows (d353).

**Code and docs.** `src/core/island`, `scene`, `sky`, `story`, the world model in `src/core/world`, the painted plans in `src/core/layout`; `src/game/adventure/AdventureScene.ts`, `sceneScript.ts`, `sceneLife.ts`, `KeriMapScene.ts`; the painters in `src/game/ui/pixel/paint/` and `keri/`, `tools/art/`; `content/world/keri.json`.

### 2.5 The shared ground (no pillar)

The engine (chart, judge, play modes, staff, clock, audio, MIDI: `src/core/chart`, `judge`, `transport`, `layout`, `scoring`, `src/io/`), saves (core_11), XP and the player level (ft_0_10, ft_1_13, d343), evidence (core_14), Kiur (AX-4), the bubble and the backpack (ft_1_20), text and languages (ft_0_18), and the grown-ups' tools: admin, power users, errands from home (ft_Y_17, ft_Y_20). Errands use the adventure's carriers but are not music, so they belong to no pillar and never ring over play (d346).

### 2.6 Three places (planned)

The maintainer's plan for where the pillars live, so the student always knows where to go:

- **The warden's room** (the sandbox): the piano and piece book, the trainers as boxed minigames for a few free minutes, free practice, errands, one-off missions, the student's own dashboards, and the piece in hand at the room's foot (ft_1_62), which opens that piece's map: one gate per Learn layer, each opening that layer for the piece ([ft_1_32](../features/ft_1_32-learn-a-piece-bar-by-bar.md) TODO on layers).
- **The planning room** (the teacher): the road, every piece of the teacher's plan as its own map, Kiur's due cards, the teacher's review. TODO(R2): a new painted interior; waits on the maintainer's confirmation and its place in the warden's house (KERI-TODO); until it exists the road stays on the room's wall and the room's strip carries the piece in hand.
- **The map** (characters and adventure): Keri, its scenes, visitors and close-ups.

The piece in hand and its map: [ft_1_62](../features/ft_1_62-piece-map.md), first as a flat strip at the room's foot (a trial; the painter makes it a table after the student has used it).

## 3. What the pillars share

| Shared | Written by | Read by |
|---|---|---|
| **Pieces**, one library | the sandbox learns and practises them; the teacher assigns and brings them | concept characters cut their pairs from the learned ones; a close-up's job may run a section of one |
| **Evidence** of every note (core_14) | every pillar | the teacher (road, marks, skill chart); concept characters (levels, section 5); the adventure (lore by player level) |
| **XP, the skills and the rank** | every pillar, by the same rule: XP for a note played right, never twice for one note (d343) | the rank shield; the island's lore layers |
| **One cast** | the teacher turns characters on and off and sends helpers; concept characters add visitors | one presence function (ft_1_25) puts each in a scene; only the teacher's review and errand deliveries come into the room, and a helper is a note left behind |
| **Scenes** | the adventure paints them | concept characters stand in them |
| **The backpack** | keepsakes (teacher), the phrase book (characters), things from places (adventure), coins (errands) | the student, from every screen |

## 4. Dependencies

Every pillar stands on the shared ground, and **no pillar needs another to be playable**: each link below is optional and has a fallback, so a pillar can be built, tried or switched off alone (AX-3 provisional: this is the map's own rule; a link without a fallback is a design bug).

| From | To | What it gives | Without it |
|---|---|---|---|
| Sandbox | Concept characters | learned pieces, the vocabulary | a visitor waits until the book holds enough pairs |
| Sandbox | Adventure | the trainers that run inside close-ups | the scene is still walked and its characters met |
| Teacher | Concept characters | the week's piece for half the questions; the helpers it sends | the piece learned or practised last |
| Teacher | Adventure | the road on the sea chart (ft_1_45, ft_Y_16) | the road on the room's wall |
| Concept characters | Adventure | people in the scenes | a close-up still runs its job |
| Adventure | Concept characters | places to stand | the character waits until a scene is open (the room is private, section 2.1) |

```
            the sandbox  ──────────────►  concept characters  ◄────►  the adventure
                 ▲  │                            ▲                        ▲
                 │  └──── trainers in close-ups ─┼────────────────────────┘
            the teacher ───── week's piece, helpers ┘
   ═══════════ the shared ground: engine, saves, evidence, XP, Kiur, backpack ═══════════
```

## 5. Levels per concept

The maintainer chose a ladder of small levels per concept, shared by every pillar ([d355](../decisions/game.md#d355)). The numbers below are `AX-3 provisional` until the first ladder is played.

- The ladders' feature is [core_22](../features/core_22-concept-ladders.md): the content contract and the first three ladders are built (reading notes, note values and rests, steps and leaps; drafted from books), and so are the finding rules that give the level a passage needs; the level-rise rule below and the sheets are planned there.

### 5.1 The numbers today

| Number | What it measures | Range |
|---|---|---|
| Player level | all XP; the rank shield | 1 to 20 |
| Piece level | how well one piece is known (ft_1_13) | 1 to 10 |
| Piece grade (`level` in `content/curriculum/levels.json`) | how hard a piece is | 1 to 7 |
| Trainer step | note names 4 steps, ear 9 levels, first sight a staircase | 4 to 9 |
| Topic rung (core_14) | how well a topic is known | 5 rungs |
| Concept character level (planned) | how hard a character asks | 3 to 8 |

### 5.2 The rules

1. **A ladder per concept.** Each concept has its own levels, ten to fifty or more, and each level adds exactly one new thing: a note, a key, an interval, a rhythm cell, a hand. Steps this small make a rise come often, so the game feels like steady small wins.
2. **One ladder, every pillar.** The concept's trainer asks at the student's level, its concept character asks phrases at it, the teacher's plan may set a target level, and a close-up's job starts at it. Today's trainer steps become the first levels of their concept (note names, ear).
3. **A level rises by what was played, never by XP.** AX-3 provisional: at least 20 answers on the level's items, at least a third of them on its new item, 90 per cent right first try (AX-1's calibration line), on the new item's own answers too; every fifth level also needs a second day, so it holds overnight. A level is never lowered (core_14).
4. **Each level mixes the old in.** The newest item is asked at least a third of the time, the rest are earlier items, so nothing learned is dropped.
5. **Nothing locks.** The student may play any level of any concept; the level reached is only where the game starts and what a character asks (d113, d305).
6. **Bands of ten.** A level up is a small mark (the number ticks up by the concept's symbol, d312); every tenth level closes a band with its own symbol, the bigger moment for a real milestone (AX-2.1).
7. **Where it shows.** The skill chart's six axes (ft_1_47) group the concepts; pressing an axis shows its concepts and their levels. The skills have levels of their own, by XP ([ft_1_79](../features/ft_1_79-six-skills.md)).

**Example: reading notes on the staff** (`content/ladders/reading-*.json`, 58 levels on eight branches, drafted): one short ladder a hand position, so a student who learns the position from C5 first climbs there and nowhere else. The table of the branches, what each holds and grows from: [core_22](../features/core_22-concept-ladders.md) rule 19.

**Other ladders, estimated sizes:** note values and rests about 25; meters about 12; register about 15; steps, skips and intervals about 25; keys and scales about 40; chords about 40; ear about 30; rhythm cells (dotted, syncopation, triplets) about 20; hands together about 15.

### 5.3 What it means for XP

- A level up pays no XP: XP stays a reward for what was played right, and a level is evidence, so nothing is paid twice.
- XP goes into six skills whose sum is the rank on the shield (ft_1_09, [ft_1_79](../features/ft_1_79-six-skills.md)), the numbers the student raises by playing ([d356](../decisions/game.md#d356)).
- A reward weighs what the student is expected to know: bars above the student's level in their concept pay a bonus for the gap, bars far below it pay less (d356; the rule and the farming map are in [ft_0_10](../features/ft_0_10-progression.md)).

### 5.4 How it fits the concept characters

- A character's level is the student's level in its concept, so a character rises with the student, one small step at a time; a won exchange is evidence toward the next level.
- In a party, each character asks at its own concept's level, and their changes join in one phrase (d352).
- A concept package's "levels" become its ladder file, and its check that each level yields enough playable pairs runs per level.
- Sample boards: twenty per change and level would be a thousand boards for fifty levels, so a board covers a band (two phrases per level, twenty a band), which open question 7 of program-concepts now asks.

### 5.5 How it fits the curriculum

- A plan node may name a concept and a target level ("reading notes to 15"); the base curriculum's year 1 becomes a set of such targets.
- The topic rungs of core_14 stay: a concept level's answers are evidence on its topics, so the rung says how well a topic is known and the concept level says how far along the concept the student is. The teacher's Skills page shows both.
- TODO(R2): on screens and in docs a piece has a "grade" (1 to 7) and only a skill has a "level": change `menu.pieceLevel` and its like, in both languages, and keep the names Beginner to Master apart from it.

