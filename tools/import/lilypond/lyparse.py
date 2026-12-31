"""Small LilyPond reader for the Mutopia piano subset. Never evaluates Scheme."""
import re, copy, sys
from fractions import Fraction as F

# ---------------------------------------------------------------- tokenizer
class Tok:
    __slots__ = ('t', 'v', 'pos', 'sp')  # sp: whitespace before
    def __init__(s, t, v, pos, sp): s.t, s.v, s.pos, s.sp = t, v, pos, sp
    def __repr__(s): return f'{s.t}:{s.v!r}'

def skip_scheme(src, i):
    """src[i] is just after '#'. return end index of the scheme datum."""
    n = len(src)
    while i < n and src[i].isspace(): i += 1  # older files write "# 3"
    def datum(i):
        while i < n and src[i] in "'`,@": i += 1
        if i >= n: return i
        c = src[i]
        if c == '(':
            d = 0
            while i < n:
                c = src[i]
                if c == '"':
                    i += 1
                    while i < n and src[i] != '"':
                        i += 2 if src[i] == '\\' else 1
                elif c == ';':
                    while i < n and src[i] != '\n': i += 1
                elif c == '(': d += 1
                elif c == ')':
                    d -= 1
                    if d == 0: return i + 1
                i += 1
            return i
        if c == '"':
            i += 1
            while i < n and src[i] != '"':
                i += 2 if src[i] == '\\' else 1
            return i + 1
        if c == '{':  # #{ ... #}
            j = src.find('#}', i)
            return j + 2
        if c == '#':  # ##t ##x2192
            i += 1
        while i < n and not src[i].isspace() and src[i] not in '(){}<>"':
            i += 1
        return i
    return datum(i)

PUNCT2 = ['<<', '>>']
PUNCT1 = set('{}<>~()[]|=-^_.,\'!?*/:+')

def tokenize(src):
    toks = []; i = 0; n = len(src); sp = True
    while i < n:
        c = src[i]
        if c.isspace(): i += 1; sp = True; continue
        if c == '%':
            if src.startswith('%{', i):
                j = src.find('%}', i); i = n if j < 0 else j + 2
            else:
                j = src.find('\n', i); i = n if j < 0 else j
            sp = True; continue
        st = i
        if c == '"':
            i += 1; buf = []
            while i < n and src[i] != '"':
                if src[i] == '\\' and i + 1 < n: buf.append(src[i+1]); i += 2
                else: buf.append(src[i]); i += 1
            i += 1; toks.append(Tok('STR', ''.join(buf), st, sp))
        elif c in '#$':
            j = skip_scheme(src, i + 1); toks.append(Tok('SCM', src[i:j], st, sp)); i = j
        elif c == '\\':
            if i + 1 < n and src[i+1] == '\\':
                toks.append(Tok('VSEP', '\\\\', st, sp)); i += 2
            else:
                m = re.compile(r'[A-Za-z]+(?:[-_][A-Za-z]+)*').match(src, i + 1)
                if m:
                    toks.append(Tok('CMD', m.group(0), st, sp)); i = m.end()
                else:
                    toks.append(Tok('CMD', src[i+1], st, sp)); i += 2
        elif c.isdigit() and c in '0123456789':
            m = re.compile(r'\d+').match(src, i)
            toks.append(Tok('NUM', int(m.group(0)), st, sp)); i = m.end()
        elif c.isascii() and c.isalpha():
            m = re.compile(r'[A-Za-z]+').match(src, i)
            toks.append(Tok('WORD', m.group(0), st, sp)); i = m.end()
        elif src.startswith('<<', i) or src.startswith('>>', i):
            toks.append(Tok('P', src[i:i+2], st, sp)); i += 2
        else:
            toks.append(Tok('P', c, st, sp)); i += 1
        sp = False
    toks.append(Tok('EOF', None, n, True))
    return toks

# ---------------------------------------------------------------- note names
STEPS = 'cdefgab'
def lang_table(lang):
    t = {}
    if lang in ('nederlands', 'deutsch'):
        for s in STEPS:
            t[s] = (STEPS.index(s), 0)
            t[s+'is'] = (STEPS.index(s), 1); t[s+'isis'] = (STEPS.index(s), 2)
            t[s+'es'] = (STEPS.index(s), -1); t[s+'eses'] = (STEPS.index(s), -2)
        t['as'] = (5, -1); t['ases'] = (5, -2); t['es'] = (2, -1); t['eses'] = (2, -2)
        t['aes'] = (5, -1); t['aeses'] = (5, -2); t['ees'] = (2, -1); t['eeses'] = (2, -2)
        if lang == 'deutsch':
            for k in [k for k in t if k.startswith('b')]: del t[k]
            t['h'] = (6, 0); t['his'] = (6, 1); t['hisis'] = (6, 2)
            t['b'] = (6, -1); t['heses'] = (6, -2); t['bes'] = (6, -2)
    elif lang == 'english':
        for s in STEPS:
            k = STEPS.index(s)
            t[s] = (k, 0)
            for suf, a in (('s', 1), ('ss', 2), ('x', 2), ('f', -1), ('ff', -2),
                           ('sharp', 1), ('sharpsharp', 2), ('flat', -1), ('flatflat', -2)):
                t[s+suf] = (k, a)
    elif lang == 'italiano':
        for k, s in enumerate(('do', 're', 'mi', 'fa', 'sol', 'la', 'si')):
            for suf, a in (('', 0), ('d', 1), ('dd', 2), ('b', -1), ('bb', -2)): t[s+suf] = (k, a)
    else:
        raise ValueError('language ' + lang)
    return t

# ---------------------------------------------------------------- AST nodes
class N:
    def __init__(s, kind, **kw): s.kind = kind; s.__dict__.update(kw)
    def __repr__(s): return f'N({s.kind})'

class Pitch:
    __slots__ = ('step', 'alter', 'oct', 'check', 'force', 'caut', 'tie', 'finger')
    def __init__(s, step, alter, oct, check=None, force=False, caut=False):
        s.step, s.alter, s.oct, s.check, s.force, s.caut = step, alter, oct, check, force, caut
        s.tie = False; s.finger = None  # the finger written on this key inside a chord, <c-5 g-1>
    def copy(s):
        p = Pitch(s.step, s.alter, s.oct, s.check, s.force, s.caut); p.finger = s.finger
        return p
    def key(s): return Pitch(s.step, s.alter, s.oct, s.check, s.force, s.caut)  # without its finger, for a chord repeated by q
    def dia(s): return s.oct * 7 + s.step
    def midi(s): return 48 + 12 * s.oct + [0, 2, 4, 5, 7, 9, 11][s.step] + s.alter

NOOP_CMDS = set()  # everything unknown is a no-op with no argument

class ParseError(Exception): pass

class Parser:
    def __init__(s, src, warn):
        s.toks = tokenize(src); s.i = 0; s.warn = warn
        s.lang = 'nederlands'; s.names = lang_table('nederlands')
        s.vars = {}; s.default_dur = (2, 0, F(1)); s.last_chord = None
        s.scores = []; s.old_relative = False; s.tuplet_span = None
        s.last_pitch = None; s.version = (2, 18)
        if 'old-relative' in src: s.old_relative = True

    # helpers
    def peek(s, k=0): return s.toks[s.i + k]
    def next(s): t = s.toks[s.i]; s.i += 1; return t
    def at(s, t, v=None, k=0):
        x = s.toks[s.i + k]; return x.t == t and (v is None or x.v == v)
    def expect(s, t, v=None):
        x = s.next()
        if x.t != t or (v is not None and x.v != v):
            raise ParseError(f'expected {t} {v} got {x} at {x.pos}')
        return x

    def skip_block(s):
        """skip a balanced { } block (current token must be '{')."""
        s.expect('P', '{'); d = 1
        while d:
            x = s.next()
            if x.t == 'EOF': raise ParseError('eof in block')
            if x.t == 'P' and x.v == '{': d += 1
            elif x.t == 'P' and x.v == '}': d -= 1

    # ---------------------------------------------------- top level
    def parse_file(s):
        while not s.at('EOF'):
            x = s.peek()
            if x.t == 'WORD':
                k = 1; name = x.v
                while s.at('P', '_', k) or s.at('P', '-', k):
                    if s.at('WORD', k=k + 1) and not s.peek(k + 1).sp and not s.peek(k).sp:
                        name += s.peek(k).v + s.peek(k + 1).v; k += 2
                    else: break
                if k > 1 and s.at('P', '=', k):
                    s.i += k + 1; s.vars[name] = s.parse_value(); continue
            if x.t == 'WORD' and s.at('P', '=', 1) or (x.t == 'STR' and s.at('P', '=', 1)):
                s.i += 2; s.vars[x.v] = s.parse_value(); continue
            if x.t == 'WORD' and s.at('P', '.', 1):  # property-like assignment e.g. foo.bar = ...
                while not s.at('P', '='): s.next()
                s.next(); s.parse_value(); continue
            if x.t == 'CMD':
                c = x.v
                if c in ('version',):
                    s.next(); vv = s.next().v
                    try: s.version = tuple(int(x) for x in vv.split('.')[:2])
                    except Exception: pass
                    continue
                if c == 'include':
                    s.next(); f = s.expect('STR').v
                    base = f.rsplit('/', 1)[-1].replace('.ly', '')
                    if base in ('nederlands', 'deutsch', 'english', 'italiano', 'espanol'):
                        s.set_lang(base)
                    else:
                        s.warn(f'include {f} ignored')
                    continue
                if c == 'language':
                    s.next(); s.set_lang(s.expect('STR').v); continue
                if c in ('header', 'paper', 'layout', 'midi'):
                    s.next(); s.skip_block(); continue
                if c == 'book' or c == 'bookpart':
                    s.next(); s.expect('P', '{'); continue  # flatten
                if c == 'score':
                    s.next(); s.parse_score(); continue
                if c == 'pointAndClickOff': s.next(); continue
            if x.t == 'SCM': s.next(); continue
            if x.t == 'P' and x.v == '}': s.next(); continue  # end of \book
            # bare music at top level -> implicit score
            m = s.parse_music()
            if m is None:
                s.warn(f'skip top token {x}'); s.next()
            else:
                s.scores.append({'music': m, 'layout': True, 'midi': False})
        return s

    def set_lang(s, l):
        s.lang = l; s.names = lang_table(l)

    def parse_score(s):
        s.expect('P', '{')
        sc = {'music': None, 'layout': False, 'midi': False, 'midi_tempo': None}
        while not s.at('P', '}'):
            x = s.peek()
            if x.t == 'CMD' and x.v in ('layout', 'midi', 'header'):
                s.next()
                if x.v == 'midi':
                    sc['midi'] = True
                    st = s.i; s.skip_block()
                    seg = s.toks[st:s.i]
                    for k, t in enumerate(seg):
                        if t.t == 'CMD' and t.v == 'tempo' and seg[k+1].t == 'NUM':
                            d = seg[k+1].v; j = k + 2; dots = 0
                            while seg[j].t == 'P' and seg[j].v == '.': dots += 1; j += 1
                            if seg[j].v == '=': sc['midi_tempo'] = (d, dots, seg[j+1].v)
                        if t.t == 'WORD' and t.v == 'tempoWholesPerMinute':
                            m = re.search(r'make-moment\s+(\d+)\s+(\d+)', seg[k+2].v)
                            if m: sc['midi_tempo'] = (int(m.group(2)), 0, int(m.group(1)))
                else:
                    if x.v == 'layout': sc['layout'] = True
                    s.skip_block()
                continue
            m = s.parse_music()
            if m is None: s.warn(f'skip in score {x}'); s.next(); continue
            sc['music'] = m
        s.next()
        if not sc['midi']: sc['layout'] = True
        s.scores.append(sc)

    def parse_value(s):
        x = s.peek()
        if x.t == 'STR': s.next(); return N('str', v=x.v)
        if x.t == 'NUM':
            s.next()
            return N('num', v=x.v)
        if x.t == 'SCM': s.next(); return N('scm', v=x.v)
        if x.t == 'CMD' and x.v == 'markup':
            s.next(); s.skip_markup(); return N('markup')
        if x.t == 'CMD' and x.v in ('layout', 'midi', 'paper', 'header'):
            s.next(); s.skip_block(); return N('scm', v='block')
        if x.t == 'P' and x.v in ('^', '_', '-') and s.at('CMD', 'markup', 1):
            # a text mark kept for use after notes (grc = ^\markup {...}): only a mark, no notes
            s.next(); s.next(); s.skip_markup(); return N('markup')
        m = s.parse_music()
        if m is None: raise ParseError(f'bad value {x} at {x.pos}')
        return m

    def skip_markup(s):
        # \markup [\cmd [#args|"str"|word]* ]* ( {...} | "str" | word )
        while True:
            x = s.peek()
            if x.t == 'CMD':
                s.next()
                v = s.vars.get(x.v)
                if v is not None and v.kind in ('markup', 'str'): return
                continue
            if x.t == 'SCM': s.next(); continue
            if x.t == 'P' and x.v == '{': s.skip_block(); return
            if x.t in ('STR', 'WORD', 'NUM'): s.next(); return
            return

    # ---------------------------------------------------- music
    def parse_music(s):
        """parse one music expression (with postfix). return node or None if not music."""
        x = s.peek()
        if x.t == 'P':
            if x.v == '{':
                s.next(); items = s.parse_seq_items('}')
                return N('seq', items=items)
            if x.v == '<<':
                s.next(); groups = [[]]
                while not s.at('P', '>>'):
                    if s.at('VSEP'): s.next(); groups.append([]); continue
                    if s.at('EOF'): raise ParseError('eof in <<')
                    m = s.parse_music()
                    if m is None:
                        y = s.next(); s.warn(f'skip in << {y} at {y.pos}'); continue
                    groups[-1].append(m)
                s.next()
                if len(groups) > 1:
                    return N('sim', items=[N('seq', items=g) for g in groups], vsep=True)
                return N('sim', items=groups[0], vsep=False)
            if x.v == '<':
                return s.parse_chord()
            if x.v == '|': s.next(); return N('barcheck')
            if x.v in '~()[]':  # stray
                s.next(); return N('noop')
            return None
        if x.t == 'WORD':
            return s.parse_note_word()
        if x.t == 'NUM':
            # duration-only note: repeats last pitch
            s.warn(f'bare duration at {x.pos}')
            d = s.parse_duration()
            p = s.last_pitch.copy() if s.last_pitch else Pitch(0, 0, 0)
            n = N('note', pitches=[p], dur=d, tie=False, rest=None, chord=False, q=False)
            s.parse_postfix(n); return n
        if x.t in ('SCM', 'STR'):
            s.next(); return N('noop')
        if x.t == 'CMD':
            return s.parse_cmd()
        return None

    def parse_seq_items(s, end):
        items = []
        while not s.at('P', end):
            if s.at('EOF'): raise ParseError('eof in seq')
            if s.at('VSEP'): raise ParseError(f'\\\\ outside << at {s.peek().pos}')
            m = s.parse_music()
            if m is None:
                y = s.next(); s.warn(f'skip in seq {y} at {y.pos}'); continue
            items.append(m)
        s.next()
        return items

    def parse_octave(s):
        o = 0
        while s.at('P', "'") or s.at('P', ','):
            o += 1 if s.next().v == "'" else -1
        return o

    def parse_pitch_word(s, w):
        if w not in s.names: return None
        step, alt = s.names[w]
        o = s.parse_octave()
        p = Pitch(step, alt, o)
        while True:
            if s.at('P', '!'): s.next(); p.force = True
            elif s.at('P', '?'): s.next(); p.caut = True
            elif s.at('P', '=') and not s.peek().sp:
                s.next(); p.check = s.parse_octave()
            else: break
        return p

    def parse_duration(s, required=False):
        """returns (log, dots, factor) or None. log: 0=whole,1=half,... -1 breve."""
        x = s.peek()
        if x.t == 'NUM':
            s.next(); v = x.v
            if v & (v - 1): raise ParseError(f'bad duration {v} at {x.pos}')
            log = v.bit_length() - 1
        elif x.t == 'CMD' and x.v in ('breve', 'longa'):
            s.next(); log = -1 if x.v == 'breve' else -2
        else:
            if required: raise ParseError(f'duration expected at {x.pos}')
            return None
        dots = 0
        while s.at('P', '.') and not s.peek().sp: s.next(); dots += 1
        fac = F(1)
        while s.at('P', '*'):
            s.next(); a = s.expect('NUM').v; b = 1
            if s.at('P', '/'): s.next(); b = s.expect('NUM').v
            fac *= F(a, b)
        return (log, dots, fac)

    def take_duration(s):
        d = s.parse_duration()
        if d is None: return s.default_dur
        s.default_dur = d; return d

    def parse_note_word(s):
        x = s.next(); w = x.v
        if w in ('r', 's', 'R'):
            d = s.take_duration()
            n = N('note', pitches=[], dur=d, tie=False, rest={'r': 'rest', 's': 'skip', 'R': 'mrest'}[w], chord=False, q=False)
            s.parse_postfix(n); return n
        if w == 'q':
            d = s.take_duration()
            n = N('note', pitches=[p.key() for p in (s.last_chord or [])], dur=d, tie=False, rest=None, chord=True, q=True)
            s.parse_postfix(n); return n
        p = s.parse_pitch_word(w)
        if p is None:
            raise ParseError(f'unknown word {w!r} at {x.pos}')
        d = s.take_duration()
        n = N('note', pitches=[p], dur=d, tie=False, rest=None, chord=False, q=False)
        s.last_pitch = p
        s.parse_postfix(n)
        return n

    def parse_chord(s):
        s.expect('P', '<'); ps = []
        while not s.at('P', '>'):
            x = s.next()
            if x.t == 'WORD':
                p = s.parse_pitch_word(x.v)
                if p is None: raise ParseError(f'bad chord word {x.v} at {x.pos}')
                ps.append(p)
            elif x.t == 'P' and x.v in '-^_' and s.at('P', '~'):
                s.next()
                if ps: ps[-1].tie = True
            elif x.t == 'P' and x.v in '-^_' and ps and s.at('NUM') and str(s.peek().v) in ('1', '2', '3', '4', '5'):
                ps[-1].finger = str(s.next().v)
            elif x.t == 'P' and x.v in '-^_':
                s.parse_artic_after_dir()
            elif x.t == 'P' and x.v == '~':
                if ps: ps[-1].tie = True
            elif x.t == 'CMD':
                s.i -= 1; s.parse_postfix_cmd()
            elif x.t == 'EOF': raise ParseError('eof in chord')
            else:
                pass
        s.next()
        if not ps:
            # `<>` is an empty chord that takes no time: it only carries the dynamics or marks after it
            if s.at('NUM'): s.take_duration()
            s.parse_postfix(N('note', pitches=[], dur=F(0), tie=False, rest=None, chord=True, q=False))
            return N('noop')
        d = s.take_duration()
        n = N('note', pitches=ps, dur=d, tie=False, rest=None, chord=True, q=False)
        s.last_chord = [p.copy() for p in ps]
        if ps: s.last_pitch = ps[0]
        s.parse_postfix(n)
        return n

    def parse_artic_after_dir(s, n=None):
        x = s.peek()
        if x.t == 'P' and x.v in '.->^+!_|':
            s.next()
            if n is not None and x.v in SHORT_MARKS: n.__dict__.setdefault('marks', []).append(SHORT_MARKS[x.v])
            if n is not None and x.v == '_': n.__dict__.setdefault('marks', []).extend(PORTATO)
            return
        if x.t == 'CMD' and n is not None and x.v in NAMED_MARKS:
            s.next(); n.__dict__.setdefault('marks', []).append(NAMED_MARKS[x.v]); return
        if x.t == 'NUM':
            s.next()
            # one finger after one note; the fingers printed after a chord do not say which key each is for
            if n is not None and len(n.pitches or []) == 1 and str(x.v) in ('1', '2', '3', '4', '5'): n.__dict__.setdefault('marks', []).append(f'finger:{x.v}')
            return
        if x.t == 'P' and x.v in '()': return
        if x.t == 'STR': s.next(); return
        if x.t == 'CMD' and n is not None and x.v in DYNAMICS:
            s.next(); n.__dict__.setdefault('marks', []).append(f'dynamic:{x.v}'); return
        if x.t == 'CMD': s.parse_postfix_cmd(); return
        if x.t == 'SCM': s.next(); return
        s.warn(f'odd articulation {x} at {x.pos}')

    def parse_postfix_cmd(s):
        x = s.next(); c = x.v
        if c == 'markup': s.skip_markup(); return
        if c == 'tweak': s.parse_tweak(); return
        if c in ('rest',): return 'rest'
        if c == 'finger': s.next(); return
        v = s.vars.get(c)
        return None

    def parse_tweak(s):
        if s.at('SCM'): s.next()
        else:
            s.expect('WORD')
            while s.at('P', '.') or s.at('P', '-'):
                s.next(); s.next()
        s.parse_scalar()

    def parse_scalar(s):
        x = s.peek()
        if x.t in ('SCM', 'STR', 'NUM'):
            s.next()
            if x.t == 'NUM' and s.at('P', '.'): s.next(); s.expect('NUM')
            return x.v
        if x.t == 'P' and x.v == '-' and s.at('NUM', k=1): s.next(); s.next(); return
        if x.t == 'CMD' and x.v == 'markup': s.next(); s.skip_markup(); return
        if x.t == 'CMD' and x.v in ('default',): s.next(); return
        if x.t == 'WORD': s.next(); return x.v
        if x.t == 'CMD': s.next(); return
        s.warn(f'odd scalar {x} at {x.pos}')

    POSTFIX_ARGLESS = None

    def parse_postfix(s, n):
        while True:
            x = s.peek()
            if x.t == 'P':
                if x.v == '~': s.next(); n.tie = True; continue
                if x.v in '()': s.next(); n.__dict__.setdefault('marks', []).append('slur:start' if x.v == '(' else 'slur:stop'); continue
                if x.v in '[]': s.next(); continue
                if x.v in '-^_':
                    s.next(); s.parse_artic_after_dir(n); continue
                if x.v == ':':
                    s.next()
                    if s.at('NUM'): s.next()
                    n.trem = True; continue
                return
            if x.t == 'CMD':
                c = x.v
                if c in ('<', '>', '!', '(', ')', '[', ']', '~'):
                    s.next(); continue
                if c in ('rest',): s.next(); n.rest = 'rest'; n.pitched_rest = True; continue
                if c == 'tweak': s.next(); s.parse_tweak(); continue
                # known postfix-able no-arg commands: dynamics, articulations, user markup vars
                v = s.vars.get(c)
                if v is not None:
                    if v.kind in ('markup', 'str', 'scm'): s.next(); continue
                    if v.kind == 'noop' or (v.kind == 'seq' and not v.items): s.next(); continue
                    return
                if c in POSTFIX_CMDS:
                    s.next()
                    if c in DYNAMICS: n.__dict__.setdefault('marks', []).append(f'dynamic:{c}')
                    if c in NAMED_MARKS: n.__dict__.setdefault('marks', []).append(NAMED_MARKS[c])
                    continue
                return
            return


    # ---------------------------------------------------- commands
    def parse_path(s):
        s.expect('WORD')
        while (s.at('P', '.') or s.at('P', '-')) and s.at('WORD', k=1):
            s.next(); s.next()

    def parse_ctx_spec(s):
        typ = s.expect('WORD').v; name = None
        if s.at('P', '='):
            s.next(); y = s.next()
            name = y.v if y.t in ('STR', 'WORD') else str(y.v)
        if s.at('CMD', 'with'):
            s.next(); s.skip_block()
        return typ, name

    def parse_cmd(s):
        x = s.next(); c = x.v
        if c in ('new', 'context'):
            typ, name = s.parse_ctx_spec()
            m = s.parse_music()
            return N('ctx', typ=typ, name=name, new=(c == 'new'), music=m)
        if c in ('addlyrics', 'lyricmode', 'lyrics', 'lyricsto'):
            # song words: no notes; \lyricsto names the voice it follows ("melody" or melody)
            if c == 'lyricsto' and (s.at('STR') or s.at('WORD')): s.next()
            if c != 'lyricmode' and s.at('CMD', 'lyricmode'): s.next()
            if s.at('P', '{'): s.skip_block()
            elif s.at('CMD'): s.next()
            return N('noop')
        if c == 'change':
            typ = s.expect('WORD').v; s.expect('P', '=')
            y = s.next(); return N('change', typ=typ, name=y.v)
        if c == 'relative':
            ref = None
            if s.at('WORD') and s.peek().v in s.names:
                ref = s.parse_pitch_word(s.next().v)
            if ref is None and s.version < (2, 18): ref = Pitch(0, 0, 1)  # pre-2.18: c'
            m = s.parse_music()
            return N('rel', ref=ref, music=m, old=s.old_relative)
        if c == 'transpose':
            a = s.parse_pitch_word(s.expect('WORD').v)
            b = s.parse_pitch_word(s.expect('WORD').v)
            return N('trans', a=a, b=b, music=s.parse_music())
        if c == 'fixed':
            a = s.parse_pitch_word(s.expect('WORD').v)
            return N('fixed', a=a, music=s.parse_music())
        if c in ('times', 'tuplet'):
            a = s.expect('NUM').v; s.expect('P', '/'); b = s.expect('NUM').v
            span = None
            if c == 'tuplet':
                d = s.parse_duration()
                if d: span = d
                else: span = s.tuplet_span
                fac = F(b, a)
            else:
                fac = F(a, b); span = None
            m = s.parse_music()
            return N('tup', fac=fac, span=span, music=m)
        if c == 'tupletSpan':
            if s.at('CMD', 'default'): s.next(); s.tuplet_span = None
            else: s.tuplet_span = s.parse_duration(True)
            return N('noop')
        if c in ('grace', 'acciaccatura', 'appoggiatura', 'slashedGrace'):
            return N('grace', gk=c, music=s.parse_music())
        if c == 'afterGrace':
            if s.at('NUM') and s.at('P', '/', 1): s.next(); s.next(); s.next()
            main = s.parse_music(); g = s.parse_music()
            return N('aftergrace', main=main, g=g)
        if c == 'repeat':
            typ = s.expect('STR' if s.at('STR') else 'WORD').v; cnt = s.expect('NUM').v  # older files write "volta"
            body = s.parse_music(); alts = []
            if s.at('CMD', 'alternative'):
                s.next(); s.expect('P', '{')
                while not s.at('P', '}'):
                    alts.append(s.parse_music())
                s.next()
            return N('repeat', typ=typ, n=cnt, body=body, alts=alts)
        if c == 'unfoldRepeats':
            return N('unfold', music=s.parse_music())
        if c == 'parallelMusic':
            names = re.findall(r'[A-Za-z]+', s.expect('SCM').v)
            m = s.parse_music()
            segs = [[] for _ in names]; k = 0
            for it in m.items:
                if it.kind == 'barcheck':
                    k = (k + 1) % len(names); continue
                segs[k].append(it)
            for nm, sg in zip(names, segs):
                s.vars[nm] = N('seq', items=sg)
            return N('noop')
        if c == 'clef':
            y = s.next(); return N('clef', v=y.v)
        if c == 'key':
            p = s.parse_pitch_word(s.expect('WORD').v)
            mode = s.expect('CMD').v
            return N('key', p=p, mode=mode)
        if c == 'time':
            a = s.expect('NUM').v; s.expect('P', '/'); b = s.expect('NUM').v
            return N('time', n=a, d=b)
        if c == 'partial':
            return N('partial', dur=s.parse_duration(True))
        if c == 'skip':
            d = s.parse_duration(True)
            return N('note', pitches=[], dur=d, tie=False, rest='skip', chord=False, q=False)
        if c == 'tempo':
            text = None; mm = None
            if s.at('STR'): text = s.next().v
            elif s.at('CMD', 'markup'): s.next(); s.skip_markup(); text = '?'
            if s.at('NUM'):
                d = s.parse_duration(True); s.expect('P', '=')
                v = s.expect('NUM').v
                if s.at('P', '-') and s.at('NUM', k=1): s.next(); s.next()
                mm = (d, v)
            return N('tempo', text=text, mm=mm)
        if c == 'bar':
            return N('bar', v=s.expect('STR').v)
        if c in ('mark',):
            s.parse_scalar(); return N('noop')
        if c in ('override', 'set'):
            while not s.at('P', '='):
                if s.at('EOF'): raise ParseError('eof in override')
                s.next()
            s.next(); s.parse_scalar(); return N('noop')
        if c in ('revert', 'unset'):
            s.parse_path()
            if s.at('SCM'): s.next()
            return N('noop')
        if c in ('omit', 'hide', 'undo', 'single'):
            if s.at('WORD'): s.parse_path()
            return N('noop')
        if c in ('shape', 'offset'):
            s.next();  s.parse_path(); return N('noop')
        if c == 'accidentalStyle':
            if s.at('STR'): s.next()
            else:
                s.parse_path()
            return N('noop')
        if c == 'tweak':
            s.parse_tweak(); return s.parse_music() or N('noop')
        if c in ('once', 'temporary'):
            return N('noop')
        if c == 'markup':
            s.skip_markup(); return N('noop')
        if c in ('ottava', 'barNumberCheck', 'tupletUp', 'tupletDown'):
            # the argument is a Scheme value or, in newer LilyPond, a plain number (\ottava 0)
            if s.at('SCM') or s.at('NUM'): s.next()
            return N('noop')
        if c == 'with':
            s.skip_block(); return N('noop')
        if c in ('layout', 'midi', 'header', 'paper'):
            s.skip_block(); return N('noop')
        if c in s.vars:
            v = s.vars[c]
            if v.kind in ('seq', 'sim', 'note', 'ctx', 'rel', 'trans', 'repeat', 'tup', 'grace',
                          'change', 'clef', 'key', 'time', 'noop', 'tempo', 'bar', 'partial', 'unfold', 'fixed', 'aftergrace'):
                return copy.deepcopy(v)
            return N('noop')
        if c in KNOWN_NOARG or c in POSTFIX_CMDS:
            return N('noop')
        s.warn(f'unknown command \\{c} at {x.pos} (no-op)')
        return N('noop')

# Marks kept on the note: articulations and ornaments as their MusicXML element names, `dynamic:`, `finger:` and `slur:` with their value. The shorthand after - ^ _ (-. -> -^ -! -| --)
# and the named commands. LilyPond 2.10 wrote the staccatissimo -|, later versions -!.
SHORT_MARKS = {'.': 'staccato', '>': 'accent', '^': 'strong-accent', '!': 'staccatissimo', '|': 'staccatissimo', '-': 'tenuto'}
NAMED_MARKS = {'staccato': 'staccato', 'accent': 'accent', 'marcato': 'strong-accent', 'staccatissimo': 'staccatissimo',
               'tenuto': 'tenuto', 'fermata': 'fermata', 'trill': 'trill-mark', 'prall': 'inverted-mordent',
               'mordent': 'mordent', 'turn': 'turn', 'arpeggio': 'arpeggiate'}

# LilyPond's -_, portato: a dot and a line on one note.
PORTATO = ('staccato', 'tenuto')

# The loudness marks the game draws, the sudden accents with them; the others (ppp, sff) and the hairpins are left out.
DYNAMICS = ('pp', 'p', 'mp', 'mf', 'f', 'ff', 'sf', 'sfz', 'fp')

POSTFIX_CMDS = set('''p pp ppp pppp f ff fff ffff mp mf fp sf sff sfz fz rfz sfp
 accent marcato staccato staccatissimo tenuto portato fermata shortfermata longfermata trill prall mordent turn
 prallprall prallmordent upprall downprall upmordent downmordent reverseturn stopped open flageolet
 thumb arpeggio glissando sustainOn sustainOff sostenutoOn sostenutoOff unaCorda treCorde
 startTextSpan stopTextSpan startTrillSpan stopTrillSpan cresc decresc dim endcresc enddecresc
 espressivo upbow downbow segno coda varcoda laissezVibrer repeatTie harmonic breathe noBeam
 startGroup stopGroup cr decr rfz lheel rheel ltoe rtoe signumcongruentiae halfopen snappizzicato
 ppppp fffff sp spp n crescHairpin'''.split())
KNOWN_NOARG = set('''stemUp stemDown stemNeutral slurUp slurDown slurNeutral tieUp tieDown tieNeutral
 voiceOne voiceTwo voiceThree voiceFour oneVoice dynamicUp dynamicDown dynamicNeutral
 phrasingSlurUp phrasingSlurDown phrasingSlurNeutral hideNotes unHideNotes break noBreak pageBreak
 noPageBreak mergeDifferentlyHeadedOn mergeDifferentlyHeadedOff mergeDifferentlyDottedOn mergeDifferentlyDottedOff
 crescTextCresc dimTextDim dimTextDecresc dimHairpin crescHairpin setTextCresc setTextDim setTextDecresc
 numericTimeSignature defaultTimeSignature autoBeamOff autoBeamOn stopStaff startStaff newSpacingSection
 pointAndClickOff default cadenzaOn cadenzaOff shiftOn shiftOff shiftOnn arpeggioArrowUp arpeggioBracket
 arpeggioNormal textLengthOn textLengthOff tupletNeutral tupletUp tupletDown showStaffSwitch hideStaffSwitch
 sustainOn sustainOff easyHeadsOn easyHeadsOff deadNote xNotesOn xNotesOff improvisationOn improvisationOff
 slurDashed slurSolid slurDotted tieDashed tieSolid override revert'''.split())


def parse(src, warn=None):
    w = []
    p = Parser(src, warn or (lambda m: w.append(m)))
    p.parse_file()
    return p, w
