/* clay.js: the Clay style's kit (assets/styles/clay.css). Load it BEFORE engine.js: it puts the page in day or night
   before the engine reads the palette. The drawing calls below use the engine, so call them inside beats as usual.

   The moon button it adds to the player bar switches day and night for every book of this site, and keeps the choice.
   ?night or ?day in the address forces one for a still (shot.py ... --query), without keeping it.

   CLAY.fill.sky | mint | rose | sun | lilac | panel     a card's fill, right for day and night
   CLAY.ink, CLAY.accent, CLAY.night                      text on those fills; the violet or teal; true at night
   CLAY.card(p, { x, y, w, h, r, fill, o }) -> g          a raised clay card; x, y is its top left corner; draw on g from (0, 0)
   CLAY.word(p, big, small, { x, y, w, fill }) -> g       a new word on a card with a line under it; x, y is its top centre
   CLAY.chip(p, text, { x, y, fill, size }) -> g          a small raised label, centred on x, y
   CLAY.ball(p, { x, y, r, hi, lo }) -> g                 a clay ball (a planet, a bead, a counter)
   CLAY.side(340)                                         once, at the top of a chapter: the practice card leaves this much
                                                          room at its end for a character (feet near x = 1430, y = 832)
   CLAY.land(e, t0)                                       a card drops in with a soft squash; give it o: 0 first
   CLAY.press(e, t0)                                      a card is pressed and springs back: "this one" */
'use strict';
const CLAY = (() => {
  const KEY = 'morpho:clay-night', root = document.documentElement, q = new URLSearchParams(location.search);
  let night = false; try { night = localStorage.getItem(KEY) === '1'; } catch { /* private window: day */ }
  if (q.has('night')) night = true; if (q.has('day')) night = false;
  root.toggleAttribute('data-night', night);
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const fill = {}; for (const k of ['sky', 'mint', 'rose', 'sun', 'lilac']) Object.defineProperty(fill, k, { enumerable: true, get: () => css('--clay-' + k) });
  Object.defineProperty(fill, 'panel', { enumerable: true, get: () => css('--panel') });

  addEventListener('DOMContentLoaded', () => {
    const at = document.getElementById('bHelp'); if (!at) return;
    const ar = root.lang === 'ar', say = night ? (ar ? 'الوضع النهاري' : 'Day colours') : (ar ? 'الوضع الليلي' : 'Night colours');
    const b = Object.assign(document.createElement('button'), { className: 'icon', id: 'bNight', title: say }); b.setAttribute('aria-label', say);
    b.innerHTML = night ? '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="4"/><path d="M8.2 0h1.6v3H8.2zM8.2 15h1.6v3H8.2zM0 8.2h3v1.6H0zM15 8.2h3v1.6h-3zM2 3.1 3.1 2l2.1 2.1-1.1 1.1zM12.8 13.9l1.1-1.1L16 14.9 14.9 16zM2 14.9l2.1-2.1 1.1 1.1L3.1 16zM12.8 4.1 14.9 2 16 3.1l-2.1 2.1z"/></svg>'
      : '<svg viewBox="0 0 18 18"><path d="M11.5 1.6A7.6 7.6 0 1 0 16.6 12 6.6 6.6 0 0 1 11.5 1.6z"/></svg>';
    // the drawings took their colours when the page loaded, so the page loads again; the engine keeps the reader's place
    b.onclick = () => { try { localStorage.setItem(KEY, night ? '0' : '1'); } catch { /* not kept */ } const u = new URL(location.href); u.searchParams.delete('night'); u.searchParams.delete('day'); location.replace(u); };
    at.before(b);
  });

  // a raised card: shadows as plain shapes (an SVG filter behind moving things is slow in Firefox)
  function card(p, { x = 0, y = 0, w = 400, h = 240, r = 34, fill: f = fill.panel, o = 1, s = 1 } = {}) {
    const g = G(p, { x, y, o, s }), sh = css('--clay-rgb'), R = (dx, dy, dw, dh, rr, a) => mk('rect', { x: dx, y: dy, width: w + dw, height: h + dh, rx: rr, ...a }, g);
    R(-9, 4, 18, 26, r + 12, { fill: `rgb(${sh})`, 'fill-opacity': .05 }); R(-5, 5, 10, 17, r + 7, { fill: `rgb(${sh})`, 'fill-opacity': .07 }); R(-1, 5, 2, 8, r + 2, { fill: `rgb(${sh})`, 'fill-opacity': .13 });
    R(0, 0, 0, 0, r, { fill: f }); R(3, 3, -6, -6, r - 3, { fill: 'none', stroke: '#fff', 'stroke-opacity': night ? .16 : .7, 'stroke-width': 4 });
    mk('path', { d: `M${r * .7},${h - 4} H${w - r * .7}`, stroke: `rgb(${sh})`, 'stroke-opacity': .12, 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
    g.clay = { w, h }; return g;
  }
  function word(p, big, small = '', { x = SW / 2, y = 60, w, fill: f, o = 1 } = {}) {
    const W = w || Math.max(360, big.length * 56 + 110, small.length * 19 + 90), g = card(p, { x: x - W / 2, y, w: W, h: small ? 200 : 140, fill: f, o });
    T(g, big, { x: W / 2, y: 100, size: 92, weight: 900, anchor: 'middle', fill: COL.chalk === '#f3f8ff' ? css('--quiz') : css('--btn-2') });
    if (small) T(g, small, { x: W / 2, y: 160, size: 36, weight: 700, anchor: 'middle' });
    return g;
  }
  function chip(p, text, { x = 0, y = 0, fill: f = fill.lilac, size = 30, ink = COL.chalk, o = 1 } = {}) {
    const g = G(p, { x, y, o }), tx = T(g, text, { y: size * .35, size, weight: 800, anchor: 'middle', fill: ink }), w = Math.max(size * 2.4, (tx.getComputedTextLength?.() || text.length * size * .58) + size * 1.5), h = size * 1.9, sh = `rgb(${css('--clay-rgb')})`;
    const back = mk('g', {}); g.insertBefore(back, tx); const R = (dy, a) => mk('rect', { x: -w / 2, y: -h / 2 + dy, width: w, height: h, rx: h * .42, ...a }, back);
    R(7, { fill: sh, 'fill-opacity': .12 }); R(4, { fill: sh, 'fill-opacity': .16 }); R(0, { fill: f });
    mk('rect', { x: -w / 2 + 2, y: -h / 2 + 2, width: w - 4, height: h - 4, rx: h * .4, fill: 'none', stroke: '#fff', 'stroke-opacity': night ? .16 : .6, 'stroke-width': 3 }, back);
    g.clay = { w, h }; return g;
  }
  let n = 0;
  function ball(p, { x = 0, y = 0, r = 40, hi = '#ffffff', lo = '#8d74ea', o = 1 } = {}) {
    const g = G(p, { x, y, o }), id = 'clay-ball' + n++, d = mk('radialGradient', { id, cx: .36, cy: .3, r: .85 }, mk('defs', {}, g));
    mk('stop', { offset: 0, 'stop-color': hi }, d); mk('stop', { offset: 1, 'stop-color': lo }, d); mk('circle', { r, fill: `url(#${id})` }, g);
    mk('ellipse', { cx: -r * .32, cy: -r * .48, rx: r * .3, ry: r * .17, fill: '#fff', 'fill-opacity': .4, transform: `rotate(-28 ${-r * .32} ${-r * .48})` }, g); return g;
  }
  const land = (e, t0) => { const y = st(e).y; put(e, { o: 0 }); tw(e, { o: 1 }, t0, .18, lin); prog(q => put(e, { y: y - 46 * (1 - q) ** 3 + 9 * Math.sin(q * Math.PI * 2) * (1 - q) }), t0, .7, lin); return e; };
  const press = (e, t0) => { const { x, y } = st(e), c = e.clay, mid = c && st(e).s === 1; prog(q => { const s = 1 - .07 * Math.sin(Math.PI * Math.min(1, q * 1.6)) + .03 * Math.sin(Math.PI * q) * q; put(e, { s, ...(mid && e.tagName === 'g' && !e.centred ? { x: x + c.w * (1 - s) / 2, y: y + c.h * (1 - s) / 2 } : {}) }); }, t0, .5, lin); return e; };
  const chip2 = (...a) => { const g = chip(...a); g.centred = true; return g; };
  const side = px => root.style.setProperty('--practice-side', px + 'px');
  return { side, card, word, chip: chip2, ball, land, press, fill, get ink() { return COL.chalk; }, get accent() { return COL.quiz; }, get night() { return night; } };
})();
