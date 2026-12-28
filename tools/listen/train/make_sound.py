"""Made-up piano playing on real recordings, with what a room and a small microphone add to it, as the bands the listener's
detector reads and the time and key of every strike (README.md, step 2)."""

import glob, os, random, re, sys
import numpy as np
import soundfile as sf

SR = 48000
PC = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
Z = "VCSL/Chordophones/Zithers/"
LIB = {  # name: (glob, regex giving pitch class + octave, midi of octave 0's C)
    "sal": ("SalamanderGrandPiano/Samples/*v*.flac", r"/([A-G]#?)(\d)v\d+\.flac", 12),
    "yam": (Z + "Upright Piano, Yamaha/Sustains/*.wav", r"Sus_([A-G]#?)(-?\d)_", 24),
    "kni": (Z + "Upright Piano, Knight/Sustains/*.wav", r"rr\d_([A-G]#?)(-?\d)\.wav", 24),
    "kaw": (Z + "Grand Piano, Kawai/Sustains/*.wav", r"sus_([A-G]#?)(-?\d)_", 24),
    "ste": (Z + "Grand Piano, Steinway B/NoSus/*.wav", r"Close_([A-G]#?)(-?\d)_", 12),
    "fb": ("old-piano-FB/samples/*.flac", r"/([A-G]#?)(\d)\.flac", 12),
    "kw": ("upright-piano-KW/samples/*.flac", r"/([A-G]#?)(\d)v[HL]", 12),
}


def read(f, secs=5):
    x, r = sf.read(f, always_2d=True, frames=int(secs * 50000))
    x = x.mean(1)
    if r != SR:
        n = int(len(x) * SR / r)
        x = np.interp(np.arange(n) * r / SR, np.arange(len(x)), x)
    return x.astype(np.float32)


from scipy.signal import fftconvolve, lfilter, butter
import scipy.sparse as sp

SECS = 6
HOP = 512
N = 4096
B0 = 9
NB = 331


def filt():
    bh = SR / N
    W = np.zeros((NB, N // 2 + 1), np.float32)
    f = np.arange(N // 2 + 1) * bh
    for b in range(NB):
        fc = 440 * 2 ** ((B0 + b / 3 - 69) / 12)
        w = max(bh, fc * (2 ** (1 / 36) - 1))
        t = np.maximum(0, 1 - np.abs(f - fc) / w)
        W[b] = t / max(t.sum(), 1e-9)
    return sp.csr_matrix(W)


FW = filt()
WIN = np.hanning(N + 1)[:-1].astype(np.float32)


def feats(x):
    # frame i ends at sample (i+1)*HOP
    p = np.concatenate([np.zeros(N - HOP, np.float32), x])
    n = (len(p) - N) // HOP + 1
    F = np.lib.stride_tricks.sliding_window_view(p, N)[::HOP][:n] * WIN
    M = np.abs(np.fft.rfft(F, axis=1)).astype(np.float32) / (N / 4)
    return np.log10((FW @ M.T).T + 1e-5)


def load(names):
    L = {}
    for n in names:
        g, r, b = LIB[n]
        d = {}
        fs = sorted(glob.glob(g))
        if n == "sal":
            fs = [f for f in fs if int(re.search(r"v(\d+)\.flac", f)[1]) % 3 == 1]
        for f in fs:
            m = re.search(r, f)
            if not m:
                continue
            x = read(f, 4)
            pk = np.abs(x).max()
            if pk < 1e-5:
                continue
            on = int(np.argmax(np.abs(x) > pk * 0.1))
            x = x / pk
            d.setdefault(PC[m[1]] + 12 * int(m[2]) + b, []).append((x, on))
        L[n] = d
    rel = [
        read(f, 1)
        for f in (
            sorted(glob.glob("SalamanderGrandPiano/Samples/rel*.flac"))[::4]
            + sorted(glob.glob("VCSL/Chordophones/Zithers/Upright Piano, */Releases/*.wav"))[::6]
        )
    ]
    L["rel"] = [x / np.abs(x).max() for x in rel if np.abs(x).max() > 1e-5]
    return L


def rir(R):
    t60 = R.uniform(0.12, 0.9)
    n = int(SR * t60)
    h = np.random.default_rng(R.getrandbits(32)).standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    b, a = butter(1, R.uniform(2000, 9000) / (SR / 2))
    h = lfilter(b, a, h)
    h /= np.sqrt((h**2).sum())
    h *= 10 ** (R.uniform(-22, -1) / 20)
    d = int(SR * R.uniform(0.001, 0.008))
    o = np.zeros(n + d)
    o[0] = 1
    o[d:] += h
    return o.astype(np.float32)


def thump(R, rg):
    n = int(SR * 0.15)
    t = np.arange(n) / SR
    x = rg.standard_normal(n)
    lo = R.uniform(40, 200)
    hi = lo + R.uniform(150, 2500)
    b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], "band")
    x = lfilter(b, a, x)
    x /= np.abs(x).max() + 1e-9
    for _ in range(R.randint(0, 5)):
        x += (
            R.uniform(0.1, 0.8)
            * np.sin(2 * np.pi * np.exp(R.uniform(np.log(50), np.log(900))) * t + R.uniform(0, 6))
            * np.exp(-t / R.uniform(0.008, 0.05))
        )
    x *= np.minimum(1, t / 0.002) * np.exp(-t / R.uniform(0.008, 0.05))
    return x / np.abs(x).max()


def click(R):
    f = R.choice([1000, 1600, 1000, 1600, 800, 1200, R.uniform(500, 3000)])
    n = int(SR * 0.06)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t)
    if R.random() < 0.7:
        s = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, int(20000 / f) + 1, 2))
    return s * np.minimum(1, t / 0.001) * np.exp(-t * R.uniform(100, 250))


def voice(R, n):
    t = np.arange(n) / SR
    f = R.uniform(130, 450)
    g = f * 2 ** ((R.uniform(-5, 5) * t / (n / SR) + R.uniform(0.05, 0.5) * np.sin(2 * np.pi * R.uniform(4, 7) * t)) / 12)
    ph = 2 * np.pi * np.cumsum(g) / SR
    fs = [R.uniform(300, 900), R.uniform(900, 2400), R.uniform(2300, 3300)]
    s = 0
    for k in range(1, 16):
        a = sum(np.exp(-(((k * f - c) / 180) ** 2)) for c in fs) + 0.03
        s = s + a * np.sin(k * ph + k)
    e = np.minimum(1, np.minimum(t / 0.05, (n / SR - t) / 0.06))
    return s / np.abs(s).max() * e


def add(o, x, i, g):
    if i < 0:
        x = x[-i:]
        i = 0
    m = min(len(o) - i, len(x))
    if m > 0:
        o[i : i + m] += g * x[:m]


def clip(L, names, seed):
    R = random.Random(seed)
    rg = np.random.default_rng(seed)
    d = L[R.choice(names)]
    n = SECS * SR
    o = np.zeros(n, np.float32)
    keys = sorted(d)
    tune = R.uniform(-35, 35)
    ev = []
    t = R.uniform(0.25, 0.7)
    style = R.choice(["mel", "mel", "two", "chord", "chord", "rand", "dense", "quiet"])
    if os.environ.get("LONG"):
        style = R.choice(["mel", "mel", "two", "chord"])
    pedal = R.random() < 0.25
    base = R.randint(45, 76)
    step = R.choice([0.15, 0.25, 0.35, 0.5, 0.7, 1])
    dyn = R.uniform(-20, 0)
    if os.environ.get("LONG"):
        step = R.choice([1.5, 2.5, 4])
        pedal = R.random() < 0.5
    lastk = base
    thumps = R.random() < 0.6
    tl = R.uniform(-45, -15)
    extra = 0
    while t < SECS - 0.1:
        if style == "quiet":
            ks = [] if R.random() < 0.7 else [R.randint(21, 108)]
        elif style == "mel":
            lastk = max(21, min(108, lastk + R.choice([-4, -3, -2, -1, -1, 0, 1, 1, 2, 3, 4, 5, -5, 7, -7, 12, -12])))
            ks = [lastk]
        elif style == "two":
            ks = [min(108, base + R.choice([0, 2, 4, 5, 7]))]
            if R.random() < 0.6:
                ks.append(max(21, base - R.choice([12, 24, 19, 17, 8, 5, 15, 16, 7])))
        elif style == "chord":
            r = R.randint(33, 84)
            c = R.choice(
                [
                    [0, 4, 7],
                    [0, 3, 7],
                    [0, 4, 7, 12],
                    [0, 5, 9],
                    [0, 3, 8],
                    [0, 7],
                    [0, 4],
                    [0, 3],
                    [0, 12],
                    [0, 7, 12],
                    [0, 4, 7, 10],
                    [0, 1],
                    [0, 2],
                    [0, 5],
                    [0, 3, 6],
                    [0, 12, 24],
                    [0, 19],
                ]
            )
            ks = [r + i for i in c]
            if R.random() < 0.3:
                ks.append(r - R.choice([12, 24, 5, 17]))
        elif style == "rand":
            ks = [R.randint(21, 108) for _ in range(R.randint(1, 5))]
        else:
            ks = [max(21, min(108, base + R.randint(-14, 14)))]
        ks = sorted({k for k in ks if 21 <= k <= 108})
        for k in ks:
            near = min(keys, key=lambda q: abs(q - k) + R.random() * 0.8)
            if abs(near - k) > 4:
                continue
            x, on = R.choice(d[near])
            c = (k - near) * 100 + tune + R.gauss(0, 4)
            ra = 2 ** (c / 1200)
            tt = t + (abs(R.gauss(0, 0.008)) if len(ks) > 1 else 0)
            g = 10 ** ((dyn + R.uniform(-14, 0)) / 20)
            dur = R.choice([0.6, 0.9, 1.1, 2]) * step if not pedal else 5
            nn = min(int((dur + 0.4) * SR), int((len(x) - 1) / ra), n)
            y = np.interp(np.arange(nn) * ra, np.arange(len(x)), x)
            off = int(on / ra)
            j = off + int(dur * SR)
            if j < nn:
                y[j:] *= np.exp(-np.arange(nn - j) / SR / R.uniform(0.02, 0.07))
            s = int(tt * SR)
            add(o, y, s - off, g)
            ev.append((s / SR, k, g))
            if thumps:
                add(o, thump(R, rg), s - int(R.uniform(-0.005, 0.065) * SR), g * 10 ** ((tl + R.uniform(-8, 8)) / 20))
            if R.random() < 0.3 and not pedal:
                add(o, R.choice(L["rel"]), s + int(dur * SR), g * 10 ** (R.uniform(-45, -15) / 20))
        t += step * R.choice([1, 1, 1, 1, 0.5, 2]) if style != "dense" else R.uniform(0.1, 0.25)
    top = max(np.abs(o).max(), 1e-2)
    ref = top if ev else 10 ** (R.uniform(-30, 0) / 20)
    if R.random() < 0.3:
        p = R.uniform(0.3, 1)
        ts = R.uniform(0, p)
        g = ref * 10 ** (R.uniform(-30, 3) / 20)
        while ts < SECS:
            add(o, click(R), int(ts * SR), g)
            ts += p
    if R.random() < 0.35:
        for _ in range(R.randint(1, 6)):
            add(o, R.choice([lambda: thump(R, rg), lambda: R.choice(L["rel"])])(), R.randrange(n), ref * 10 ** (R.uniform(-35, -3) / 20))
    if R.random() < 0.2:
        for _ in range(R.randint(1, 4)):
            add(o, voice(R, int(R.uniform(0.15, 1.2) * SR)), R.randrange(n), ref * 10 ** (R.uniform(-35, -5) / 20))
    if R.random() < 0.85:
        o = fftconvolve(o, rir(R))[:n]
    if R.random() < 0.6:
        b, a = butter(R.choice([1, 2]), R.uniform(40, 350) / (SR / 2), "high")
        o = lfilter(b, a, o)
    if R.random() < 0.6:
        b, a = butter(1, R.uniform(1500, 10000) / (SR / 2))
        o = lfilter(b, a, o)
    for _ in range(R.randint(0, 4)):  # peaks and dips of a small microphone
        w = 2 * np.pi * np.exp(R.uniform(np.log(100), np.log(6000))) / SR
        A = 10 ** (R.uniform(-9, 9) / 40)
        al = np.sin(w) / 2 / R.uniform(0.7, 4)
        o = lfilter([1 + al * A, -2 * np.cos(w), 1 - al * A], [1 + al / A, -2 * np.cos(w), 1 - al / A], o)
    o = o / max(np.abs(o).max(), 1e-3)
    if not ev:
        o *= ref
    z = rg.standard_normal(n)
    c = R.choice(["w", "p", "b"])
    if c != "w":
        F = np.fft.rfft(z)
        f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 20)
        z = np.fft.irfft(F / f ** (0.5 if c == "p" else 1), n)
    z /= z.std()
    o = o + z * 10 ** (-R.uniform(35, 75) / 20)
    if R.random() < 0.2:
        q = np.arange(n) / SR
        o = o + 10 ** (-R.uniform(40, 65) / 20) * sum(np.sin(2 * np.pi * 50 * k * q + k) / k for k in range(1, 8))
    o = np.clip(o * 10 ** (R.uniform(-42, 0) / 20), -1, 1).astype(np.float32)
    return o, ev


if __name__ == "__main__":
    part, count, out, names = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4].split(",")
    L = load(names)
    X = []
    E = []
    for i in range(count):
        o, ev = clip(L, names, part * 100000 + i)
        X.append(feats(o).astype(np.float16))
        E += [(i, t, k) for t, k, _ in ev]
    np.savez(out, X=np.stack(X), E=np.array(E, np.float32))
