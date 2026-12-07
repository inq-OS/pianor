# Security of the home port

The home port is the only part of Pianor that another device can reach. It serves two pages to phones on the home network: the parent's errands page ([ft_Y_17](features/ft_Y_17-errands-from-home.md)) and the teacher's phone page ([ft_Y_18](features/ft_Y_18-teachers-phone.md)). This doc is the security model of both: what is protected, from whom, by which control, and how each control is tested. Decision: [d315](decisions/stack.md#d315). A change to the home port, its calls, the pages or the home file updates this doc in the same PR, and every control has a test or a `[human]` check.

The design is public (the repository is), so nothing relies on being hidden.

## What is protected

| Asset | Why it matters |
|---|---|
| The errands book: lists, errand coins, cash-ins, coin history | Errand coins are real money the parent pays out |
| The pairing keys (one per role) | Whoever holds one acts as the parent or the teacher |
| The power user's own password | It guards the errand manager (ft_Y_20, d317), which turns the port on and makes keys |
| The children's numbers on the teacher's page: names, minutes a day, level, curriculum progress, playing now | Child data (CLAUDE.md: never in an issue or a doc) |
| The players' curricula, changed from the phone (ft_Y_18 step 9) | A change the student did not make should come only from the teacher |
| Photos of sheets sent from the phone | Mostly copyrighted: they stay private (`private/photo/`), never committed |
| The laptop itself | A port open on the Wi-Fi is a way in; a hostile file is a way in |

## Who might attack

- **T1, the student at the laptop:** same OS account, same browser profile, can read files and run a terminal. Wants coins, a confirmed errand, or to see the parent's side.
- **T2, the student's own device on the Wi-Fi:** a phone or tablet that can call the port.
- **T3, another device on the home network:** a guest's phone, a smart TV or other gadget that may be compromised; it can listen to Wi-Fi traffic (passive) or put itself between the phone and the laptop (active).
- **T4, a web page open in the laptop's browser:** cross-site requests, DNS rebinding, a page on another local port.
- **T5, the internet:** must reach nothing at all.
- **T6, a hostile file:** an uploaded photo made to break a decoder or Audiveris, or to fill the disk.
- **T7, the supply chain:** a dependency that turns bad.

## Controls

Status: **built** (in main, with its test), **planned** (step named in the plan below), **human** (checked by the maintainer on the real laptop and phone).

| Id | Control | Threats | Status | Check |
|---|---|---|---|---|
| SEC-01 | The port is closed unless the helper is on; turning it on needs a power user, whose own password is on and asked again before the errand manager opens (d317) | T2, T3, T5 | built | `tools/home/protocol.test.ts` (ft_Y_17.AC9), `src/io/admin/powerUserLock.test.ts` and `tests/e2e/errands-home.spec.ts` (ft_Y_20.AC6) |
| SEC-02 | Only private-network addresses are answered; anything else is cut without an answer | T5 | built | `tools/home/rules.test.ts` `isPrivateAddress`, protocol test |
| SEC-03 | The Host header must name the laptop and the port (against DNS rebinding) | T4 | built | `rules.test.ts` `hostAllowed`, protocol test |
| SEC-04 | No cross-origin access: `Origin` must be the page's own and `Sec-Fetch-Site` same-origin or none; no CORS headers are ever sent. Only the page itself may be opened from another site (a top-level open with no `Origin`, as the errand manager does; never a call, and it cannot be framed) | T4 | built | `rules.test.ts` `sameOrigin` and `pageOpened`, protocol test "SEC-04 another site may open the page itself" |
| SEC-05 | Bodies are at most 1.5 MB, so 1 MB of JSON fits once sealed (photos: SEC-14); the whole request must arrive within 2 seconds | T3, T6 | built | protocol test |
| SEC-06 | Five wrong keys in a row pause the port a minute | T2, T3 | built | `rules.test.ts` `WrongKeyGate` |
| SEC-07 | **Signed calls:** the key never travels. Each call carries a time, a random nonce and an HMAC-SHA256 under the key over the role, method, path, time, nonce and the body's SHA-256; the server refuses a call more than 60 seconds off or a nonce it has seen, and signs its answer the same way so the phone knows it is the laptop answering | T2, T3 (passive), T4 | built | `src/io/home/sign.test.ts`, `tools/home/rules.test.ts`, `src/io/home/homeClient.test.ts`; protocol test "SEC-07 the key itself gets nothing; a replayed, stale or changed call gets 401; the answer is signed by the laptop" |
| SEC-08 | **Encrypted bodies:** request and answer bodies are sealed with AES-256-CBC and an HMAC-SHA256 over the sealed bytes (encrypt, then sign), with a fresh random IV each time: the body is sealed under a key derived from the pairing key (HKDF-SHA256) and the signature of SEC-07 is over the sealed text, so another device on the Wi-Fi reads nothing of the book, the children's numbers or the photos; a body that does not open is refused | T3 (passive) | built | `src/io/home/seal.test.ts`, `src/io/home/homeClient.test.ts`; protocol test "SEC-08 every body between phone and laptop is sealed: nothing of the book can be read on the Wi-Fi, and a body that does not open is refused"; the PowerShell parity test "SEC-08 seal and open the same way as src/io/home/seal.ts" |
| SEC-09 | **Keys carry roles:** each key in the home file lists its roles (`parent`, `teacher`); a call reaches only the calls of its key's roles. Built so far: a key for each phone, paired for a power user (its owner) at the errand manager, at most 8; pairing one unpairs nobody, and each is unpaired alone (`withPhone`, `withoutPhone` in `src/core/errands/homeFile.ts`); a call is checked against every phone's key, and the book tells a phone whose it is. The power users share the book and may change each other's items. The teacher is the parent for now (d315), so each phone's key holds both roles; a code with one role is a later option, with no change to the protocol. Until then the teacher's asks (ft_Y_18 step 9) ride in the sealed book like the errands, so only a paired phone makes them; the game applies only asks of the book's shape (`lessonAskSchema`), for players the book lists and pieces it has. AX-3 provisional: a student at the laptop (T1) can write an ask into the home file as they can any errand, for any player the book lists, and so change a sibling's practice list; T1 can already change any player's save in the same browser, so this opens nothing new | T2, T3 | planned, ft_Y_18 step 1 | protocol test (ft_Y_18.AC1): a key without the role gets 403; `src/core/errands/lessons.test.ts`, `src/game/teacher/phoneLessons.test.ts` |
| SEC-10 | **The home file is checked on every read and write** (`parseHomeFile`: version, migration, schema); a broken or newer file is refused and never overwritten | T1, T6 | built | `tools/home/protocol.test.ts` "SEC-10 a home file of a newer version, not JSON, with a key too many or a bad key hash is refused and kept as it is" |
| SEC-11 | **No pairing key on the laptop:** the laptop keeps only the key's SHA-256 (in the home file, for SEC-07 and SEC-08). The errand manager holds a new key in memory while its screen is open, for the QR code and for the page opened on the laptop, which gets it by a message to that one window at the home port's origin, never in an address (the browser would keep it in its history); that page keeps nothing, and a key an older Pianor kept is removed. The game's own calls (`/home-api/`, loopback) take no token: a student with a terminal can change the home file anyway, so a token would stop nothing; SEC-12 shows such a change. Such a student can also pair a phone of their own and so hold a key: it shows in the errand manager's list of phones, and the coin check (SEC-12) is not theirs, so a coin change from it shows | T1, T4 | built | `src/io/teacher/teacherDesk.test.ts` "SEC-11 keeps no pairing key on the laptop", `src/io/home/handover.test.ts` |
| SEC-12 | **Coin history the student cannot rewrite unseen:** the parents' phones keep a record of the coins they made owed (a list they completed, with what a coin of it is worth) and paid (a cash-in they marked paid), kept in the book and signed with HMAC-SHA256 under a key derived (HKDF-SHA256) from a secret the phones share and the laptop never holds (SEC-11): the first phone's own pairing key, handed to another parent's phone phone to phone as a QR code of the page's address with the secret after `#` (`src/home/record.ts`). A phone without it changes no coins. The page compares the laptop's history with it: a line the record lacks or a payment the history lost marks that player's cash-ins as mismatches, which can only be declined (`declineCashIn`, ft_Y_17.AC15); so does a record changed, removed or put back older (each phone remembers the last number it saw), until the parent accepts the coins after checking them. A history with no record behind it (after Unpair all, which drops the record, or the record removed) says so the same way | T1 | built | `src/core/errands/ledger.test.ts`, `src/io/home/ledgerSeal.test.ts`, `src/home/record.test.ts`, `core/errands` tests (ft_Y_17.AC10); protocol test "SEC-12 both servers keep the phones' coin record as it is written" |
| SEC-13 | **Text is only text:** parent and teacher words (a sheet photo's title too, shown on the manager's page) are length-limited, set with `textContent` (never `innerHTML`) and drawn in the game's canvas; the pages run under a strict Content Security Policy (`default-src 'self'`, no inline script, no eval) | T2, T3 | built | `src/home/textOnly.test.ts`, `src/manager/textOnly.test.ts` |
| SEC-14 | **Photo uploads:** JPEG or PNG only, by their first bytes; at most 15 MB and 40 million pixels (checked from the header before decoding); decoded by the pure decoders already used (jpeg-js, fast-png); file names made by the server; a body past SEC-05's limit is read only for a call whose `X-Pianor-Pre` header (the SEC-07 signature over an empty body) already checks out against the key, one such body at a time (another gets 409), within 2 minutes; at most 20 waiting, counting the one being read; a refused photo from the paired phone is logged but raises no alarm; one reading at a time with a 3-minute limit; Audiveris started with an argument list, never through a shell | T6 | built on the Node server (the Windows release takes no photos yet, ft_Y_18 step 6); the 3-minute reading limit is planned | `tools/home/photoCheck.test.ts` (a PNG claiming 100 000 x 100 000 pixels, a text file named .jpg, a body over 15 MB) and `tools/home/photoCall.test.ts` (signed and sealed, server-made name, 20 waiting, a 2 MB body with a wrong pre-signature or 20 MB declared get 413 unread, a second photo while one arrives gets 409) |
| SEC-15 | **Security log:** each refused call (address, path, why), pause, pairing, role code made, helper on or off and refused upload goes as one line into `home-security.log` beside the home file (never a key, a signature or a body; at most 1 MB, then the older half is dropped); the errand manager shows the refused calls and phones paired since it last looked (`/home-api/look`). It guards against devices on the network: a student at the laptop can clear it, or mark it looked, as they can any file there | T2, T3, T4 | built | `tools/home/securityLog.test.ts`; protocol test "SEC-15 the errand manager reads the security log since its last look"; protocol test "SEC-15 refused calls, pairings and the switch go into the security log, never a key" |
| SEC-16 | **Answer headers:** `nosniff`, `no-store`, `Referrer-Policy: no-referrer`, `frame-ancestors 'self'` | T4 | built | protocol test |
| SEC-17 | **Dependencies:** a new one is MIT, BSD or Apache, widely used and recorded in `docs/dependencies.md`; CI runs `npm audit --omit=dev --audit-level=high` and CodeQL; Dependabot alerts are read in the weekly sweep | T7 | built | the `check` job of `.github/workflows/ci.yml`; CodeQL |
| SEC-18 | **Both servers, one protocol:** the Node server and `pianor.ps1` pass the same protocol test, including a fuzz pass of random headers, paths and bodies that must never get a 2xx without a valid signature | all | built | protocol test "SEC-18 random calls never get the book or change it without a valid signature" |
| SEC-19 | **Windows network profile:** `pianor.ps1` refuses to turn the helper on, or to reopen it when it starts, while Windows calls any connected network Public (a cafe, a hotel; a VPN set as Public counts too), and the manager says to set the home Wi-Fi to Private. Pianor adds no firewall rule of its own (that needs administrator rights): the first time the home port opens, Windows asks, and the parent allows Private networks only | T5, T3 | built; the Windows prompt human | protocol test "SEC-19 the helper stays off on a network Windows calls Public" (where `pwsh` runs); ft_Y_17.AC8 [human] |
| SEC-20 | **Nothing beyond the home network** (d068): no hosting, no port forwarding, no UPnP, no outside call from either page | T5 | built | protocol test: a public address gets nothing |

## Steps

Each step comes with its tests, in both servers where it touches the port.

- **S1a** (built): the home file checked (SEC-10), the security log (SEC-15), the no-HTML test (SEC-13), the audit job (SEC-17).
- **S1b** (built): signed calls (SEC-07) and the fuzz pass (SEC-18). HMAC and SHA-256 on the phone come from `@noble/hashes` (MIT, audited), because a page on plain HTTP has no `crypto.subtle`; PowerShell uses .NET's own HMACSHA256.
- **S2** (built): encrypted bodies (SEC-08), with `@noble/ciphers` (MIT, audited) on the page and .NET's own AES and HMAC in `pianor.ps1`; AES-CBC with a separate HMAC is chosen over AES-GCM or ChaCha20 because Windows PowerShell 5.1 (.NET Framework) has neither.
- **S3a** (built): no key on the laptop (SEC-11) and the parents' signed coin record (SEC-12).
- **S3b** (built): the security log's counts in the errand manager (SEC-15), the helper refused on a Public network (SEC-19).
- Then ft_Y_18: role keys (SEC-09) and photo uploads (SEC-14) with its steps 1 and 2.

## Operations

- **Weekly**, in the sweep: Dependabot and CodeQL alerts on the repository; `npm audit` on main.
- **In the errand manager** the parent sees whether the helper is on and the security log's counts since the last look (refused calls, phones paired) and the list of paired phones. Many refused calls mean a device on the network is trying keys; a phone the parents did not pair means someone at the laptop paired one: unpair it.
- **Once after the update that stopped the laptop keeping the key (SEC-11):** Unpair all and pair each phone again, so no copy of the old key is left in the laptop's browser.
- **If a phone is lost:** unpair that phone alone on the errand manager. **If something looks wrong:** Unpair all (every phone and the coin record), change the power users' passwords, and turn the helper off until it is clear. The coin history on the phone (SEC-12) shows whether the book was changed.
- **Keys** are 128 random bits from the operating system's generator; nothing derives them from a password.
- **The helper is off by default** and stays off after an update.

## What this does not stop

- **T1 with full control of the laptop's OS account** can read and change any file of Pianor, including the home file; it never holds the pairing key itself (SEC-11), so the parents' signed coin record (SEC-12) makes a change to the coins show; a separate OS account for the student stops it.
- **An active attacker on the Wi-Fi (T3)** can change the page itself on its way to the phone, since it is served over plain HTTP, and so steal the key from it. A page over HTTPS would need a certificate installed on the phone; IDEA: a local certificate the Home page helps install, if this threat ever becomes real.
- **A phone someone else unlocks** is a paired phone until it is unpaired.
- **A phone that keeps nothing** (private browsing) cannot tell an older coin record put back from the current one; a phone that keeps its key can.
