#!/usr/bin/env python3
"""Cuts the 1991 game's people into the parts of `npm run art:render -- figures parts`, to hold ours against.

    python3 -I mi2_people.py [--ours OURS.png] [--whole] [--out OUT.png]

Reads the reference screens (local, never in git; the study-a-picture skill gathers them) and writes one sheet: a row
for each part, a column for each person, with ours under it when given. `--whole` shows them uncut. Only places in
the pictures are kept here, never a picture.
"""
import argparse
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
SCREENS = os.path.join(ROOT, "private/painter/references/game-1990s/mi2-1991/screens")
# screen, x, y of a box 34 wide on the 320 x 240 picture, the rows of the head's top and of the soles in it, and the view
PEOPLE = [
    ("4-028", 147, 94, 4, 59, "side"), ("2-034", 160, 107, 4, 58, "side"), ("2-057", 85, 106, 2, 58, "side"),
    ("2-067", 190, 108, 3, 59, "side"), ("2-067", 229, 108, 7, 59, "side"), ("4-046", 101, 107, 3, 52, "side"),
    ("4-046", 163, 107, 2, 59, "side"), ("2-061", 142, 2, 4, 60, "front"), ("4-030", 139, 86, 4, 59, "front"),
    ("2-093", 106, 83, 1, 57, "back"), ("4-048", 231, 117, 4, 48, "boy side"),
]
WIDE = 34
# the same shares of the height as PARTS in tools/art/figureSheet.ts
PARTS = [("head", 0, 0.27), ("shoulders and arms", 0.2, 0.52), ("hands", 0.44, 0.68), ("hips and legs", 0.48, 0.86), ("feet", 0.8, 1)]
ZOOM = 5
LINE = 14


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ours", help="the sheet of `art:render -- figures parts`, pasted under")
    ap.add_argument("--whole", action="store_true", help="the people uncut")
    ap.add_argument("--out", default=os.path.join(ROOT, "private/painter/people/mi2-people.png"))
    args = ap.parse_args()
    from PIL import Image, ImageDraw

    missing = [p[0] for p in PEOPLE if not os.path.exists(os.path.join(SCREENS, p[0] + ".png"))]
    if missing:
        sys.exit(f"mi2_people: no {', '.join(sorted(set(missing)))} in {SCREENS}; gather the screens first (study-a-picture skill)")
    parts = [("whole", 0, 1)] if args.whole else PARTS
    people = []
    for name, x, y, top, sole, view in PEOPLE:
        with Image.open(os.path.join(SCREENS, name + ".png")) as im:
            art = im.convert("RGB").resize((320, 240), Image.NEAREST)
        people.append((f"{name} {view}", art.crop((x, y + top, x + WIDE, y + sole))))
    rows = [max(round(im.height * (b - a)) for _, im in people) * ZOOM + LINE for _, a, b in parts]
    ours = Image.open(args.ours).convert("RGB") if args.ours else None
    wide = len(people) * (WIDE * ZOOM + 6)
    sheet = Image.new("RGB", (max(wide, ours.width if ours else 0), sum(rows) + (ours.height + LINE if ours else 0)), (24, 24, 32))
    draw = ImageDraw.Draw(sheet)
    y0 = 0
    for (part, a, b), high in zip(parts, rows):
        for n, (label, im) in enumerate(people):
            cut = im.crop((0, round(im.height * a), WIDE, round(im.height * b)))
            sheet.paste(cut.resize((cut.width * ZOOM, cut.height * ZOOM), Image.NEAREST), (n * (WIDE * ZOOM + 6), y0 + LINE))
            draw.text((n * (WIDE * ZOOM + 6) + 2, y0 + 1), part if n == 0 else label, fill=(255, 255, 160))
        y0 += high
    if ours:
        draw.text((2, y0 + 1), "ours", fill=(255, 255, 160))
        sheet.paste(ours, (0, y0 + LINE))
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    sheet.save(args.out)
    print(f"{args.out}: {sheet.width} x {sheet.height}")


if __name__ == "__main__":
    main()
