// The lab kit: the pieces every hands-on lab page shares (references/labs/labs.md). The same in every book: copy it, do
// not edit it in a book. A lab page is a chapter folder (chNN/index.html) that is not on the engine: no beats, no
// narrator, no player bar. The reader does the experiment, as often as they like, then answers the sheet's questions.
//
// It keeps the engine's names for what a host (a learning portal's bridge, the SCORM bridge, the book's contents page)
// reads, so a lab chapter is counted like any other chapter:
//   SCORE              question id -> first-try { right, total }: "g-" goals reached in the lab, "p-" the practice questions
//   BOOK_PROGRESS_KEY  the book's localStorage key, shared with the contents page (book.css's --progress-key, if set)
//   progress(f)        f(p) changes the stored progress; p.done lists the finished chapter numbers
// So load it as a classic script, in the <head>, written exactly <script src="../lib/lab.js"></script> (a host adds
// its own script right after that tag), and declare CHAPTER = { number, title, next? } in the page: next is the next
// chapter's folder ('../ch04/'), shown as a Next chapter button once every question is answered right.
//
//   LAB.goals(el, [{ id, text }])         a "Try this" list; returns reach(id), which ticks a goal the first time
//   LAB.quiz(el, questions, opts)         the sheet's questions: one try at a time, a hint after a wrong answer,
//                                         first-try score, Start again; all right -> the chapter counts as done
//       question: { id, q, options: [...], answer: index, hint, why?, pic?: html }
//   LAB.words(el, [[word, meaning], ...], { lang: 'ar' })   the key words beside the exam paper's language
//   LAB.toggle(el, [[key, label], ...], on, onPick)        a row of buttons, one pressed; returns press(key)
//   LAB.loop(fn, ...els)                  fn(dt, t) every frame while one of els is on screen (never with reduced motion
//                                         unless loop(fn, { always: true }, ...els)); returns { stop }
//   LAB.say(el, text)                     put a sentence in a live region (screen readers hear it)
//   LAB.still                             true when the reader asked for reduced motion
'use strict';
const SCORE = {};
const BOOK_PROGRESS_KEY = (() => {
  const k = getComputedStyle(document.documentElement).getPropertyValue('--progress-key').trim().replace(/^(["'])([^"']*)\1$/, '$2');
  return k || 'animebook:progress:' + new URL('../', location.href).pathname;
})();
function progress(f) {
  try {
    const saved = JSON.parse(localStorage.getItem(BOOK_PROGRESS_KEY) || '{}');
    const p = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    p.done = Array.isArray(p.done) ? p.done.filter(n => Number.isInteger(n) && n > 0) : [];
    f(p); localStorage.setItem(BOOK_PROGRESS_KEY, JSON.stringify(p));
  } catch {}
}

const LAB = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const chapter = () => (typeof CHAPTER === 'object' && CHAPTER) || {};
  const say = (el, text) => { if (el) el.textContent = text; };

  function finish() {
    const n = chapter().number;
    if (!Number.isInteger(n) || n < 1) { console.error('lab.js: CHAPTER.number is not set, so the chapter cannot be marked done'); return; }
    progress(p => { p.done = [...new Set([...(p.done || []), n])]; });
    document.dispatchEvent(new CustomEvent('lab:done'));
  }

  function toggle(el, items, on, onPick) {
    el.classList.add('lab-row');
    el.innerHTML = items.map(([k, label]) => `<button type="button" data-k="${esc(k)}" aria-pressed="${String(k) === String(on)}">${label}</button>`).join('');
    const press = k => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === String(k)));
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press(b.dataset.k); onPick?.(b.dataset.k, b); });
    return press;
  }

  function goals(el, list) {
    const ids = new Set(list.map(g => g.id));
    el.classList.add('lab-goals');
    el.innerHTML = `<h3>Try this</h3><ul>${list.map(g => `<li data-g="${esc(g.id)}"><span class="tick" aria-hidden="true"></span>${g.text}</li>`).join('')}</ul><p class="lab-goals-all" aria-live="polite"></p>`;
    const got = new Set();
    return id => {
      if (!ids.has(id)) { console.error(`lab.js: goal "${id}" is not in the list (${[...ids].join(', ')})`); return; }
      if (got.has(id)) return;
      got.add(id);
      SCORE['g-' + id] = { right: 1, total: 1 };
      el.querySelector(`[data-g="${CSS.escape(id)}"]`).classList.add('got');
      if (got.size === ids.size) say(el.querySelector('.lab-goals-all'), 'All done! You did the whole experiment yourself.');
    };
  }

  function quiz(el, Q, { done = 'All right. You are ready!', pic } = {}) {
    const seenIds = new Set();
    for (const q of Q) {
      if (seenIds.has(q.id)) console.error(`lab.js: two questions share the id "${q.id}"`);
      seenIds.add(q.id);
      if (!(q.answer >= 0 && q.answer < q.options.length)) console.error(`lab.js: question "${q.id}" has no option ${q.answer}`);
    }
    el.classList.add('lab-quiz');
    const list = document.createElement('div'), foot = document.createElement('div');
    list.className = 'lab-qs'; foot.className = 'lab-row lab-foot';
    foot.innerHTML = '<p class="lab-score" aria-live="polite"></p><button type="button" class="lab-again">Start again</button>';
    const next = chapter().next;
    if (next) {   // shown once the chapter is done, and kept: a second round need not be finished to move on
      const a = Object.assign(document.createElement('a'), { className: 'lab-next', href: next, textContent: 'Next chapter →', hidden: true });
      foot.append(a);
      document.addEventListener('lab:done', () => { a.hidden = false; a.focus({ preventScroll: true }); }, { once: true });
    }
    el.append(list, foot);
    let right, finished = false;
    const score = () => {
      const first = Q.filter(q => SCORE['p-' + q.id]?.right).length;
      say(foot.querySelector('.lab-score'), right.size === Q.length ? `${done} ${first} of ${Q.length} right on the first try.` : `${right.size} of ${Q.length} answered`);
      if (right.size === Q.length && !finished) { finished = true; finish(); }
    };
    const draw = () => {
      right = new Set();
      list.innerHTML = Q.map((q, i) => {
        const p = q.pic ?? pic?.(q) ?? '';
        return `<div class="lab-q${p ? '' : ' wide'}" data-i="${i}">${p ? `<div class="lab-pic">${p}</div>` : ''}<b>${q.q}</b><div class="lab-row">${q.options.map((t, j) => `<button type="button" data-j="${j}">${t}</button>`).join('')}</div><p class="lab-fb" aria-live="polite"></p></div>`;
      }).join('');
      score();
    };
    list.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.closest('[data-i]'), i = +d.dataset.i, q = Q[i];
      if (right.has(i) || b.classList.contains('no')) return;
      const ok = +b.dataset.j === q.answer;
      if (!SCORE['p-' + q.id]) SCORE['p-' + q.id] = { right: ok ? 1 : 0, total: 1 };   // the first try counts
      b.classList.add(ok ? 'ok' : 'no');
      say(d.querySelector('.lab-fb'), ok ? 'Correct! ' + (q.why || '') : 'Not that one. ' + (q.hint || 'Look again at the lab above.'));
      if (ok) right.add(i);
      score();
    });
    foot.querySelector('.lab-again').addEventListener('click', draw);
    draw();
  }

  function words(el, pairs, { lang = 'ar' } = {}) {
    const rtl = ['ar', 'he', 'fa', 'ur'].includes(lang.split('-')[0]);
    el.classList.add('lab-words');
    el.innerHTML = pairs.map(([a, b]) => `<li><span>${a}</span><span lang="${lang}"${rtl ? ' dir="rtl"' : ''}>${b}</span></li>`).join('');
  }

  function loop(fn, ...els) {
    const opts = els[0] && !(els[0] instanceof Element) ? els.shift() : {};
    if (still && !opts.always) return { stop() {} };
    const on = new Map(els.map(e => [e, !('IntersectionObserver' in window)]));
    const io = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => on.set(e.target, e.isIntersecting)));
    if (io) els.forEach(e => io.observe(e));
    let last = 0, t = 0, run = true;
    const tick = now => {
      if (!run) return;
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (!els.length || [...on.values()].some(Boolean)) { t += dt; try { fn(dt, t); } catch (err) { console.error('lab.js loop:', err); run = false; } }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return { stop() { run = false; io?.disconnect(); } };
  }

  // the page's "all chapters" link points at the book's contents (a host such as the portal points it home)
  addEventListener('DOMContentLoaded', () => document.querySelectorAll('[data-lab-home]').forEach(a => a.setAttribute('href', '../')));
  return { goals, quiz, words, toggle, loop, say, still, finish, esc };
})();
