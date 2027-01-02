"""ly2xml: Mutopia LilyPond subset -> MusicXML (grand staff). usage: ly2xml.py in.ly out.xml [meta.json]"""
import sys, os, re, json, math
from fractions import Fraction as F
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lyparse import parse, N, Pitch

NAT = [0, 2, 4, 5, 7, 9, 11]

# ------------------------------------------------------------- pitch passes
def resolve_rel(ref, p):
    r = ref.dia()
    o = (r - p.step + 3) // 7
    p.oct = o + p.oct
    if p.check is not None and p.oct != p.check:
        WARN.append(f'octave check fails {p.step}/{p.oct} -> {p.check}')
        p.oct = p.check
    return p

def rel_pass(node, ref, st):
    """st: dict(old, lastchord). returns new ref"""
    k = node.kind
    if k == 'note':
        if not node.pitches: return ref
        if node.q:
            node.pitches = [p.key() for p in (st['lastchord'] or [])]
            return ref
        base = ref
        for p in node.pitches:
            resolve_rel(base, p); base = p
        if node.chord: st['lastchord'] = [p.copy() for p in node.pitches]
        return node.pitches[-1] if (st['old'] and node.chord) else node.pitches[0]
    if k == 'rel':
        abs_pass(node, st)
        return ref
    if k in ('trans', 'fixed'):
        abs_pass(node, st); return ref
    if k in ('seq', 'sim'):
        for it in node.items: ref = rel_pass(it, ref, st)
        return ref
    if k == 'repeat':
        ref = rel_pass(node.body, ref, st)
        for a in node.alts: ref = rel_pass(a, ref, st)
        return ref
    if k in ('ctx', 'tup', 'grace', 'unfold'):
        return rel_pass(node.music, ref, st) if node.music is not None else ref
    if k == 'aftergrace':
        ref = rel_pass(node.main, ref, st); return rel_pass(node.g, ref, st)
    return ref

def abs_pass(node, st):
    """walk absolute music; process \\relative/\\fixed nodes inside."""
    k = node.kind
    if k == 'rel':
        ref = node.ref if node.ref is not None else Pitch(3, 0, 0)  # f
        if node.ref is not None and node.ref.oct is None: pass
        sub = {'old': node.old, 'lastchord': None}
        rel_pass(node.music, ref, sub)
        node.kind = 'done_rel'; return
    if k == 'fixed':
        def add(n):
            if n.kind == 'note' and not n.rest:
                for p in n.pitches: p.oct += node.a.oct
            for c in children(n):
                if c.kind in ('rel',): abs_pass(c, st)
                else: add(c)
        add(node.music); node.kind = 'done_fixed'; return
    for c in children(node): abs_pass(c, st)

def children(n):
    k = n.kind
    if k in ('seq', 'sim'): return list(n.items)
    if k == 'repeat': return [n.body] + list(n.alts)
    if k in ('ctx', 'tup', 'grace', 'unfold', 'rel', 'trans', 'fixed', 'done_rel', 'done_fixed'):
        return [n.music] if n.music is not None else []
    if k == 'aftergrace': return [n.main, n.g]
    return []

def transpose_pitch(p, a, b):
    dd = b.dia() - a.dia(); ds = b.midi() - a.midi()
    nd = p.dia() + dd; nm = p.midi() + ds
    p.step = nd % 7; p.oct = nd // 7
    p.alter = nm - (48 + 12 * p.oct + NAT[p.step])

def trans_pass(node):
    for c in children(node): trans_pass(c)
    if node.kind == 'trans':
        def ap(n):
            if n.kind == 'note' and not n.rest:
                for p in n.pitches: transpose_pitch(p, node.a, node.b)
            if n.kind == 'key': transpose_pitch(n.p, node.a, node.b)
            for c in children2(n): ap(c)
        ap(node.music)
        node.kind = 'done_trans'

def children2(n):
    if n.kind == 'done_trans': return [n.music]
    return children(n)

# ------------------------------------------------------------- timeline
def durval(d):
    log, dots, fac = d
    base = F(1, 2 ** log) if log >= 0 else F(2 ** -log)
    return base * (2 - F(1, 2 ** dots)) * fac

class Walker:
    def __init__(s):
        s.events = []; s.attrs = []; s.repeats = {}; s.staff_names = {}; s.nstaff = 0
        s.simid = 0; s.pending = {}; s.seq = 0

    def prescan(s, node, in_staff=False):
        if node.kind == 'ctx' and node.typ == 'Staff':
            if in_staff and node.new:
                node.staff_idx = None; return
            if node.new or node.name is not None or not in_staff:
                if node.name is None or node.name not in s.staff_names:
                    s.nstaff += 1
                    idx = s.nstaff
                    if node.name is not None: s.staff_names[node.name] = idx
                    node.staff_idx = idx
                else:
                    node.staff_idx = s.staff_names[node.name]
            else:
                node.staff_idx = None
            if node.music is not None: s.prescan(node.music, True)
            return
        for c in children2(node): s.prescan(c, in_staff)

    def emit_attr(s, kind, t, st, **kw):
        if st['grace']: t = st['grace'][1]
        s.attrs.append(dict(kind=kind, t=t, staff=st['staff'], **kw))

    def walk(s, node, t, st):
        k = node.kind
        if k == 'note':
            d = durval(node.dur) * st['scale']
            if node.rest == 'skip':
                return t + d
            s.seq += 1
            ev = dict(id=s.seq, t=t, dur=d, kind=node.rest or 'note', voice=st['voice'], staff=st['staff'],
                      pitches=[] if node.rest else [(p.step, p.alter, p.oct, p.force, p.caut) for p in node.pitches],
                      fingers=[] if node.rest else [p.finger for p in node.pitches],
                      written=node.dur, scale=st['scale'], tie=node.tie, tiestop=set(), grace=None, tup=[],
                      marks=list(getattr(node, 'marks', [])))
            if st['grace']:
                ev['grace'] = st['grace'][0]; ev['t'] = st['grace'][1]; ev['gpos'] = t; ev['dur'] = 0
                ev['gdur'] = d
            mids = set(48 + 12 * p[2] + NAT[p[0]] + p[1] for p in ev['pitches'])
            v = st['voice']
            if not st['grace']:
                pend = s.pending.get(v, set())
                ev['tiestop'] = pend & mids
                s.pending[v] = set(mids) if node.tie else {48 + 12 * p.oct + NAT[p.step] + p.alter for p in node.pitches if p.tie}
                ev['tie'] = bool(s.pending[v]); ev['tieset'] = set(s.pending[v])
            if ev['kind'] in ('rest', 'mrest') and not st['grace']:
                pass
            # a grace group's notes follow each other on its own clock (gpos), which starts at 0 and never moves the music
            if st.get('dyn'): return t + d
            s.events.append(ev)
            return t + d
        if k == 'seq':
            for it in node.items: t = s.walk(it, t, st)
            return t
        if k == 'sim':
            end = t; s.simid += 1; sid = s.simid
            for i, it in enumerate(node.items):
                st2 = dict(st)
                if i > 0:
                    st2['voice'] = st['voice'] + (('b', sid, i),)
                end = max(end, s.walk(it, t, st2))
            return end
        if k == 'ctx':
            st2 = dict(st)
            if node.typ == 'Staff' and st.get('in_staff') and node.new:
                st2['dyn'] = True; WARN.append('nested (ossia) staff ignored')
            elif node.typ == 'Staff':
                st2['in_staff'] = True
                if node.staff_idx is not None:
                    st2['staff'] = node.staff_idx
                    st2['voice'] = (('S', node.staff_idx),)
            elif node.typ == 'Voice':
                if node.name is not None: st2['voice'] = (('V', node.name),)
                elif node.new:
                    s.simid += 1; st2['voice'] = (('V', '#%d' % s.simid),)
            elif node.typ in ('Dynamics', 'Lyrics', 'FiguredBass', 'ChordNames', 'FretBoards'):
                st2['dyn'] = True
            if node.music is None: return t
            if st2.get('dyn'):
                return s.walk(node.music, t, st2)
            return s.walk(node.music, t, st2)
        if k == 'change':
            if node.typ == 'Staff':
                if node.name not in s.staff_names: raise Exception('unknown staff ' + str(node.name))
                st['staff'] = s.staff_names[node.name]
            return t
        if k in ('done_rel', 'done_trans', 'done_fixed', 'unfold'):
            st2 = st
            if k == 'unfold':
                st2 = dict(st); st2['unfold'] = True
            return s.walk(node.music, t, st2) if node.music is not None else t
        if k == 'tup':
            st2 = dict(st); st2['scale'] = st['scale'] * node.fac
            n0 = len(s.events)
            end = s.walk(node.music, t, st2)
            if not st['grace']:
                evs = [e for e in s.events[n0:] if e['voice'] == st['voice'] and not e['grace']]
                if not evs: evs = [e for e in s.events[n0:] if not e['grace']]
                span = durval(node.span) * st['scale'] if node.span else None
                grp = []; acc = F(0)
                for e in evs:
                    grp.append(e); acc += e['dur']
                    if span and acc >= span and acc % span == 0:
                        s.mark_tup(grp, node.fac); grp = []
                if grp: s.mark_tup(grp, node.fac)
            return end
        if k == 'grace':
            if st['grace']: return s.walk(node.music, t, st)
            st2 = dict(st); st2['grace'] = (node.gk, t)
            s.walk(node.music, F(0), st2)
            return t
        if k == 'aftergrace':
            e = s.walk(node.main, t, st)
            st2 = dict(st); st2['grace'] = ('afterGrace', e)
            s.walk(node.g, F(0), st2)
            return e
        if k == 'repeat':
            n = node.n; alts = node.alts
            unfold = st.get('unfold') or node.typ in ('unfold', 'percent')
            if node.typ == 'tremolo':
                st2 = dict(st); st2['scale'] = st['scale'] * n
                # each note lasts n times longer (display); timing equal to unfolded total
                return s.walk(node.body, t, st2)
            if unfold:
                for i in range(n):
                    t = s.walk(node.body, t, st)
                    if alts:
                        j = max(0, i - (n - len(alts)))
                        t = s.walk(alts[min(j, len(alts) - 1)], t, st)
                return t
            start = t
            t = s.walk(node.body, t, st)
            body_end = t; ar = []
            k_ = len(alts)
            for j, a in enumerate(alts):
                a0 = t; t = s.walk(a, t, st)
                if j == 0: nums = list(range(1, n - k_ + 2))
                else: nums = [n - k_ + 1 + j]
                ar.append((a0, t, nums))
            key = (start, body_end)
            if key not in s.repeats or len(ar) > len(s.repeats[key]['alts']):
                s.repeats[key] = dict(start=start, body_end=body_end, alts=ar, n=n)
            return t
        if k == 'clef':
            if not st['grace'] and not st.get('dyn'): s.emit_attr('clef', t, st, v=node.v)
            return t
        if k == 'key':
            if not st.get('dyn'): s.emit_attr('key', t, st, p=node.p, mode=node.mode)
            return t
        if k == 'time':
            s.emit_attr('time', t, st, n=node.n, d=node.d); return t
        if k == 'partial':
            s.emit_attr('partial', t, st, dur=durval(node.dur)); return t
        if k == 'tempo':
            s.emit_attr('tempo', t, st, text=node.text, mm=node.mm); return t
        if k == 'bar':
            s.emit_attr('bar', t, st, v=node.v); return t
        return t

    def mark_tup(s, grp, fac):
        if len(grp) < 1: return
        grp[0]['tup'].append(('start', fac)); grp[-1]['tup'].append(('stop', fac))

# ------------------------------------------------------------- helpers
TYPES = {-2: 'long', -1: 'breve', 0: 'whole', 1: 'half', 2: 'quarter', 3: 'eighth', 4: '16th', 5: '32nd', 6: '64th', 7: '128th', 8: '256th'}

def decompose(d):
    """d in whole notes -> list of (log, dots, value)"""
    out = []
    while d > 0:
        for log in range(-1, 9):
            v = F(1, 2 ** log) if log >= 0 else F(2)
            if v <= d:
                dots = 0; tot = v
                while dots < 3 and tot + v / 2 ** (dots + 1) <= d:
                    dots += 1; tot += v / 2 ** dots
                out.append((log, dots, tot)); d -= tot; break
        else:
            out.append((8, 0, d)); break
    return out

def key_fifths(p, mode):
    base = {0: 0, 1: 2, 2: 4, 3: -1, 4: 1, 5: 3, 6: 5}[p.step] + 7 * int(p.alter)
    off = {'major': 0, 'ionian': 0, 'minor': -3, 'aeolian': -3, 'dorian': -2, 'mixolydian': -1,
           'lydian': 1, 'phrygian': -4, 'locrian': -5}.get(mode, 0)
    return base + off

def key_alters(fifths):
    order_sharp = [3, 0, 4, 1, 5, 2, 6]
    a = {}
    if fifths > 0:
        for s in order_sharp[:fifths]: a[s] = 1
    elif fifths < 0:
        for s in list(reversed(order_sharp))[:-fifths]: a[s] = -1
    return a

CLEFS = {'treble': ('G', 2, 0), 'violin': ('G', 2, 0), 'G': ('G', 2, 0), 'G2': ('G', 2, 0),
         'bass': ('F', 4, 0), 'F': ('F', 4, 0), 'alto': ('C', 3, 0), 'C': ('C', 3, 0), 'tenor': ('C', 4, 0),
         'treble_8': ('G', 2, -1), 'treble^8': ('G', 2, 1), 'bass_8': ('F', 4, -1), 'G_8': ('G', 2, -1)}

ACC = {0: 'natural', 1: 'sharp', -1: 'flat', 2: 'double-sharp', -2: 'flat-flat'}

def esc(x): return x.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

# ------------------------------------------------------------- main conversion
WARN = []
DIV = [1]

def convert(path, out, meta_out=None):
    src = open(path, encoding='utf-8', errors='replace').read()
    base = os.path.dirname(os.path.abspath(path))
    def inc(m, depth=[0]):
        name = m.group(1)
        f = os.path.join(base, os.path.basename(name))
        if os.path.basename(name) == name and os.path.isfile(f) and depth[0] < 20:
            depth[0] += 1
            return re.sub(r'\\include\s*"([^"]+)"', inc, open(f, encoding='utf-8', errors='replace').read())
        return m.group(0)
    src = re.sub(r'\\include\s*"([^"]+)"', inc, src)
    P, w = parse(src)
    WARN.extend(w)
    scores = [s for s in P.scores if s['layout'] and s['music'] is not None]
    midi_scores = [s for s in P.scores if s['midi']]
    W = Walker(); t0 = F(0); movements = []
    for sc in scores:
        m = sc['music']
        abs_pass(m, {}); trans_pass(m)
        W.staff_names = {}; W.nstaff = 0
        W.prescan(m)
        st = dict(staff=1, voice=(('S', 1),), scale=F(1), grace=None, unfold=False)
        if not any(a['kind'] == 'tempo' for a in W.attrs if a['t'] >= t0):
            pass
        n0 = len(W.attrs)
        end = W.walk(m, t0, st)
        if not any(a['kind'] == 'tempo' and a.get('mm') for a in W.attrs[n0:]):
            mt = sc.get('midi_tempo') or next((x.get('midi_tempo') for x in midi_scores if x.get('midi_tempo')), None)
            if mt: W.attrs.append(dict(kind='tempo', t=t0, staff=1, text=None, mm=((mt[0].bit_length() - 1, mt[1], F(1)), mt[2]), hidden=True))
        movements.append((t0, end))
        t0 = end
    if max((e['staff'] for e in W.events), default=1) > 2:
        raise Exception('more than 2 staves')
    total = t0
    xml, info = write_xml(W, total, movements, src)
    open(out, 'w', encoding='utf-8').write(xml)
    if meta_out:
        json.dump(dict(movements=[[str(a), str(b)] for a, b in movements], warnings=WARN, **info),
                  open(meta_out, 'w'), indent=1)
    return W

def measure_bounds(W, total):
    times = sorted({(a['t'], a['n'], a['d']) for a in W.attrs if a['kind'] == 'time'})
    partials = sorted({(a['t'], a['dur']) for a in W.attrs if a['kind'] == 'partial'})
    forced = set()
    for r in W.repeats.values():
        forced.add(r['start']); forced.add(r['body_end'])
        # the last ending does not close a bar: a short one is filled by the pick-up that follows it
        for j, (a0, a1, _) in enumerate(r['alts']):
            forced.add(a0)
            if j < len(r['alts']) - 1: forced.add(a1)
    for t, _, _ in times: forced.add(t)
    forced = sorted(x for x in forced if x > 0)
    def tsig(t):
        cur = (4, 4)
        for tt, n, d in times:
            if tt <= t: cur = (n, d)
        return cur
    bounds = [F(0)]; pos = F(0)
    while pos < total:
        n, d = tsig(pos); L = F(n, d); nxt = pos + L
        for q, p in partials:
            if pos <= q < nxt: nxt = q + p
        for f in forced:
            if pos < f < nxt: nxt = f; break
        bounds.append(nxt); pos = nxt
    if bounds[-1] > total and len(bounds) > 2: bounds[-1] = total
    return bounds, tsig

def write_xml(W, total, movements, src):
    events = W.events
    bounds, tsig = measure_bounds(W, total)
    # split events across bounds
    import bisect
    newev = []
    for e in events:
        if e['grace'] or e['dur'] == 0:
            newev.append(e); continue
        a, b = e['t'], e['t'] + e['dur']
        i = bisect.bisect_right(bounds, a)
        if i < len(bounds) and bounds[i] < b:
            cuts = [a] + [x for x in bounds if a < x < b] + [b]
            for j in range(len(cuts) - 1):
                p = dict(e); p['t'] = cuts[j]; p['dur'] = cuts[j+1] - cuts[j]; p['split'] = True
                p['tup'] = e['tup'] if j == 0 else []
                if e['kind'] == 'note':
                    mids = {48 + 12 * x[2] + NAT[x[0]] + x[1] for x in e['pitches']}
                    p['tiestop'] = e['tiestop'] if j == 0 else mids
                    p['tie'] = e['tie'] if j == len(cuts) - 2 else True
                    p['tieset'] = e.get('tieset', mids) if j == len(cuts) - 2 else mids
                newev.append(p)
        else:
            newev.append(e)
    events = newev
    # overlap resolution within voice keys
    byv = {}
    for e in events: byv.setdefault(e['voice'], []).append(e)
    for v, evs in list(byv.items()):
        evs.sort(key=lambda e: (e['t'], 0 if e['grace'] else 1, e.get('gpos', 0), e['id']))
        lanes = [[F(-1), v, None, None]]  # end time, key, last t, last dur
        for e in evs:
            if e['grace']: continue
            for lane in lanes:
                if lane[0] <= e['t'] or (lane[2] == e['t'] and lane[3] == e['dur'] and e['kind'] == 'note'):
                    break
            else:
                lane = [F(-1), v + (('ovf', len(lanes)),), None, None]; lanes.append(lane)
            e['voice'] = lane[1]; lane[0] = max(lane[0], e['t'] + e['dur']); lane[2] = e['t']; lane[3] = e['dur']
            if e['kind'] != 'note': lane[2] = None
    # same-onset same-duration events in one voice are merged as chords at write time
    # voice numbering per home staff with interval colouring
    vinfo = {}
    for e in events:
        if e['kind'] == 'mrest' and False: pass
        vi = vinfo.setdefault(e['voice'], dict(s=e['t'], e=e['t'] + e['dur'], st={1: 0, 2: 0}))
        vi['s'] = min(vi['s'], e['t']); vi['e'] = max(vi['e'], e['t'] + e['dur']); vi['st'][e['staff']] = vi['st'].get(e['staff'], 0) + 1
    vnum = {}
    for home in (1, 2):
        keys = sorted([k for k, vi in vinfo.items() if max(vi['st'], key=vi['st'].get) == home], key=lambda k: (vinfo[k]['s'], -vinfo[k]['e']))
        lanes = []
        for k in keys:
            for li, le in enumerate(lanes):
                if le <= vinfo[k]['s']:
                    lanes[li] = vinfo[k]['e']; vnum[k] = (home - 1) * 4 + li + 1; break
            else:
                lanes.append(vinfo[k]['e']); vnum[k] = (home - 1) * 4 + len(lanes)
    nv1 = max([n for n in vnum.values() if n <= 4] or [1])
    # divisions
    vals = [x for e in events for x in (e['t'], e['dur'])] + bounds + [a['t'] for a in W.attrs]
    den = 1
    for x in vals:
        q = F(x) * 4; den = den * q.denominator // math.gcd(den, q.denominator)
    for e in events:
        if e['grace']: continue
    div = den; DIV[0] = div
    def D(x): v = F(x) * 4 * div; assert v.denominator == 1, x; return int(v)
    # attributes by time
    attrs = W.attrs
    meas_ev = [[] for _ in range(len(bounds) - 1)]
    for e in events:
        i = bisect.bisect_right(bounds, e['t']) - 1
        if e['grace'] and e['t'] == total and i > 0: i -= 1
        i = min(i, len(meas_ev) - 1)
        meas_ev[i].append(e)
    title = (re.search(r'\btitle\s*=\s*"([^"]*)"', src) or [None, ''])[1]
    composer = (re.search(r'\bcomposer\s*=\s*"([^"]*)"', src) or [None, ''])[1]
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
           '<score-partwise version="4.0">', f'<work><work-title>{esc(title)}</work-title></work>',
           f'<identification><creator type="composer">{esc(composer)}</creator><encoding><software>ly2xml (Mutopia subset)</software></encoding></identification>',
           '<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>', '<part id="P1">']
    # repeats -> barline marks per measure
    left = {}; right = {}
    def midx_start(t): return bounds.index(t) if t in bounds else None
    for r in W.repeats.values():
        i = midx_start(r['start'])
        left.setdefault(i, []).append('<repeat direction="forward"/>')
        if not r['alts']:
            j = midx_start(r['body_end']) - 1
            right.setdefault(j, []).append(f'<repeat direction="backward" times="{r["n"]}"/>' if r['n'] != 2 else '<repeat direction="backward"/>')
        else:
            for k, (a0, a1, nums) in enumerate(r['alts']):
                i0 = midx_start(a0); i1 = bisect.bisect_left(bounds, a1) - 1  # the bar the ending stops in
                ns = ', '.join(map(str, nums))
                left.setdefault(i0, []).append(f'<ending number="{ns}" type="start"/>')
                if k < len(r['alts']) - 1:
                    right.setdefault(i1, []).append(f'<ending number="{ns}" type="stop"/><repeat direction="backward"/>')
                else:
                    right.setdefault(i1, []).append(f'<ending number="{ns}" type="discontinue"/>')
    last_keys = {}; last_time = None; last_clef = {}
    mov_starts = {m[0] for m in movements}
    # accidental computation state
    for mi in range(len(bounds) - 1):
        ms, me = bounds[mi], bounds[mi + 1]
        implicit = ' implicit="yes"' if mi == 0 and me - ms < F(*tsig(ms)) else ''
        out.append(f'<measure number="{mi + 1}"{implicit}>')
        if mi in left:
            items = left[mi]
            rep = [x for x in items if 'repeat' in x]; end = [x for x in items if 'ending' in x]
            out.append('<barline location="left">' + ''.join(end[:1]) + ''.join(rep[:1]) + '</barline>')
        at = [a for a in attrs if ms <= a['t'] < me]
        start_at = [a for a in at if a['t'] == ms]
        a_parts = []
        if mi == 0: a_parts.append(f'<divisions>{div}</divisions>')
        keys = {}
        for a in start_at:
            if a['kind'] == 'key':
                keys[a['staff']] = (key_fifths(a['p'], a['mode']), a['mode'])
        if mi == 0:
            for sidx in (1, 2): keys.setdefault(sidx, (0, 'major'))
        kch = {s: v for s, v in keys.items() if last_keys.get(s) != v}
        if kch:
            if len(kch) == 2 and kch[1] == kch[2] or (len(kch) == 1 and len(set(last_keys.values()) | set(kch.values())) == 1):
                v = list(kch.values())[0]
                a_parts.append(f'<key><fifths>{v[0]}</fifths><mode>{v[1] if v[1] in ("major","minor") else "none"}</mode></key>')
            else:
                for s_, v in sorted(kch.items()):
                    a_parts.append(f'<key number="{s_}"><fifths>{v[0]}</fifths><mode>{v[1] if v[1] in ("major","minor") else "none"}</mode></key>')
            last_keys.update(kch)
        ts = tsig(ms)
        if ts != last_time:
            a_parts.append(f'<time><beats>{ts[0]}</beats><beat-type>{ts[1]}</beat-type></time>'); last_time = ts
        if mi == 0: a_parts.append('<staves>2</staves>')
        clefs = {}
        for a in start_at:
            if a['kind'] == 'clef': clefs[a['staff']] = a['v']
        if mi == 0:
            clefs.setdefault(1, 'treble'); clefs.setdefault(2, 'bass')
        for s_, c in sorted(clefs.items()):
            if last_clef.get(s_) == c and mi > 0: continue
            sign, line, oc = CLEFS.get(c, ('G', 2, 0))
            if c not in CLEFS: WARN.append('clef ' + c)
            a_parts.append(f'<clef number="{s_}"><sign>{sign}</sign><line>{line}</line>' + (f'<clef-octave-change>{oc}</clef-octave-change>' if oc else '') + '</clef>')
            last_clef[s_] = c
        if a_parts: out.append('<attributes>' + ''.join(a_parts) + '</attributes>')
        # positioned items: mid-measure clefs, tempo directions
        pos = []
        for a in sorted(at, key=lambda a: a['t']):
            if a['kind'] == 'clef' and a['t'] > ms:
                if last_clef.get(a['staff']) == a['v']: continue
                sign, line, oc = CLEFS.get(a['v'], ('G', 2, 0))
                pos.append((a['t'], f'<attributes><clef number="{a["staff"]}"><sign>{sign}</sign><line>{line}</line>' + (f'<clef-octave-change>{oc}</clef-octave-change>' if oc else '') + '</clef></attributes>'))
                last_clef[a['staff']] = a['v']
            if a['kind'] == 'tempo':
                dt = []
                if a.get('text') and a['text'] != '?': dt.append(f'<direction-type><words font-weight="bold">{esc(a["text"])}</words></direction-type>')
                snd = ''
                if a.get('mm'):
                    (log, dots, _), v = a['mm']
                    if not a.get('hidden'):
                        dt.append(f'<direction-type><metronome><beat-unit>{TYPES[log]}</beat-unit>' + '<beat-unit-dot/>' * dots + f'<per-minute>{v}</per-minute></metronome></direction-type>')
                    q = F(v) * durval((log, dots, F(1))) * 4
                    snd = f'<sound tempo="{float(q):g}"/>'
                if dt or snd:
                    pos.append((a['t'], '<direction placement="above">' + ''.join(dt) + '<staff>1</staff>' + snd + '</direction>'))
        cur = ms
        for t, x in pos:
            if t > cur: out.append(f'<forward><duration>{D(t - cur)}</duration></forward>'); cur = t
            out.append(x)
        if cur > ms: out.append(f'<backup><duration>{D(cur - ms)}</duration></backup>')
        # accidentals per staff
        accs = {}
        fifths_now = {s_: last_keys.get(s_, (0,))[0] for s_ in (1, 2)}
        for s_ in (1, 2):
            state = {}
            ka = key_alters(fifths_now[s_])
            sev = sorted([e for e in meas_ev[mi] if e['staff'] == s_ and e['kind'] == 'note'],
                         key=lambda e: (e['t'], 0 if e['grace'] else 1, e.get('gpos', 0), e['id']))
            for e in sev:
                for pi, p in enumerate(e['pitches']):
                    step, alt, oc, force, caut = p
                    midi = 48 + 12 * oc + NAT[step] + alt
                    if midi in e['tiestop'] and not force:
                        state[(step, oc)] = alt; continue
                    curalt = state.get((step, oc), ka.get(step, 0))
                    if alt != curalt or force or caut:
                        accs[(e['id'], e['t'], pi)] = (ACC.get(int(alt), 'natural'), caut)
                    state[(step, oc)] = alt
        # voices
        vk = {}
        for e in meas_ev[mi]: vk.setdefault(vnum[e['voice']], []).append(e)
        first = True
        for vn in sorted(vk):
            evs = sorted(vk[vn], key=lambda e: (e['t'], 0 if e['grace'] else 1, e.get('gpos', 0), e['id']))
            if not first: out.append(f'<backup><duration>{D(cur - ms)}</duration></backup>')
            first = False; cur = ms
            prev = None
            for e in evs:
                chord = False
                if prev is not None and prev['t'] == e['t'] and bool(prev['grace']) == bool(e['grace']) and \
                        (e['grace'] and prev.get('gpos') == e.get('gpos') or not e['grace'] and prev['dur'] == e['dur']) and \
                        e['kind'] == 'note' and prev['kind'] == 'note':
                    chord = True
                if not e['grace'] and not chord:
                    if e['t'] > cur:
                        out.append(f'<forward><duration>{D(e["t"] - cur)}</duration><voice>{vn}</voice><staff>{e["staff"]}</staff></forward>')
                        cur = e['t']
                    elif e['t'] < cur:
                        WARN.append(f'overlap in voice {vn} at {e["t"]}')
                out.extend(note_xml(e, vn, chord, D, accs, ms, me, tsig))
                if not e['grace'] and not chord: cur = e['t'] + e['dur']
                prev = e
        if mi in right:
            items = right[mi]
            rep = [x for x in items]
            out.append('<barline location="right">' + rep[0] + '</barline>')
        elif mi == len(bounds) - 2 or me in mov_starts:
            out.append('<barline location="right"><bar-style>light-heavy</bar-style></barline>')
        out.append('</measure>')
    out.append('</part></score-partwise>')
    nnotes = sum(1 for e in events if e['kind'] == 'note' and not e['grace'])
    return '\n'.join(out) + '\n', dict(measures=len(bounds) - 1, divisions=div, notes=nnotes, voices=len(set(vnum.values())))

def note_xml(e, vn, chord, D, accs, ms, me, tsig):
    res = []
    log, dots, fac = e['written']
    scale = e['scale']
    # display type
    tm = ''
    if e['kind'] == 'mrest' or (e['kind'] == 'rest' and fac != 1):
        if e['dur'] == me - ms:
            res.append(f'<note><rest measure="yes"/><duration>{D(e["dur"])}</duration><voice>{vn}</voice><staff>{e["staff"]}</staff></note>')
            return res
    if fac < 1 and not e.get('split') and e['kind'] != 'mrest':
        scale = scale * fac; fac = F(1)
    if e.get('split') or fac != 1:
        parts = decompose(e['dur'] / scale)
        if len(parts) > 1 and any((F(v) * scale * 4 * DIV[0]).denominator != 1 for _, _, v in parts):
            WARN.append(f'cannot split note at {e["t"]} dur {e["dur"]} scale {scale} written {e["written"]}; single note')
            parts = parts[:1]
        if len(parts) > 1:
            # emit as several tied notes
            t = e['t']; out = []
            for i, (lg, dt, val) in enumerate(parts):
                p = dict(e); p['written'] = (lg, dt, F(1)); p['split'] = False; p['t'] = t; p['dur'] = val * scale
                if e['kind'] == 'note':
                    mids = {48 + 12 * x[2] + NAT[x[0]] + x[1] for x in e['pitches']}
                    p['tiestop'] = e['tiestop'] if i == 0 else mids
                    p['tie'] = e['tie'] if i == len(parts) - 1 else True
                    p['tieset'] = e.get('tieset', mids) if i == len(parts) - 1 else mids
                    p['tup'] = e['tup'] if i == 0 else []
                    p['marks'] = e.get('marks', []) if i == 0 else []
                    p['fingers'] = e.get('fingers', []) if i == 0 else []
                out.extend(note_xml(p, vn, chord, D, accs if i == 0 else {}, ms, me, tsig))
                t += val * scale
            return out
        log, dots = parts[0][0], parts[0][1]
    if scale != 1:
        a, n = scale.denominator, scale.numerator
        tm = f'<time-modification><actual-notes>{a}</actual-notes><normal-notes>{n}</normal-notes></time-modification>'
    pitches = e['pitches'] if e['kind'] == 'note' else [None]
    for pi, p in enumerate(pitches):
        x = ['<note>']
        if e['grace']:
            x.append('<grace slash="yes"/>' if e['grace'] in ('acciaccatura', 'slashedGrace') else '<grace/>')
        if pi > 0 or chord: x.append('<chord/>')
        mids = None
        if p is None:
            x.append('<rest/>')
        else:
            step, alt, oc, force, caut = p
            midi = 48 + 12 * oc + NAT[step] + alt
            x.append(f'<pitch><step>{"CDEFGAB"[step]}</step>' + (f'<alter>{int(alt)}</alter>' if alt else '') + f'<octave>{oc + 3}</octave></pitch>')
        if not e['grace']:
            x.append(f'<duration>{D(e["dur"])}</duration>')
        ties = []
        if p is not None:
            if midi in e['tiestop']: ties.append('stop')
            if e['tie'] and not e['grace'] and midi in e.get('tieset', {midi}): ties.append('start')
        for ty in ties: x.append(f'<tie type="{ty}"/>')
        x.append(f'<voice>{vn}</voice><type>{TYPES.get(log, "quarter")}</type>' + '<dot/>' * dots)
        if p is not None and (e['id'], e['t'], pi) in accs:
            an, caut = accs[(e['id'], e['t'], pi)]
            paren = ' parentheses="yes"' if caut else ''
            x.append(f'<accidental{paren}>{an}</accidental>')
        if tm and not e['grace']: x.append(tm)
        x.append(f'<staff>{e["staff"]}</staff>')
        nots = []
        for ty in ties: nots.append(f'<tied type="{ty}"/>')
        if pi == 0 and not chord:
            for ty, fac2 in e['tup']:
                nots.append(f'<tuplet type="{ty}" bracket="yes"/>')
        if pi == 0 and not chord and p is not None and e.get('marks'):
            # a chord's marks go on its first note, as MusicXML writes them
            arts = [m for m in e['marks'] if m in ('staccato', 'accent', 'strong-accent', 'staccatissimo', 'tenuto')]
            orns = [m for m in e['marks'] if m in ('trill-mark', 'mordent', 'inverted-mordent', 'turn')]
            if arts: nots.append('<articulations>' + ''.join(f'<{m}/>' for m in dict.fromkeys(arts)) + '</articulations>')
            if orns: nots.append('<ornaments>' + ''.join(f'<{m}/>' for m in dict.fromkeys(orns)) + '</ornaments>')
            if 'fermata' in e['marks']: nots.append('<fermata/>')
            if 'arpeggiate' in e['marks']: nots.append('<arpeggiate/>')
            said = [m.split(':') for m in e['marks'] if ':' in m]
            # a slur that ends on a note before the next one starts there
            for ty in ('stop', 'start'):
                if ['slur', ty] in said: nots.append(f'<slur type="{ty}" number="{vn}"/>')
            for what, value in said:
                if what == 'dynamic': nots.append(f'<dynamics><{value}/></dynamics>')
                if what == 'finger': nots.append(f'<technical><fingering>{value}</fingering></technical>')
        if p is not None and not chord and pi < len(e.get('fingers', [])) and e['fingers'][pi]:
            nots.append(f'<technical><fingering>{e["fingers"][pi]}</fingering></technical>')
        if nots: x.append('<notations>' + ''.join(nots) + '</notations>')
        x.append('</note>')
        res.append(''.join(x))
    return res

if __name__ == '__main__':
    convert(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
    for w in WARN[:40]: print('WARN', w)
    if len(WARN) > 40: print('WARN ...', len(WARN))
