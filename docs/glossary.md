# Glossary

The words of the game (d290). Code, content, tests and docs use these words and none of the banned words below; the one
exception is code that reads an old save to migrate it.

## Words

| Word | What it names |
| --- | --- |
| character | someone the student meets in a scene of Keri and talks to: Puuvaim, the fisherman (ft_1_22); each has its own `content/characters/` file |
| challenge | a character asks the student to trade the phrases of a piece (ft_1_21) |
| exchange | the challenge as played: a character asks with a phrase, the student reads and plays the one that answers it, first to three tokens (ft_1_21) |
| token | what one question of an exchange is worth: cracked by the first wrong key, the character's at the second |
| learn, practise, show | the three steps of a character's piece, the student's route with that character; the show is the exchange (d135) |
| practice gate | the practice evidence that opens the show (ft_1_21.AC19) |
| tug record | an older save's finished challenge, from before the exchange: read, its XP kept, never written |
| prize, prize ladder | the item a won exchange gives, by level (ft_1_21.AC18) |
| item, backpack | what the student carries, shown in the backpack (d282) |
| scene | one painted place on Keri (ft_1_19) |
| map | the map of Keri, where an open scene is pressed (ft_1_19) |
| rank | how far the student is, from total XP (d356) |
| level | how far one piece or exercise is from its own XP (ft_1_13) |
| hearts | a trainer's lives (note, shape and chord trainers) |

## Old words

The words of the game's old vision are listed in `tools/docs/oldWords.ts`, with the few files that may still hold one (a frozen migration step and the old saves it reads, d064). `npm run docs:check` fails on any of them anywhere else (d290).
