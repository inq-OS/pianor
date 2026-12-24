"""Trains the detector (README.md, step 3)."""

import glob, sys, time
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

# distances of the bands read for a key (PARTIAL_BANDS and LOOK_BACK in detector.ts), and the lowest key's own band
H = [-36, 0, 21, 36, 57, 72, 84, 93, 101, 108]
LAGS = [0, 3, 6, 10]
K0 = 36


class Net(nn.Module):
    def __init__(s, a=16, b=20, c=16):
        super().__init__()
        n = len(H) * len(LAGS)
        s.c0 = nn.Conv1d(n + 1, a, 1)
        s.c1 = nn.Conv1d(a, b, 5, padding=2)
        s.c2 = nn.Conv1d(b, c, 3, stride=3)
        s.c3 = nn.Conv1d(c, c, 25, padding=12, groups=c)
        s.c4 = nn.Conv1d(2 * c, 24, 1)
        s.c5 = nn.Conv1d(24, 1, 1)

    def forward(s, x):  # x: B,lags,331 normalised
        B, L, N = x.shape
        p = F.pad(x, (36, 110), value=-1.0)
        # bins outside: silence
        # key grid: 264 bins from K0-1 (so that stride 3 is centred on keys)
        st = 36 + K0 - 1
        ch = torch.cat(
            [
                (
                    p[:, :, st + h : st + h + 264]
                    if st + h + 264 <= p.shape[2]
                    else F.pad(p[:, :, st + h :], (0, st + h + 264 - p.shape[2]), value=-1.0)
                )
                for h in H
            ],
            1,
        )
        r = torch.linspace(-1, 1, 264, device=x.device).expand(B, 1, 264)
        y = F.relu(s.c0(torch.cat([ch, r], 1)))
        y = F.relu(s.c1(y))
        y = F.relu(s.c2(y))
        z = torch.cat([y, F.relu(s.c3(y))], 1)
        return s.c5(F.relu(s.c4(z)))[:, 0]


def norm(x):
    return x / 2.5 + 1  # -5..0 -> -1..1


torch.set_num_threads(4)
HOP = 512 / 48000


def load(fs):
    X = []
    T = []
    n0 = 0
    for f in fs:
        z = np.load(f)
        x = z["X"]
        X.append(x)
        e = z["E"].copy()
        e[:, 0] += n0
        T.append(e)
        n0 += len(x)
    X = np.concatenate(X)
    T = np.concatenate(T)
    C, Fr, _ = X.shape
    Y = np.zeros((C, Fr, 88), np.int8)  # 1 pos, -1 ignore
    d = (np.arange(Fr) + 1) * HOP
    for c, t, k in T:
        q = d - t
        k = int(k) - 21
        r = Y[int(c), :, k]
        pos = (q >= 0.045) & (q <= 0.1)
        ig = (q >= 0.015) & (q <= 0.15)
        r[ig & (r != 1)] = -1
        r[pos] = 1
    return torch.from_numpy(X), torch.from_numpy(Y), T


def batchidx(X, c, t):
    return norm(torch.stack([X[c, (t - l).clamp(min=0)] for l in LAGS], 1).float())


def decode(P, thr, ref=9):  # P frames,88 -> list(frame,key): local maximum above thr
    out = []
    for k in np.where(P.max(0) > thr)[0]:
        last = -99
        for i in np.where(P[:, k] > thr)[0]:
            if i - last > ref:
                out.append((i, k))
            last = i if i - last > ref else last
    return out


def evaluate(net, X, T, thrs=(0.3, 0.5, 0.7, 0.85)):
    net.eval()
    res = {q: [0, 0, 0] for q in thrs}
    with torch.no_grad():
        for c in range(len(X)):
            t = torch.arange(X.shape[1])
            P = torch.sigmoid(net(batchidx(X, torch.full_like(t, c), t))).numpy()
            tr = T[T[:, 0] == c]
            for q in thrs:
                D = decode(P, q)
                used = set()
                for i, k in D:
                    tt = (i + 1) * HOP
                    m = [j for j, (a, b, n) in enumerate(tr) if n - 21 == k and 0 < tt - b < 0.17 and j not in used]
                    if m:
                        used.add(m[0])
                        res[q][0] += 1
                    else:
                        res[q][1] += 1
                res[q][2] += len(tr) - len(used)
    net.train()
    return {q: (round(a / (a + b + 1e-9), 3), round(a / (a + c + 1e-9), 3)) for q, (a, b, c) in res.items()}


if __name__ == "__main__":
    out = sys.argv[1]
    mins = float(sys.argv[2])
    w = [int(v) for v in sys.argv[3].split(",")]
    top = float(sys.argv[5]) if len(sys.argv) > 5 else 2e-3
    X, Y, _ = load(sorted(glob.glob("ds/tr*.npz")))
    V, _, VT = load(["ds/va.npz"])
    print(X.shape, flush=True)
    C, Fr, _ = X.shape
    any_ = (Y != 0).any(2)
    pi = any_.nonzero()
    ni = (~any_).nonzero()
    net = Net(*w)
    print(sum(p.numel() for p in net.parameters()), "numbers")
    if len(sys.argv) > 4:
        net.load_state_dict(torch.load(sys.argv[4]))
    opt = torch.optim.AdamW(net.parameters(), top, weight_decay=1e-3)
    t0 = time.time()
    st = 0
    run = 0
    nxt = mins * 60 / 4
    while time.time() - t0 < mins * 60:
        fr = (time.time() - t0) / (mins * 60)
        lr = top * min(1, st / 200) * (0.5 + 0.5 * np.cos(np.pi * fr)) + 2e-5
        for g in opt.param_groups:
            g["lr"] = lr
        a = pi[torch.randint(len(pi), (384,))]
        b = ni[torch.randint(len(ni), (256,))]
        i = torch.cat([a, b])
        x = batchidx(X, i[:, 0], i[:, 1])
        x = x + (torch.rand(len(x), 1, 1) - 0.5) * 0.5
        x = x.clamp(min=-1.0)
        y = Y[i[:, 0], i[:, 1]]
        o = net(x)
        m = (y >= 0).float()
        l = F.binary_cross_entropy_with_logits(o, (y > 0).float(), reduction="none")
        p = torch.sigmoid(o.detach())
        foc = torch.where(y > 0, (1 - p), p)
        loss = (l * m * (foc + 0.1)).sum() / len(x)
        opt.zero_grad()
        loss.backward()
        opt.step()
        st += 1
        run = 0.98 * run + 0.02 * loss.item()
        if time.time() - t0 > nxt:
            print(st, round(time.time() - t0), round(run, 4), evaluate(net, V, VT), flush=True)
            nxt += mins * 60 / 4
            torch.save(net.state_dict(), out)
    torch.save(net.state_dict(), out)
    print(st, round(run, 4), evaluate(net, V, VT))
