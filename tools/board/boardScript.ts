/**
 * The script inside the board of what waits on the maintainer (`humanBoard.ts`): it turns the pages and keeps the answers
 * in the page's own database (`claude.use('db')`), one document a step or a line. With no database (the file opened from
 * disk) the answers last until the page is closed, and "Copy my answers" gives them as text.
 */
export const BOARD_SCRIPT = String.raw`{
  const all = (sel, from = document) => [...from.querySelectorAll(sel)];
  const state = document.getElementById('state');
  const answers = {}, lines = {};
  let db = null, writing = 0, failed = false;
  // what is stored has been read, by collection: nothing is written before, or an early answer would replace a whole document
  const read = { answers: false, lines: false }, touched = { answers: new Set(), lines: new Set() };

  const showState = () => {
    state.textContent = failed ? 'The last answer was not saved. Copy your answers to be safe.'
      : db === null ? 'Not saved here. Copy your answers when you are done.'
      : !read.answers || !read.lines ? 'Opening your answers…' : writing > 0 ? 'Saving…' : 'Saved.';
  };
  // One write at a time for each document, always its newest contents.
  const queue = new Map();
  const save = (path, data) => {
    const [name, id] = path.split('/');
    if (db === null || !read[name]) { touched[name].add(id); return; }
    const waiting = queue.get(path);
    if (waiting) { waiting.next = data; return; }
    const job = { next: data };
    queue.set(path, job);
    writing += 1;
    showState();
    (async () => {
      try {
        while (job.next) { const now = job.next; job.next = null; await db.doc(path).set(now); }
        failed = false;
      } catch { failed = true; }
      queue.delete(path);
      writing -= 1;
      showState();
    })();
  };

  const showStep = (id) => {
    const kept = answers[id] ?? {};
    for (const b of all('button[data-doc="' + id + '"]')) b.setAttribute('aria-pressed', String(kept[b.dataset.q] === b.dataset.a));
    for (const f of all('input[data-doc="' + id + '"]')) if (f !== document.activeElement) f.value = kept[f.dataset.q] ?? '';
    const step = document.querySelector('[data-step="' + id + '"]');
    if (step) step.classList.toggle('done', Object.values(kept).some((v) => v !== ''));
  };
  const answer = (id, q, value) => {
    if ((answers[id]?.[q] ?? '') === value) return;
    answers[id] = { ...answers[id], [q]: value };
    showStep(id);
    save('answers/' + id, answers[id]);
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
    lines[id] = { key: lineOf(id).dataset.key, was: was.get(id), et };
    showLine(id);
    save('lines/' + id, lines[id]);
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
      ...Object.entries(answers).map(([id, kept]) => id + ': ' + Object.entries(kept).filter(([, v]) => v !== '').map(([q, v]) => q + ' ' + v).join('; ')),
      ...Object.values(lines).map((l) => l.key + ': ' + l.et),
    ].join('\n');
    try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'The browser refused to copy'; }
    setTimeout(() => { e.target.textContent = 'Copy my answers'; }, 2000);
  });

  turn(pages[0].dataset.page);
  (async () => {
    const late = setTimeout(() => { if (db === null) state.textContent = 'Still opening your answers. You can start.'; }, 10000);
    try { db = (await window.claude?.use('db')) ?? null; } catch { db = null; }
    clearTimeout(late);
    showState();
    if (db === null) return;
    const follow = (name, into, show) => {
      db.collection(name).onSnapshot((snap) => {
        for (const d of snap.docs) {
          // what is still on its way out is newer than what comes in
          if (queue.has(name + '/' + d.id)) continue;
          into[d.id] = read[name] ? d.data() : { ...d.data(), ...into[d.id] };
          show(d.id);
        }
        if (read[name] || snap.metadata?.fromCache) return;
        read[name] = true;
        // answered while the stored ones were still being read
        for (const id of touched[name]) save(name + '/' + id, into[id]);
        showState();
      }, () => { failed = true; showState(); });
    };
    follow('answers', answers, showStep);
    follow('lines', lines, showLine);
  })();
}`;
