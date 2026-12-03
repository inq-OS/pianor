---
id: "ft_0_12"
title: "Generators and agent composing"
scope: "Five seeded generators, regeneration, the agent prompt"
effort: "done"
status: "done"
completeness: 100
---
# ft_0_12: Generators and AI-composition loop

Seeded generators in `src/core/generate/`, with the CLI in `tools/generate/` (five-finger, scale, reading-drill, echo, phrase) and a repeatable agent prompt for composing original pieces with the lint-fix loop (`docs/authoring/au06-generators.md`, `au07-agent-composing.md`). `npm run piece:generate`; regeneration is byte-identical; a generator refuses to repeat eight notes of any hand-written piece. Rhythm drills are not built. Eighth notes are used at level 5 only.

The generators count in quarters, so they write a level's x/4 meters only (`generatorMeters`); 2/2, 3/8, 6/8, 9/8 and 12/8 (d332) are written by hand or imported. AX-3 provisional: TODO(architect, R3) decide whether a generator should write the compound meters once a student plays 6/8 pieces.

## Acceptance criteria

- **ft_0_12.AC1** The same seed gives identical output.
- **ft_0_12.AC2** Generated pieces pass `piece:lint`.
- **ft_0_12.AC3** No generator copies existing melodies.
