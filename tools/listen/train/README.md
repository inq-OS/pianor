# Training the listener's detector (ft_Y_25)

What makes `src/core/listen/detector.model.json`, run by hand on a computer with Python 3 (`pip install torch numpy scipy soundfile`) and nothing of it in the game. An hour on four cores.

1. In a working folder outside the repo, get the recordings, all CC0 or CC BY: `git clone` of `freepats/upright-piano-KW`, `freepats/old-piano-FB`, `sgossner/VCSL` (the four pianos under `Chordophones/Zithers`) and `sfzinstruments/SalamanderGrandPiano`.
2. `python make_sound.py <part> <clips> <out.npz> <pianos>`: made-up playing on those recordings, six seconds a clip, with what a room and a small microphone add: the thump of the action before a strike, metronome clicks, voices, echo, noise, a tuning up to a third of a half step off. The Kawai upright (`kw`) is kept out of the training and is where the thresholds are chosen. `LONG=1` makes slow notes that ring for seconds, `ds/lg*.npz`.
3. `python train.py <out.pt> <minutes> 16,20,16 [<start.pt> [<rate>]]` with the clips in `ds/tr*.npz` and `ds/va.npz`; the shipped one had a last pass of seven minutes from its own result at a rate of `7e-4`.
4. `python export.py <model.pt> 16,20,16 <repo>/src/core/listen/detector.model.json`, which also prints the chances the detector's test expects.
5. Test it on a piano neither step has heard: `npx tsx tools/listen/measure-cli.ts <folder of recordings>` (docs/hardware/acoustic-piano-input.md, section 8).

