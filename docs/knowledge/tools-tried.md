# Tools tried and looked at

Utilities, agent add-ons, MCP servers, packages and services somebody already asked about, and what came of it. Search here before looking a tool up (`git grep -i <name> docs/knowledge/ docs/dependencies.md`), and add a line for each one you look at, above all when the answer was no.

A verdict means **do not repeat the look without a new reason**, not never. The last column says what a new reason would be; for any tool, a changed licence or a measured problem of ours that it solves is one too. Several of a kind get one line. Packages in use, with version and licence, are in [dependencies.md](../dependencies.md); music readers, generators and trainers that research turned up are in [research-library.md](research-library.md) section 13.

- **in use:** adopted; the reason and the number are here or in dependencies.md.
- **tried:** we ran it, with the number.
- **looked at:** judged from its page or a summary, not run.
- **open:** worth a try, nobody has.

Links are the ones the search gave and were not opened again; a tool without one was judged by name.

## Agent tools and add-ons for Claude Code

What the lines rest on: about 1,100 files, a typecheck of 4 seconds and good searching with grep, so tools that map a large code base have little to win. Cloud sessions are thrown away, so guards for a machine have little to guard.

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| code-review-graph | MCP server and skills: a graph of who calls what | tried, removed | 5 tasks, twice each, all right in every setup. Without it 169k tokens, 3.4 calls, 13.4 s; offered 171k, 3.6, 13.1 s and never called; forced 244k, 7.0, 16.8 s. Also 1.5 s on each edit and a 220 MB index | the code is several times larger, or agents miss callers |
| TypeScript language server plugin | type lookups for the agent | tried, not taken | 289k tokens and 65 s with it, 312k and 64 s without, all right; in the cloud the agent got no lookup tool and no error messages from it | its lookups reach a cloud session |
| any server in the project's `.mcp.json` | how a repository offers MCP servers | tried | stays "pending approval" in sessions nobody watches, so agents never get it | that approval can be given ahead |
| graphify, codegraph, Understand-Anything | code graphs | looked at | the same kind as the graph above | as the graph above |
| context-mode | keeps long outputs out of the agent's context | looked at | ELv2 licence, not free software (d068); logs already go to files. The best idea of the scan | its licence changes, or context fills with outputs again |
| caveman | makes the agent answer in clipped words to save tokens | looked at | replies here are plain full sentences; its proxy sits between the agent and the model | not foreseen |
| ECC, gstack, agent-skills | large bundles of skills and roles | looked at | overlap our own skills, and each session would read more | a skill we lack is in one: take that one |
| tdd-guard | blocks code written before its test | looked at | asks a model on every edit | tests are often left out in review |
| guards against destructive commands | hooks that stop a command | looked at | the cloud machine is thrown away; the privacy hooks are our own | agents work on the maintainer's computer unwatched |
| monitors, status lines, phone remotes | watch sessions in a terminal | looked at | nobody sits at that terminal | work moves to a terminal |
| Anthropic's own plugins (review, simplifier) | reviews and clean-ups | looked at | built in, or covered by our reviewer | not foreseen |
| structural search and replace | renames by syntax tree | looked at | renames are too rare | a large rename is planned |
| a TODO tool, skill or server | keeps work items | looked at | tags in the docs and `npm run todo` do it | the tags stop being enough |

## Music tools for agents

One reason covers them: each repeats what the game has (ABC compiler, staff, player, theory), and an agent still cannot hear. Judging whether a tune is good is our own work now (core_25, the `judge-music` skill): no skill or server found was tested to tell good music from bad. Those opened were read as text and never run or installed.

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| [mcp-music-studio](https://github.com/linxule/mcp-music-studio) | ABC, sheet and sound in a chat | looked at | AGPL; repeats our staff and player; its share links go to somebody's server (d068) | not foreseen |
| [alegauss/piano](https://github.com/alegauss/piano) | an Electron practice app, MIT | looked at | early, and does less than the game | it grows a part we lack |
| midi-mcp-server (two projects: tubone24, sandst1) | text to a MIDI file; a virtual MIDI port in Python | looked at | the first is no longer kept up; the second needs MIDI, which the cloud lacks. We have a virtual keyboard | an agent must drive the game over real MIDI |
| music21-mcp, musicxml-abc-mcp | score analysis and conversion | looked at | wrap music21; our own readers and theory code do this | as music21 in the library |
| music21-mcp as a critic (another of the name: SimonsonM, MIT) | finds parallels, crossed voices and rough joins | looked at | three rules of chorale writing; nothing on a wrong note, a tune's line or a chord that does not fit | not foreseen |
| [music-production-skill](https://github.com/atorixa/music-production-skill) | a skill with a script that reviews a MIDI file, code MIT | looked at, one idea used | names a note outside the chord by how the tune comes to it and leaves it, as we do now (`src/core/musicality/tune.ts`); no test of its verdicts | not foreseen |
| gradus-analyst and its @gradusmusic/notation-mcp | counterpoint and analysis for agents, TypeScript, MIT | looked at | source read, not run; rules of strict counterpoint, which plain piano pieces break all the time | we teach counterpoint |
| music-composition-skills (jtydhr88), claude-music-skill (EtienneLescot), music-theory-skill (jamcgrath), bytecode-soundtrack | skills that tell an agent how to compose | looked at | advice in words, no source for a rule, no test | one brings a test |
| russian-harmony (josautxiao) | a skill of school harmony | looked at | CC BY-NC, and a textbook's part-writing rules | not foreseen |
| mgunes1 and StevenReale counterpoint checkers, westerparse, musescore-theory-plugins | check written exercises | looked at | strict counterpoint and part writing; the last is GPL-3 | we teach counterpoint |
| @r_masseater/fumx-rules | said to hold music rules | looked at | the package is empty | not foreseen |
| incon, voicer | R packages: how consonant a chord is, how to voice a chord row, MIT | looked at | the best studied numbers for single chords; roughness was tried by our own code and flags too little (research library, section 6) | voicings are made by the game |
| melody-features | over two hundred numbers of a tune, Python, MIT | open | not run: our own findings came first | ft_1_70 tells characters apart, or core_25 needs a tune's line in numbers |
| Audiobox Aesthetics, SongEval, MuQ-Eval | models that mark a recording's quality | looked at | deaf to a wrong note in solo piano, and the weights cannot be loaded in the cloud | one is shown to hear wrong notes in piano |
| pytheory | scales and chords in Python, MIT | looked at | our theory code does it | not foreseen |
| musiclaude (kmessaii), Libretto (Xyc-arch), suno-lab, music-generator (galenspikes), midi-mcp (TripleAt), counterpoint (TheSecondComing123), music-composition (SJY051) | names met in a search | not opened | found late; Libretto's paper is in the research library | a next search for a judge: open these first |
| Somax2 (IRCAM) | plays along by finding its way through a stored recording or MIDI file | looked at | runs inside Max; its licence was not found; our own cells are joined in a few milliseconds without it ([joined-solos.md](joined-solos.md)) | a character should answer the student from the student's own playing |

## Reading, writing and drawing music

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| abcjs | reads and draws ABC, MIT | in use for review boards only | as the pieces' compiler it silently takes what the game cannot show and gives no error places (d018, [au01](../authoring/au01-piece-files.md)), so the compiler is ours | not foreseen |
| VexFlow, OpenSheetMusicDisplay | draw scores in a browser, MIT | looked at | the staff renderer is our own | not foreseen |
| Audiveris | reads printed music, AGPL, a separate program | in use for scans and typeset pages | bars right against homr: scans 43% to 20-29% (56% since our cleaner improved), typeset 82% to 69%, photos 0% to 63%. It cannot be downloaded in a cloud session; CI can. Our importer mends part of its errors (ft_Y_04); a lost clef change is for a person | a new version |
| A book's scan held against our notes (OpenCV template matching, Python) | finds the noteheads of a 600 dpi scan, lines them up with the notes we hold, marks bars that differ, and draws our notes over the page for reading | tried on Czerny Op. 599 and Gurlitt Op. 82, all 100 numbers of each, the 75 pieces held of Beyer Op. 101, the 18 held of Burgmüller Op. 100, the 30 held of Türk's Handstücke, the 16 held of Duvernoy Op. 176, the 19 held of Schumann Op. 68, the 35 held of Lemoine Op. 37, the 19 held of Czerny Op. 821 and the 10 held of Op. 840 | 59 bars in 36 numbers had notes the print has not: 23 of the 67 numbers read by machine or from open files and 13 of the 33 typed. In 41 of the 59 the typeset edition we had read has our notes, so they are its own (another edition's reading, or its slip) and no comparison with it could show them; 18 were misread or mistyped by us. Two copies that agree do not prove the print: the scan decides. The program marked about 190 bars, in which all 59 were found; reading all 54 pages afterwards, with our notes drawn over them, found no wrong note it had missed, but 18 bars with a wrong length and 92 where a held note lacked its second stem, which it does not look for. Two faults got through both: a lost bar, marked but taken for a slip of the program (No. 56), and a note an octave off at the end of an 8va line, whose octave the program takes from our own notes (No. 100, caught by a piece reviewer). In Gurlitt Op. 82 (one 300 dpi scan, all 100 numbers) the same way of working found six numbers wrong, all typed ones: three wrong chord notes, a third chord note the print has not, ties taken for slurs and a first ending left out; the 61 machine-read numbers, corrected by hand before, had no wrong note but the wrong tempo everywhere, and six D.C. al Fine and two second endings were missing. Beyer Op. 101 (75 pieces) had no wrong note, but four first endings and three ties were missing. Burgmüller Op. 100 (18 open files): ten numbers had bars that are not as printed, one had its repeats played out and two shortened by repeats the print writes out; two wrong notes got past the program and the eye and were found only by comparing with the 15 numbers the piece book holds from another typesetting, so where a second file exists it is compared too. Grace notes are too small for it: read by eye afterwards, 5 of the 13 numbers of Czerny Op. 599 that have them had wrong ones (two in the wrong order, or an octave low under an 8va line). Counting the bar lines and finding the dashed 8va lines on the scan are now part of it. So: count the bars, compare the 8va lines, look at the marked bars, then read every page with the overlay. Türk's Handstücke (30 typed pieces, a print of the time at 1500 pixels a page, too coarse for the program) were read by eye beside the notes written out as text: eight were wrong, though typed and checked twice before (one wrong key and two minor keys called major, seven wrong notes, two rhythms, two lost ties). Duvernoy Op. 176 (16 numbers from people's open score files), read by eye the same way: 14 had wrong notes, 38 bars in all, nearly all in the left hand; a tie and a time signature the eye missed were found by the piece reviewers, and a whole lost bar (No. 4) by the code reviewer, who counted the bars of each system: count them first. Schumann Op. 68 (19 numbers from people's open score files, against the first edition): seven had bars that are not as printed, 14 in all, four of them only by a note in the wrong hand, and wherever two grace notes stand together the reader had lost the first. Lemoine Op. 37 (35 numbers from people's open score files): 23 had bars with wrong notes, lengths or ties, 67 in all, five more had fingers of chords wrong, and seven had each bar with a sign inside it stretched to two whole ones. One wrong note and one length the eye had missed; the note was found by listing the bars of a hand that differ from another in one note alone, the length by a piece reviewer. Do both in every book. Czerny Op. 821 (19 numbers from open files): four had one bar each with wrong notes, one a wrong finger number, and two had lost grace notes (one of a pair, or a whole one). Czerny Op. 840 (10 numbers from Mutopia): all ten had bars with wrong notes, 23 bars in all, three had lost pairs of grace notes, and five had lost the key change of the trio. | another book of the corpus is compared: the templates are cut from one page of its print |
| Two blind readings of a print, one by eye (LilyPond) and one by Audiveris, compared bar by bar | finds what either reading got wrong; only the bars that differ are looked up in the scan | in use for Bartók's *For Children* (core_08 rule 20) | Nos. 1 to 10 of book 1, 421 bars of a clean first print: Audiveris had 52 bars wrong (12%), the open file of Nos. 1 to 7 had 6 of 254 (2%), the reading by eye 1 (a length); a third reader then found nothing. Nos. 11 to 20, 263 bars: Audiveris 94 bars wrong (36%), the reading by eye none in the notes; the third reader found four loudness marks or accents missed by eye and chord rolls the converter dropped. Nos. 21 to 30, 351 bars: the third reader found one number whose left hand ran four bars too long (the lengths of the two readings had differed, and the machine was blamed), four lost ties and a curve too many; so a bar count that differs is looked up first, and a test refuses hands of unequal length. Nos. 31 to 42, 583 bars, the hardest pages: Audiveris 282 bars wrong (48%), mostly octaves and lengths after a clef change; it caught one flat too many of the reading by eye, and the third reader found one note held too long, one misread note and a clef change left out. Nos. 1 to 22 of book 2, 669 bars: Audiveris 241 bars wrong (36%); the comparison caught a tie missed by eye, and two third readers found no wrong note, but fingers, dots and loudness marks in ten numbers and a tie on a whole chord of which one key goes on; the test made from that found three more loose ties in older numbers. The other 18 numbers of book 2, 745 bars: Audiveris 317 bars wrong (43%); the two third readers found no wrong note, but a chord tied from one staff to the other that was struck again, a note given to the wrong hand (*m. g.* in the print) and a tie the print does not have. Audiveris is of no use for touch and loudness marks: most of its dots are not in the print. An error both readings share would stay hidden | a sample checked by hand finds one |
| homr | reads photos of music, AGPL, a separate program | in use for photos | the same numbers | a new version |
| alphaTab | reads and plays Guitar Pro tabs, MPL-2.0 | looked at | a whole renderer, about twenty times the size of guitarpro-parser, which is in use | tabs are to be shown or played |
| PyGuitarPro | reads Guitar Pro tabs in Python | open | licence not checked; one reader is enough | guitarpro-parser fails on a file we need |
| Songsterr's note data | guitar tabs online | looked at | fetching it was refused as unsafe | it offers an open interface |
| Tonal, abjad | theory and score libraries | looked at | our theory code is tested and fits our format; Tonal's voice-leading package picks voicings and checks none | not foreseen |
| Web MIDI wrapper libraries | nicer calls over the browser's MIDI | looked at | the raw interface is enough (d238) | not foreseen |

## Sound and the acoustic piano

Full studies: [ft_Y_23](../features/ft_Y_23-piece-from-audio.md) for models that turn sound into notes, [acoustic-piano-input.md](../hardware/acoustic-piano-input.md) for sensors, silent systems and pickups with their prices.

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| [Basic Pitch](https://github.com/spotify/basic-pitch) | sound to notes, 230 KB model, Apache-2.0 | in use in `npm run audio-import` | onset F1 0.43 to 0.82 on made-up audio; a real band was never measured | a smaller, better one (Harmonica, in the library) publishes its weights |
| Basic Pitch's npm package | the same on TensorFlow.js | looked at | larger than the plain model file with onnxruntime-web | not foreseen |
| Transkun, Kong's model | piano sound to notes, 98.3% and 96.7% on clean concert piano | open | too big for the browser; the licence of the weights is not stated | a step on the computer itself is allowed |
| Aria-AMT, Onsets and Frames | the same | looked at | needs a graphics card; older and 75 MB | not foreseen |
| PM2S | played MIDI to a score with beats and hands, MIT | open | reads some 6/8 as 4/4 | MIDI files become a source (ft_Y_24) |
| [Windows MIDI Services](https://github.com/microsoft/MIDI) loopback | sends MIDI between programs | looked at | older MIDI programs do not see it, so a listening helper beside the game was left out | the browser uses the new interface |
| [Upright Piano KW](https://github.com/freepats/upright-piano-KW), [old piano FB](https://github.com/freepats/old-piano-FB) | an upright in a living room and an old out-of-tune one, recorded where the player's head is, CC0 | in use to train the listener (ft_Y_25) | the nearest free sound to a laptop on the music desk | not foreseen |
| QRS PNOscan III | a strip of sensors under the keys, sends MIDI | looked at | the best fit for a grand that stays in place; costs well over a thousand dollars | an acoustic piano is to be used daily |
| Silent systems, Moog PianoBar, Gulbransen strip | other ways to get MIDI from a piano | looked at | some drill the frame; no longer made; nothing confirmed | not foreseen |

## Editors, learning and teaching

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| ts-fsrs | the FSRS review schedule, MIT | in use | d327; its fitting packages are beta, so a small part is ported from the Rust crate | the fitting package is stable |
| perfect-freehand, dagre | pen strokes; laying out a graph, MIT | dagre in use on the plans desk (`@dagrejs/dagre` 3; it lays boxes side by side in the reverse of the order they are given); perfect-freehand in use for live mode's pen (d328) | small, one job each | |
| tldraw, JointJS, elkjs | whiteboard, diagrams, graph layout | looked at | own licence with a watermark; MPL; EPL (d328) | their licences change |
| Rete.js, LiteGraph.js | node editors, MIT | looked at | a small board of our own with dagre is simpler | that board grows beyond boxes and lines |
| Tiptap | rich text editor, MIT | open | plain text boxes come first | teachers miss formatting |
| Drawflow, React Flow, Cytoscape.js, Excalidraw, Fabric.js, Konva, Lexical, Chart.js | boards, drawing, text, charts | looked at by name only | nothing needed them | a need the lines above do not cover |
| H5P, xAPI, cmi5, IMS CASE | formats for lessons and learning records | looked at | H5P brings a PHP server; the others gave ideas for the topic graph | lessons must move to a school's system |

## Art

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| pixelfx | 244 pixel effects written as code, MIT | open, with a TODO in [painter-project.md](../architect/painter-project.md) | one effect ported and compared decides it | |
| tools that drive Aseprite or LibreSprite | drawing by an agent in an editor | looked at | our painter draws in code; Aseprite is not free software | pictures are drawn by hand |
| Pixel Art Studio and similar skills | render, look, refine | looked at | our art skills are that loop | not foreseen |
| image generators, sprite services | pictures from a prompt | looked at | pictures are painted by us or come from free packs (d084, d111) | the maintainer changes that rule |
| Phaser skills | setup and physics help | looked at | says nothing on drawing | not foreseen |

## Tests, build and running

| Tool | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| native TypeScript compiler | typecheck | in use | 19 s became about 4 s | |
| StrykerJS | plants bugs to test the tests | in use, weekly | too slow for every push; it needs isolated test files, or it runs out of memory | |
| typescript-eslint `no-unsafe-operand` | flags arithmetic on a value of unknown type | tried, not taken | no hit in the game or the tools, 51 in tests that read parsed JSON on purpose; the other `no-unsafe` rules already keep such values out | those rules are turned off |
| Vitest without isolation | shares one environment between test files | in use, except files that use `vi.mock` and the mutation runs | 136 s became 74 s | |
| only the affected tests in CI | skips tests a change cannot touch | tried, not taken | picked every test in 7 of 11 code commits; locally it is `npm run test:changed` | the modules depend on each other less |
| a component test tool beside Playwright | tests a screen without the whole game | looked at | testing a built game in place of the development server, and moving what could move into unit tests, won the time instead | starting the game is the slow part again |
| Electron | the game as a desktop program | looked at | does not make keys arrive sooner; the browser is enough | the browser lacks something we must have |
| ngraph.path, easystarjs | find the shortest way through a graph or a grid | looked at | Keri's paths make a graph of under 100 points, which 20 lines of our own do; easystarjs wants a grid | a place needs a grid or thousands of points |
| BehaviorTree.js, behavior3js | behaviour trees for game characters | looked at | need a state simulated while nobody watches; who is where here is worked out from the day and the practice | characters get goals of their own |
| Adventure Game Studio, Visionaire, Godot with Escoria or Popochiu, Unity with PowerQuest, SCUMM-8, ScummVM | adventure game engines | looked at | described only, never judged; the game runs on Phaser | not foreseen |

## Recorded instruments

| Sounds | What it is | Verdict | Why | Look again when |
|---|---|---|---|---|
| [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar), [Meatbass](https://github.com/sfzinstruments/karoryfer.meatbass) (Karoryfer) | an archtop guitar and a plucked double bass, CC0, many takes and loudnesses | in use | the backing tracks' band (ft_1_81): one loudness and the microphone alone sounded synthetic, then like a banjo; three loudnesses, the pickup's recordings and real chord shapes cured it | a tune on the guitar needs slides or vibrato |
| FluidR3 through midi-js-soundfonts | every General MIDI instrument note by note, CC BY 3.0 | tried | plays, but its guitar is plainly a synthesizer's beside the sampled piano | an instrument nobody else has free is needed |
| Black and Green Guitars, Emilyguitar (Karoryfer) | a hollow electric with real short strokes and another electric, CC0 | tried in a listening trial | the archtop's own pickup gives the same voice with more loudnesses | a part wants real staccato |
| [Spanish classical guitar](https://github.com/freepats/spanish-classical-guitar) (FreePats) | a nylon guitar, nearly every half step, one loudness, one take, CC0 | in use | the maintainer's favourite of six guitars; takes turns with the neighbouring notes, so a strum does not repeat itself (ft_1_81) | a nylon guitar with soft and hard strokes turns up |
| FreePats steel-string guitar, Ganjo (sfzinstruments) | steel-string guitar; a banjo with a guitar's neck | looked at | GPL with an exception; and a banjo is what we were leaving | not foreseen |
| Django: Gypsy Jazz Guitar (Impact Soundworks) | a paid library of a manouche guitar | looked at | its sounds may not go into another instrument, nor into a public repository | its maker gives written leave |
| [VCSL](https://github.com/sgossner/VCSL) | orchestral and folk instruments, CC0: a tenor saxophone (two loudnesses, no vibrato, within a cent of pitch), a harmonica, a folk harp, ocarinas, recorders | in use: tenor saxophone (ft_1_81), harmonica, harp (ft_1_41) | the tenor packs to 1.1 MB for two octaves with both loudnesses, 0.3 as used, the harmonica to 0.3, the harp to 0.6 (mono, 64 kbit/s); its soft middle C is overtone-heavy, so the neighbours play it | a character gets a voice (ft_1_41) |
| [Weresax](https://github.com/sfzinstruments/karoryfer.weresax) (Karoryfer) | an alto saxophone, CC0, two loudnesses and two takes of every half step, tuned flat | tried in a listening trial | 0.8 MB for two octaves; an alto beside the tenor above | the maintainer prefers the alto |
| [MTG Solo Saxophones](https://github.com/sfzinstruments/mtg.solosax) | soprano, alto, tenor and baritone, CC BY 4.0 (credit), with recorded breaths and key clicks | tried in a listening trial | the breaths (0.1 MB) go under any of the saxophones; its tenor is 7 to 40 cents sharp and must be corrected note by note | breaths or a baritone are wanted |
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | a small orchestra, CC0: solo violin, clarinet, trumpet (also with a harmon mute), flute, oboe, bassoon, horn, trombone, harp; cello and viola only as sections | in use: clarinet, flute, fiddle and muted trumpet (ft_1_41); tried in listening trials: cellos, oboe, bassoon, horn, trombone | 0.3 to 0.4 MB each for about two octaves; the violin, flute and cellos have their vibrato in the recording; a held note swells up to 10 dB by itself, so its slow swell is evened out before use; octave numbers in the file names differ by instrument, so measure the pitch | a character gets a voice (ft_1_41) |
| [Button Accordion HN](https://github.com/freepats/button-accordion-HN) (FreePats) | a button accordion, CC0, 5 MB | in use (ft_1_41) | near the Estonian lõõtspill; 10 to 20 cents sharp as recorded, the notes only 1.3 to 2.2 s long, so they go round the loop its own preset names; the file names are an octave too high | an islander gets a voice |
