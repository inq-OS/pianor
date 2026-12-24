"""Writes the trained detector as whole numbers for the game, and prints what its test expects (README.md, step 4)."""

import json, sys
import numpy as np
import torch
from train import Net

w = [int(v) for v in sys.argv[2].split(",")]
net = Net(*w)
sd = torch.load(sys.argv[1])


def q(t):
    t = t.numpy().ravel()
    s = float(np.abs(t).max()) / 2047 or 1.0
    s = float(f"{s:.6g}")
    v = np.round(t / s).astype(int)
    return {"scale": s, "values": v.tolist()}, (v * s)


m = {
    "schemaVersion": 1,
    "about": "Trained by tools/listen/train on CC0 and CC BY piano recordings (docs/assets.md).",
    "sizes": dict(a=w[0], b=w[1], c=w[2], d=24),
}
for n, k in (("mix", "c0"), ("shape", "c1"), ("key", "c2"), ("near", "c3"), ("join", "c4"), ("out", "c5")):
    a, va = q(sd[k + ".weight"])
    b, vb = q(sd[k + ".bias"])
    m[n] = {"weights": a, "bias": b}
    sd[k + ".weight"] = torch.tensor(va, dtype=torch.float32).reshape(sd[k + ".weight"].shape)
    sd[k + ".bias"] = torch.tensor(vb, dtype=torch.float32)
json.dump(m, open(sys.argv[3], "w"), separators=(",", ":"))
net.load_state_dict(sd)
net.eval()
g = np.random.default_rng(1)
x = np.zeros((1, 4, 331), np.float32)
for l in range(4):
    x[0, l] = [-0.6 + 0.5 * np.sin(i * 0.37 * (l + 1) + l) for i in range(331)]
p = torch.sigmoid(net(torch.from_numpy(x)))[0].detach().numpy()
print([round(float(v), 4) for v in p])
