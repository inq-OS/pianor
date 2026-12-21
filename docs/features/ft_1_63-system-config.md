---
id: "ft_1_63"
title: "System config page"
scope: "A plain page from the admin menu that lists every number the game's rules are tuned by, found in the code itself, and lets a grown-up change the ones that need tuning on the real keyboard (the keyboard's delay, the keyboards' velocity ranges, Tempo mode's windows, holds and following clock, the touch bands, Learn's rules) without a new build, tried live in the running game before they are saved, each shown with related read-only parameters and what was measured; the values are kept on the computer and taken by the game when it starts; a player's touch is measured there"
effort: "medium"
status: "slice 1 built: the sweep (about 320 parameters), 71 tunables in six groups (input, Tempo, touch bands, the articulations' playback, Learn, the young player's key light and colour row) with context, every change tried live for 15 minutes before it is saved, the record with its schema version, the values written into the rules when the game starts, the keyboard's delay taken off MIDI keys, the players' touch measured, export and import, backups in the browser and on disk; the other trainers' rules not tunable yet; not tried on the real keyboard"
completeness: 50
depends_on: ["ft_1_07", "ft_Y_27", "core_01", "core_23"]
---
# ft_1_63: System config page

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
2. **Changed values** (`src/core/system/tunables.ts`): the tunables, in groups (input, tempo, touch, playback, learn, young, book, exchange), each with its value, unit,
   the code's value, bounds, what it does and its feature. Beside each rules object stand read-only parameters it works with
   (the context, for example Tempo mode's windows beside the keyboard's delay) and what was measured on this computer (the
   timing lab's proposed delay, the velocities the attached keyboard sent on the page). A typed value outside its bounds is not
   taken. The changes are listed old to new before Save writes them (d286); a value back at the code's is removed from the
   record. Yellow marks a value that differs from the code. Typed values are tried, never saved at once (rule 9). The playback
   group (`ARTICULATION_PLAYBACK`: staccato and portato length, the accent's added velocity; portato kept longer than staccato)
   carries a picture (`src/core/system/touchPicture.ts`) drawn from the values shown, typed ones included: the judge's band
   of each touch on the held share of the time to the next press, three notes of each held the middle of its band with the gap
   it asks, what is not judged, and the game's own plain, staccato, portato and accented note, length across and loudness (velocity) up;
   the attack is the sampled piano's own and no value changes it.
3. **Players' touch** (core_23 rule 4): each player's range on the attached keyboard's model, measured, tried or forgotten here,
   with the last press and the softest and hardest seen on the page. Players are read without loading or writing their saves.
4. **Kept per computer:** the record `pianor-admin/system-config` (schema version 1: `values` by tunable id, `touch` by player
   and keyboard model), outside every player's save. A broken record or another version reads as empty; a bad entry alone is
   dropped.
5. **Taken at once:** the values in force (a trial's, else the saved ones) are written into the rules objects when the game
   starts, before any rule runs, and again whenever the page tries, saves or reverts (the tabs of the game hear it on a
   `BroadcastChannel`), so the running game plays with them from its next note; a value the game no longer knows, not a number,
   out of bounds or breaking an order (the touch bands must rise) is skipped and the page names it. A tunable's field is read at
   call time, never copied into another constant at load.
6. **The keyboard's delay** (`MIDI_LATENCY.lateMs`, core_01 slice d): taken off every key of a real MIDI keyboard before any rule
   sees it, never off the virtual keyboard's; 0 until set. The timing log's context records it.
7. **Where it is:** a gear on the admin menu's strip, beside the lock (its rows are full), opened in a tab of its own so the game keeps running beside
   it; a player's screens have no way there. Plain and sharp (d338),
   English only like the timing lab. `AX-3 provisional:` English only; TODO(R2): Estonian if a teacher uses it.
8. **Export, import and backup:** the record goes out as a file (`pianor-system-config.json`, its `format` and schema version)
   and comes back from one; an imported file, like an earlier version, is shown as its changes against the saved record and
   taken only on a press (d286). A file of another format or version is refused. Every save keeps the record it replaces in the
   browser (the newest 20, `pianor-admin/system-config-backup/`), and posts the new one to the game's own server, which keeps it
   as `logs/system-config/<time>.json` in the folder it runs from (newest 50; dev server and `start:local`, loopback only; the
   release zip has none), so it outlives the browser's storage.
   The game's disk copies (these records and the play logs) report to the lost-save sign left of the gear on every screen
   (`diskCopyWatch`, `settings.diskFailed`): once a disk copy has been kept on this computer, a later one that fails raises it
   until one is written again, so a game that stopped keeping its copies is seen by the student at the screen and the grown-up. It
   stays silent where none was ever kept (the release zip). The sign is red; an error nobody caught joins it as a red exclamation mark (TODO(painter, R2): both are plain pictures until painted). TODO(R2): the grown-up is not told apart from the student; a line on
   the System config page when the sign is up would do.
9. **Try before save** (`src/core/system/trial.ts`, `src/io/admin/trialKeeper.ts`): Try (typed values, a measured touch, an
   import, an earlier version) starts a trial: the whole record tried, kept beside the saved one (`pianor-admin/system-config-trial`),
   live at once, listed against the saved record with Save them, Revert and 15 more minutes. After `TRIAL_RULES.minutes` (15)
   the page asks the three, and the game asks only Revert or 15 more minutes (Save stays on the page, so the student at the screen cannot keep a grown-up's trial), in a box over the screen (sharp text, d338); Revert is chosen by itself after
   `TRIAL_RULES.answerSeconds` (60), and a trial left running when the game closed reverts when it starts after its time. Only
   Save writes the record (and its backups, rule 8). `AX-3 provisional:` the 15 minutes and 60 seconds, as asked.
10. **Not built:** the other trainers' and the tug's rules as tunables (each a
   `fieldsOf` block in `tunables.ts` once its constants are a rules object), content tables
   (`content/curriculum/*.json`) on the page, the timing lab's proposal applied by one press.

- TODO(R2): ergonomics sweep: the trial's box (rule 9) opens over the game too (`showTrialPrompt`, wired in `main.ts`), so the student at the screen can press Save or Revert on the grown-up's trial; `AX-3 provisional` fix: the game's box only reverts or waits, and Save stays on the page.

## Acceptance criteria

- **ft_1_63.AC1** Stored values are written into the rules when a page starts; unknown, non-number and out-of-bounds ones are
  skipped and reported, and every other tunable keeps the code's value.
- **ft_1_63.AC2** The record reads back what it wrote with its schema version; a broken or unknown record reads as empty, and a
  bad entry of a good one is dropped alone.
- **ft_1_63.AC3** The sweep finds the rules' numbers in every area by itself, every tunable among them, and no screen geometry
  or format version.
- **ft_1_63.AC4** A changed value counts where the rule reads it (the windows, the following clock, the keyboard ranges, Learn's tolerance).
- **ft_1_63.AC5** The keyboard's delay comes off a real MIDI key's time and never off the virtual keyboard's.
- **ft_1_63.AC6** Each tunable stands with read-only parameters for context, all of them found by the sweep, or a measurement.
- **ft_1_63.AC7** The admin opens the page from the admin menu in a tab beside the game, tries a value after seeing it old to new,
  saves it, and finds it saved after a reload.
- **ft_1_63.AC8** The record exports as a file and imports back; another file or version is refused; what an import or an earlier
  version changes is listed before it is taken.
- **ft_1_63.AC9** Every save keeps the record it replaces (the newest 20) and sends a copy to the game's own server, which keeps it
  on disk (the newest 50) and refuses a post from another host or one that is not JSON.
- **ft_1_63.AC11** A tried value is live at once, in another tab of the game too, and not saved; after 15 minutes the game asks,
  reverts by itself 60 seconds later, and 15 more minutes or save keep it; a trial left past its time reverts when the game starts.
- **ft_1_63.AC12** The touch group's picture draws each band and the game's played marks from the values shown, and a typed change moves them.
- **ft_1_63.AC10** [human] The maintainer sets the keyboard's delay and the EZ-220's range from the timing lab and the page's own
  presses on the real keyboard, and Tempo mode feels fair.
