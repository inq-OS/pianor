"""check.py [--order 1-20,5-20,21-40] out.xml meta.json mid1 [mid2 ...]
Compares note onsets+pitches of the XML (ties merged, graces excluded, repeats as printed) with Mutopia MIDI.
Unisons on one onset are collapsed (MIDI does the same); onsets matched within 1 MIDI tick (tuplet rounding).
--order names the bars in the order they are played (counted from 1, a pick-up is bar 1; 17[0-2] is the first two quarters of bar 17),
for a MIDI file with its repeats written out.
An XML onset whose pitch is already sounding in the MIDI is counted 'merged' (LilyPond MIDI overlap/unison artefact)."""
import sys, re, json, collections, bisect, xml.etree.ElementTree as ET
from fractions import Fraction as F

def xml_notes(path):
    root = ET.parse(path).getroot()
    part = root.find('part'); div = None; t = F(0); graces = 0
    meas = []
    for m in part.findall('measure'):
        mstart = t; cur = t; last_on = t; mx = t; mnotes = []
        for el in m:
            if el.tag == 'attributes':
                d = el.find('divisions')
                if d is not None: div = int(d.text)
            elif el.tag == 'backup': cur -= F(int(el.find('duration').text), div)
            elif el.tag == 'forward': cur += F(int(el.find('duration').text), div); mx = max(mx, cur)
            elif el.tag == 'note':
                if el.find('grace') is not None:
                    graces += 1; continue
                dur = F(int(el.find('duration').text), div)
                if el.find('chord') is not None: on = last_on
                else: on = cur; last_on = cur; cur += dur; mx = max(mx, cur)
                p = el.find('pitch')
                if p is None: continue
                if any(x.get('type') == 'stop' for x in el.findall('tie')): continue
                midi = 12 * (int(p.find('octave').text) + 1) + 'C D EF G A B'.index(p.find('step').text) + int(float(p.findtext('alter', '0')))
                mnotes.append((on - mstart, midi))
        meas.append((mstart, mx - mstart, mnotes))
        t = mx
    return meas, graces

def in_order(meas, order):
    """the bars laid end to end in the playing order `order` ("1-20,5-20,21-40", "17[0-2]" for a part of a bar in quarters)"""
    out = []; t = F(0)
    for part in order.split(','):
        cut = re.fullmatch(r'(\d+)\[([\d./]+)-([\d./]+)\]', part)
        if cut: part = cut.group(1)
        a, _, b = part.partition('-')
        for i in range(int(a), int(b or a) + 1):
            if not 1 <= i <= len(meas): raise SystemExit(f'--order names bar {i}; the score has {len(meas)}')
            _, length, notes = meas[i - 1]
            if cut:
                lo, hi = F(cut.group(2)), F(cut.group(3))
                notes = [(o - lo, p) for o, p in notes if lo <= o < hi]; length = hi - lo
            out.append((t, length, notes)); t += length
    return out

def midi_spans(path, off):
    import mido
    mf = mido.MidiFile(path); tpb = mf.ticks_per_beat; out = []
    for tr in mf.tracks:
        t = 0; on = {}
        for msg in tr:
            t += msg.time
            if msg.type == 'note_on' and msg.velocity > 0: on.setdefault(msg.note, []).append(t)
            elif msg.type in ('note_on', 'note_off') and on.get(msg.note):
                s = on[msg.note].pop(0); out.append((F(s, tpb) + off, F(t, tpb) + off, msg.note, tpb))
    return out

if __name__ == '__main__':
    args = sys.argv[1:]; order = None
    if args[0] == '--order': order = args[1]; args = args[2:]
    xmlp, metap, mids = args[0], args[1], args[2:]
    meta = json.load(open(metap))
    meas, graces = xml_notes(xmlp)
    if order: meas = in_order(meas, order)
    ours = [(ms + o, p) for ms, L, ns in meas for o, p in ns]
    dup_x = len(ours) - len(set(ours)); ours = sorted(set(ours))
    movs = [F(a) * 4 for a, b in meta['movements']]
    spans = []
    if len(mids) == 1: spans = midi_spans(mids[0], F(0))
    else:
        assert len(mids) == len(movs)
        for a, mp in zip(movs, mids): spans += midi_spans(mp, a)
    # LilyPond shifts the whole MIDI when the piece opens with a grace note: align by the commonest offset
    diffs = collections.Counter()
    first = sorted(spans)[:60]
    for t, p in ours[:60]:
        for s0, e0, q, _ in first:
            if q == p: diffs[s0 - t] += 1
    shift = F(0)
    oset = set(ours)
    def score(sh): return sum(1 for s0, e0, q, _ in spans if (s0 - sh, q) in oset)
    cands = [F(0)] + [d for d, _ in diffs.most_common(8)]
    shift = max(cands, key=lambda d: (score(d), d == 0))
    spans = [(s0 - shift, e0 - shift, q, tp) for s0, e0, q, tp in spans]
    starts = sorted(set((s, p) for s, e, p, tpb in spans))
    dup_m = len(spans) - len(starts)
    tol = F(101, 100 * spans[0][3])
    bypitch = collections.defaultdict(list)
    for s, p in starts: bypitch[p].append(s)
    used = set(); matched = 0; merged = []; missing = []; shifts = [float(shift)]
    rest = list(ours)
    for rnd in range(3):
        left = []
        for t, p in rest:
            lst = bypitch[p]; i = bisect.bisect_left(lst, t - tol); hit = None
            while i < len(lst) and lst[i] <= t + tol:
                if (lst[i], p) not in used: hit = lst[i]; break
                i += 1
            if hit is not None: used.add((hit, p)); matched += 1
            else: left.append((t, p))
        rest = left
        if not rest: break
        # piecewise MIDI time offset (LilyPond grace-at-start artefact): try the commonest residual shift
        un = [x for x in starts if x not in used]
        dd = collections.Counter(s0 - t for t, p in rest[:80] for s0, q in un if q == p and abs(s0 - t) < 1)
        if not dd: break
        sh, c = dd.most_common(1)[0]
        if c < 5: break
        shifts.append(float(sh)); rest = [(t + sh, p) for t, p in rest]
    for t, p in rest:
        if any(s < t < e and q == p for s, e, q, _ in spans): merged.append((t, p))
        else: missing.append((t, p))
    shift = shifts[-1] if len(shifts) > 1 else shifts[0]
    extra = [x for x in starts if x not in used]
    n = len(ours)
    print(f'{xmlp.split("/")[-1]}: xml_onsets={n} midi_onsets={len(starts)} matched={matched} ({matched/max(1,n):.2%}) '
          f'merged_in_midi={len(merged)} xml_unmatched={len(missing)} midi_unmatched={len(extra)} xml_graces={graces} '
          f'match_rate={(matched+len(merged))/max(1,n):.2%} midi_shifts={[round(x,3) for x in shifts]}')
    if missing: print('  xml unmatched:', [(float(t), p) for t, p in missing[:10]])
    if extra: print('  midi unmatched:', [(round(float(t), 3), p) for t, p in extra[:10]])
