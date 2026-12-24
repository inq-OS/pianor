---
id: "ft_Y_22"
title: "Style and artist courses: a style or a musician through time"
scope: "Plans whose lessons follow a style or one musician from the start to the end of their work (for example a course on Django Reinhardt from his early to his late playing): origins and history in short listening steps, the concepts that make the style, motifs and how they changed, what never changed, each taught by playing it; pieces written in the style or in the public domain only"
effort: "large"
status: "a first style course, jazz manouche, is a shipped plan of lessons and pieces (ft_1_58 rule 11); eras, listening steps and history are ideas"
completeness: 10
depends_on: ["core_16", "core_17", "ft_1_44"]
---
# ft_Y_22: Style and artist courses

Stage 3 of the [curriculum programme](../architect/program-curriculum.md). Index: [FEATURES.md](FEATURES.md). A course is a plan (core_16) of lessons (core_17) with the style study template: a short history step (a listening step and a few pointing words), a concept step (a motif shown and played), an era step (the same motif as it changed), and a step on what stayed the same across the whole work, each ending in playing.

AX-0: every step is played; a history fact is there only when it explains what the student plays. Copyright (AX-0's outside constraints): our own pieces written in the style, or compositions in the public domain where the player lives, each with `source` and `license`; no recording or transcription of a protected work ships.

## Rules

1. **A course is content:** a plan in `content/curricula/<course>.json` that names its lessons and pieces, which live with all the others; no engine change.
2. **Eras** are groups of the plan; a motif lesson can show one motif across eras with the fade of ft_1_44, so the change is seen.
3. **Listening** uses our own recordings of our own pieces (the sampled piano), or sounds the course ships under a free licence.
4. **Facts** about a real musician are checked against at least two published sources named in the course's meta, and kept short; a fact the course cannot check is left out.

## TODO

- IDEA: eras, history and listening steps in the manouche course, and a course on one musician; which musician first is the maintainer's choice.
- IDEA: characters on Keri with a style (d129's style tags) could open the course of their style.
- IDEA: a style as a pack of templates (a rhythm pattern, figures, frames), and the games a style's players already play, in [program-concepts.md](../architect/program-concepts.md) section 9.
