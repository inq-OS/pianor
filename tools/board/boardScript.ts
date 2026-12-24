/**
 * The script inside the board of what waits on the maintainer (`humanBoard.ts`): it turns the pages and keeps the answers
 * in the page's own database (`claude.use('db')`), one document a step or a line. With no database (the file opened from
 * disk) the answers last until the page is closed, and "Copy my answers" gives them as text.
 */
/**
 * What keeps the answers, apart from the page so that it can be tested. `keeper(show, state)` gives `put(name, id, fields)`
 * for an answer, `open(db)` once there is a database, and `data`, what stands now. Only the fields answered on this page and
 * not yet stored are its own: they stay over anything read, are written once the stored document is known (a write replaces
 * a whole document), one write at a time for each document, and tried again after a failure.
 */
export const KEEPER = String.raw`const keeper = (show, state, again = (f, ms) => setTimeout(f, ms)) => {
  const data = { answers: {}, lines: {} };
  const stored = new Map(), mine = new Map(), busy = new Set(), read = new Set();
  let db = null, failed = false, broken = false;
  const tell = () => state(broken ? 'broken' : failed ? 'failed' : db === null || read.size < 2 ? 'opening' : mine.size > 0 ? 'saving' : 'saved');
  const flush = async (path) => {
    const [name, id] = path.split('/');
    if (db === null || !read.has(name) || busy.has(path) || !mine.has(path)) return;
    busy.add(path);
    const sent = { ...mine.get(path) }, whole = { ...stored.get(path), ...sent };
    let ok = true;
    tell();
    try { await db.doc(name + '/' + id).set(whole); } catch { ok = false; }
    busy.delete(path);
    failed = !ok;
    if (ok) {
      stored.set(path, whole);
      const left = Object.fromEntries(Object.entries(mine.get(path)).filter(([k, v]) => sent[k] !== v));
      if (Object.keys(left).length > 0) mine.set(path, left);
      else mine.delete(path);
      // one that failed before gets its turn now that writing works
      for (const other of [...mine.keys()]) void flush(other);
    } else again(() => { void flush(path); }, 5000);
    tell();
  };
  return {
    data,
    put(name, id, fields) {
      const path = name + '/' + id;
      data[name][id] = { ...data[name][id], ...fields };
      mine.set(path, { ...mine.get(path), ...fields });
      show(name, id);
      void flush(path);
      if (db !== null) tell();
    },
    open(opened) {
      db = opened;
      tell();
      for (const name of ['answers', 'lines']) {
        db.collection(name).onSnapshot((snap) => {
          for (const d of snap.docs) {
            const path = name + '/' + d.id;
            stored.set(path, d.data());
            data[name][d.id] = { ...d.data(), ...mine.get(path) };
            show(name, d.id);
          }
          if (!snap.metadata?.fromCache) read.add(name);
          for (const path of [...mine.keys()]) void flush(path);
          tell();
        }, () => { broken = true; tell(); });
      }
    },
  };
};`;

export const BOARD_SCRIPT = String.raw`{
  ${KEEPER}
  const all = (sel, from = document) => [...from.querySelectorAll(sel)];
  const state = document.getElementById('state');
  const SAID = {
    opening: 'Opening your answers…', saving: 'Saving…', saved: 'Saved.',
    failed: 'An answer is not saved yet, trying again. Copy your answers to be safe.',
    broken: 'Your answers cannot be kept here now. Copy them before you close the page.',
  };
  const kept = keeper((name, id) => (name === 'answers' ? showStep(id) : showLine(id)), (now) => { state.textContent = SAID[now]; });
  const { answers, lines } = kept.data;

  const showStep = (id) => {
    const said = answers[id] ?? {};
    for (const b of all('button[data-doc="' + id + '"]')) b.setAttribute('aria-pressed', String(said[b.dataset.q] === b.dataset.a));
    for (const f of all('input[data-doc="' + id + '"]')) if (f !== document.activeElement) f.value = said[f.dataset.q] ?? '';
    const step = document.querySelector('[data-step="' + id + '"]');
    if (step) step.classList.toggle('done', Object.values(said).some((v) => v !== ''));
  };
  const answer = (id, q, value) => {
    if ((answers[id]?.[q] ?? '') === value) return;
    kept.put('answers', id, { [q]: value });
  };

  const lineOf = (id) => document.querySelector('[data-line="' + id + '"]');
  // the line as it stood when the page opened, kept beside the answer: a later wording does not take it by mistake
  const was = new Map(all('[data-line]').map((li) => [li.dataset.line, li.querySelector('.et').textContent]));
  const showLine = (id) => {
    const li = lineOf(id);
    if (!li) return;
    const said = lines[id]?.et;
    const suggested = li.querySelector('.new');
    for (const b of all('[data-take]', li)) b.setAttribute('aria-pressed', String(said !== undefined && said === (b.dataset.take === 'new' ? suggested.textContent : was.get(id))));
    const edit = li.querySelector('[data-edit]');
    const own = said !== undefined && said !== was.get(id) && said !== suggested?.textContent;
    if (suggested) { edit.setAttribute('aria-pressed', String(own)); edit.textContent = own ? said : 'Write another'; }
    else { edit.textContent = said ?? was.get(id); edit.classList.toggle('changed', own); }
    li.classList.toggle('done', said !== undefined);
  };
  const say = (id, et) => {
    if (lines[id]?.et === et || (lines[id] === undefined && et === was.get(id) && !lineOf(id).querySelector('.new'))) return;
    kept.put('lines', id, { key: lineOf(id).dataset.key, was: was.get(id), et });
  };
  const editLine = (li) => {
    if (li.querySelector('textarea')) return;
    const id = li.dataset.line, button = li.querySelector('[data-edit]');
    const field = document.createElement('textarea');
    field.value = lines[id]?.et ?? li.querySelector('.new')?.textContent ?? was.get(id);
    field.rows = Math.max(1, Math.ceil(field.value.length / 40));
    field.lang = 'et';
    field.setAttribute('aria-label', 'The line in Estonian');
    button.hidden = true;
    button.after(field);
    field.focus();
    let open = true;
    const close = (keep) => {
      if (!open) return;
      open = false;
      const said = field.value.trim();
      field.remove();
      button.hidden = false;
      if (keep && said !== '') say(id, said);
    };
    field.addEventListener('blur', () => close(true));
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(false); button.focus(); }
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); close(true); button.focus(); }
    });
  };

  const pages = all('[data-page]');
  const turn = (id) => {
    const page = pages.find((p) => p.dataset.page === id) ?? pages[0];
    for (const p of pages) p.hidden = p !== page;
    for (const b of all('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === page.dataset.page));
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { turn(b.dataset.tab); return; }
    if (b.dataset.a) { answer(b.dataset.doc, b.dataset.q, b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.a); return; }
    const li = b.closest('[data-line]');
    if (li && b.dataset.take) say(li.dataset.line, b.dataset.take === 'new' ? li.querySelector('.new').textContent : was.get(li.dataset.line));
    else if (li) editLine(li);
  });
  document.addEventListener('change', (e) => {
    const f = e.target;
    if (f.matches('input[data-doc]')) answer(f.dataset.doc, f.dataset.q, f.value.trim());
  });
  // one clip at a time
  document.addEventListener('play', (e) => { for (const a of all('audio')) if (a !== e.target) a.pause(); }, true);

  document.getElementById('copy').addEventListener('click', async (e) => {
    const text = [
      ...Object.entries(answers).map(([id, said]) => id + ': ' + Object.entries(said).filter(([, v]) => v !== '').map(([q, v]) => q + ' ' + v).join('; ')),
      ...Object.values(lines).map((l) => l.key + ': ' + l.et),
    ].join('\n');
    try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'The browser refused to copy'; }
    setTimeout(() => { e.target.textContent = 'Copy my answers'; }, 2000);
  });

  turn(pages[0].dataset.page);
  (async () => {
    let db = null;
    const late = setTimeout(() => { state.textContent = 'Still opening your answers. You can start.'; }, 10000);
    try { db = (await window.claude?.use('db')) ?? null; } catch { db = null; }
    clearTimeout(late);
    if (db === null) state.textContent = 'Not saved here. Copy your answers when you are done.';
    else kept.open(db);
  })();
}`;
