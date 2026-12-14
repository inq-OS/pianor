---
id: "ft_1_62"
title: "System config page"
scope: "A plain page from the admin menu that lists every number the game's rules are tuned by, found in the code itself, and lets a grown-up change the ones that need tuning on the real keyboard (the keyboard's delay, the keyboards' velocity ranges, Tempo mode's windows, holds and following clock, Learn's rules) without a new build, each shown with related read-only parameters and what was measured; the values are kept on the computer and taken by the game when it starts; a player's touch is measured there"
effort: "medium"
status: "slice 1 built: the sweep (about 320 parameters), 50 tunables in three groups with context, the record with its schema version, the values written into the rules when the game starts, the keyboard's delay taken off MIDI keys, the players' touch measured, export and import, backups in the browser and on disk; the touch trainer's bands and the other trainers' rules not tunable yet; not tried on the real keyboard"
completeness: 50
depends_on: ["ft_1_07", "ft_Y_27", "core_01", "core_23"]
---
# ft_1_62: System config page

Slice 1 built. Index: [FEATURES.md](FEATURES.md). Decision: [d368](../decisions/stack.md#d368). Why: many of the rules'
numbers are `AX-3 provisional` and wait for the real keyboard (the delay of core_01 slice d, Tempo mode's windows, the velocity
ranges of core_23, Learn's rules); tuning them by a new build each time is slow, and a grown-up at the keyboard should see what
the game runs on.

## Rules

1. **Every parameter, found by itself** (`src/core/system/parameters.ts`, `src/sysconfig/sweep.ts`): every exported constant named
   in capitals in `src/core` and `src/io` whose value is a number, or an object or array of numbers, is listed with its value,
   the first sentences of its doc comment, its file and its area (`core/judge`, `io/midi`), read-only. Screen geometry
   (`core/layout`), text, the mock keyboards, format versions, storage keys and units are left out. A new rule's numbers show up
   with no list to keep. A filter finds a name, file or word.
2. **Changed values** (`src/core/system/tunables.ts`): the tunables, in groups (input, tempo, learn), each with its value, unit,
   the code's value, bounds, what it does and its feature. Beside each rules object stand read-only parameters it works with
   (the context, for example Tempo mode's windows beside the keyboard's delay) and what was measured on this computer (the
   timing lab's proposed delay, the velocities the attached keyboard sent on the page). A typed value outside its bounds is not
   taken. The changes are listed old to new before Save writes them (d286); a value back at the code's is removed from the
   record. Yellow marks a value that differs from the code.
3. **Players' touch** (core_23 rule 4): each player's range on the attached keyboard's model, measured, saved or forgotten here,
   with the last press and the softest and hardest seen on the page. Players are read without loading or writing their saves.
4. **Kept per computer:** the record `pianor-admin/system-config` (schema version 1: `values` by tunable id, `touch` by player
   and keyboard model), outside every player's save. A broken record or another version reads as empty; a bad entry alone is
   dropped.
5. **Taken when the game starts:** the values are written into the rules objects once, before any rule runs; a value the game no
   longer knows, not a number or out of bounds is skipped and the page names it. A tunable's field is read at call time, never
   copied into another constant at load. Back to the game reloads it.
6. **The keyboard's delay** (`MIDI_LATENCY.lateMs`, core_01 slice d): taken off every key of a real MIDI keyboard before any rule
   sees it, never off the virtual keyboard's; 0 until set. The timing log's context records it.
7. **Where it is:** the admin menu's top row, beside the timing lab; a player's screens have no way there. Plain and sharp (d338),
   English only like the timing lab. `AX-3 provisional:` English only; TODO(R2): Estonian if a teacher uses it.
8. **Export, import and backup:** the record goes out as a file (`pianor-system-config.json`, its `format` and schema version)
   and comes back from one; an imported file, like an earlier version, is shown as its changes against the saved record and
   taken only on a press (d286). A file of another format or version is refused. Every save keeps the record it replaces in the
   browser (the newest 20, `pianor-admin/system-config-backup/`), and posts the new one to the game's own server, which keeps it
   as `logs/system-config/<time>.json` in the folder it runs from (newest 50; dev server and `start:local`, loopback only; the
   release zip has none), so it outlives the browser's storage.
9. **Not built:** the touch trainer's bands (ft_1_60) and the other trainers' and the tug's rules as tunables (each a
   `fieldsOf` block in `tunables.ts` once its constants are a rules object), a value changed while the game runs, content tables
   (`content/curriculum/*.json`) on the page, the timing lab's proposal applied by one press.

## Acceptance criteria

- **ft_1_62.AC1** Stored values are written into the rules when a page starts; unknown, non-number and out-of-bounds ones are
  skipped and reported, and every other tunable keeps the code's value.
- **ft_1_62.AC2** The record reads back what it wrote with its schema version; a broken or unknown record reads as empty, and a
  bad entry of a good one is dropped alone.
- **ft_1_62.AC3** The sweep finds the rules' numbers in every area by itself, every tunable among them, and no screen geometry
  or format version.
- **ft_1_62.AC4** A changed value counts where the rule reads it (the windows, the following clock, the keyboard ranges, Learn's tolerance).
- **ft_1_62.AC5** The keyboard's delay comes off a real MIDI key's time and never off the virtual keyboard's.
- **ft_1_62.AC6** Each tunable stands with read-only parameters for context, all of them found by the sweep, or a measurement.
- **ft_1_62.AC7** The admin opens the page from the admin menu, changes a value, saves it after seeing it old to new, and the game
  takes it when it starts again.
- **ft_1_62.AC8** The record exports as a file and imports back; another file or version is refused; what an import or an earlier
  version changes is listed before it is taken.
- **ft_1_62.AC9** Every save keeps the record it replaces (the newest 20) and sends a copy to the game's own server, which keeps it
  on disk (the newest 50) and refuses a post from another host or one that is not JSON.
- **ft_1_62.AC10** [human] The maintainer sets the keyboard's delay and the EZ-220's range from the timing lab and the page's own
  presses on the real keyboard, and Tempo mode feels fair.
