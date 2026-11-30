// Design capture snippet. Runs INSIDE a web page and returns one JSON string (capture format v1).
// Deterministic: it only measures what the browser computed; it never guesses roles.
// Used by: analysis/scripts/capture.mjs (Playwright) and by hand in any browser console / the built-in browser
// ("javascript" tool). Paste the whole file; the last expression is the result.
// Output is aggregated (identical styles are counted once) so it stays small (~10-30 KB).
(() => {
  const LIMITS = { text: 70, surfaces: 60, controls: 40, fields: 15, vars: 250, links: 40 };
  const vw = window.innerWidth, vh = window.innerHeight;

  // ---------- color normalization (any CSS color -> #RRGGBB or #RRGGBBAA) ----------
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  const hex = (c) => {
    if (!c || c === 'transparent' || c === 'none') return null;
    if (cache.has(c)) return cache.get(c);
    let out = null;
    try {
      cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#010203'; cx.fillStyle = c;
      if (cx.fillStyle === '#010203' && !/^#010203$/i.test(c)) throw new Error('unparsed');
      cx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data; // straight (non-premultiplied) RGBA
      if (a === 0) out = null;
      else {
        const h = (n) => n.toString(16).padStart(2, '0').toUpperCase();
        out = `#${h(r)}${h(g)}${h(b)}${a === 255 ? '' : h(a)}`;
      }
    } catch { out = null; }
    cache.set(c, out);
    return out;
  };
  const px = (v) => (v && v.endsWith('px') ? Math.round(parseFloat(v) * 100) / 100 : v === 'normal' ? 'normal' : v);
  const family = (f) => (f || '').split(',')[0].replace(/["']/g, '').trim();
  const textOf = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  const visible = (el, r) => {
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity) > 0.05;
  };

  // effective background: first ancestor with an opaque-enough background
  const bgCache = new Map();
  const effBg = (el) => {
    const chain = [];
    let n = el, found = null;
    while (n && n.nodeType === 1) {
      if (bgCache.has(n)) { found = bgCache.get(n); break; }
      chain.push(n);
      const h = hex(getComputedStyle(n).backgroundColor);
      if (h && (h.length === 7 || parseInt(h.slice(7), 16) >= 0xB0)) { found = h; break; }
      n = n.parentElement;
    }
    if (!found) found = hex(getComputedStyle(document.documentElement).backgroundColor) || '#FFFFFF';
    for (const c of chain) bgCache.set(c, found);
    return found;
  };

  const bump = (map, key, base, extra) => {
    let e = map.get(key);
    if (!e) { e = { ...base, count: 0 }; map.set(key, e); }
    e.count++;
    if (extra) extra(e);
    return e;
  };
  const top = (map, n, by = 'count') => [...map.values()].sort((a, b) => b[by] - a[by]).slice(0, n);

  // ---------- CSS custom properties ----------
  // 1) computed on :root (browsers that enumerate custom properties), 2) declared in readable stylesheets
  //    (any selector: theme classes, :root, [data-theme]); var() references are resolved through the same map.
  const vars = {};
  const rs = getComputedStyle(document.documentElement);
  for (let i = 0; i < rs.length; i++) {
    const p = rs[i];
    if (!p.startsWith('--')) continue;
    const raw = rs.getPropertyValue(p).trim();
    if (!raw || raw.length > 120) continue;
    vars[p] = raw;
  }
  const declared = new Map();
  const walkRules = (rules) => {
    for (const r of rules || []) {
      if (r.style && r.selectorText) for (let i = 0; i < r.style.length; i++) {
        const p = r.style[i];
        if (p.startsWith('--') && !declared.has(p)) declared.set(p, r.style.getPropertyValue(p).trim());
      }
      if (r.cssRules) walkRules(r.cssRules);
    }
  };
  for (const sh of document.styleSheets) { try { walkRules(sh.cssRules); } catch {} }
  const resolveVar = (v, depth = 0) => (depth > 6 ? v : v.replace(/var\((--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (m, name, fb) => {
    const d = vars[name] || declared.get(name) || rs.getPropertyValue(name).trim() || (fb || '').trim();
    return d ? resolveVar(d, depth + 1) : m;
  }));
  for (const [k, v] of declared) {
    if (k in vars || !v || v.length > 120) continue;
    vars[k] = resolveVar(v);
  }
  const varEntries = Object.entries(vars);
  const colorVars = {}, otherVars = {};
  for (const [k, v] of varEntries) {
    const looksColor = /^(#|rgb|hsl|hwb|lab|lch|oklab|oklch|color\()/i.test(v);
    if (looksColor) { const h = hex(v); if (h) colorVars[k] = h; }
    else if (/^-?[\d.]+(px|rem|em|ms|s)$|^cubic-bezier|^\d{3}$/.test(v)) otherVars[k] = v;
  }
  const capVars = (o) => Object.fromEntries(Object.entries(o).slice(0, LIMITS.vars));

  // ---------- fonts ----------
  const fonts = [];
  try {
    for (const f of document.fonts) fonts.push({ family: family(f.family), weight: f.weight, style: f.style, status: f.status });
  } catch {}
  const fontSources = new Set();
  for (const s of document.styleSheets) {
    let rules; try { rules = s.cssRules; } catch { if (s.href) fontSources.add(`(cross-origin sheet) ${new URL(s.href).host}`); continue; }
    for (const r of rules || []) {
      if (r.type === 5 /* FONT_FACE */) {
        const src = r.style.getPropertyValue('src');
        const m = src.match(/url\(["']?([^"')]+)/);
        if (m) { try { fontSources.add(`${family(r.style.getPropertyValue('font-family'))} <- ${new URL(m[1], s.href || location.href).host}`); } catch {} }
      }
    }
  }
  for (const l of document.querySelectorAll('link[href*="fonts.googleapis"], link[href*="typekit"], link[href*="fonts.com"]')) fontSources.add(`(link) ${l.href.slice(0, 120)}`);

  // ---------- walk the DOM ----------
  const text = new Map(), surfaces = new Map(), controls = new Map(), fields = new Map();
  const borders = new Map(), radii = new Map(), spacing = new Map(), shadows = new Map(), motion = new Map(), containers = new Map();
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'svg', 'SVG', 'PATH', 'IFRAME', 'META', 'LINK', 'HEAD']);
  const all = document.body ? document.body.getElementsByTagName('*') : [];
  const pageH = Math.max(document.documentElement.scrollHeight, vh);

  const isButtonLike = (el, s) => {
    const tag = el.tagName;
    if (tag === 'BUTTON' || el.getAttribute('role') === 'button') return true;
    if (tag === 'INPUT' && /^(submit|button|reset)$/i.test(el.type)) return true;
    if (tag === 'A') {
      const hasBg = !!hex(s.backgroundColor);
      const hasBorder = parseFloat(s.borderTopWidth) > 0 && !!hex(s.borderTopColor);
      const r = el.getBoundingClientRect();
      const padded = parseFloat(s.paddingLeft) >= 8 && r.height >= 24 && r.height <= 80;
      const named = /(^|[-_ ])(btn|button|cta)([-_ ]|$)/i.test(typeof el.className === 'string' ? el.className : '');
      return padded && (hasBg || hasBorder || named) && /inline-flex|inline-block|flex|block|inline-grid|grid/.test(s.display);
    }
    return false;
  };

  for (const el of all) {
    if (SKIP.has(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (!visible(el, r)) continue;
    const s = getComputedStyle(el);
    const y = r.top + window.scrollY;
    const firstFold = y < vh;
    const area = r.width * r.height;

    // text: elements that own a non-empty text node
    let own = '';
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent;
    own = own.replace(/\s+/g, ' ').trim();
    if (own.length >= 2 && el.tagName !== 'OPTION') {
      const color = hex(s.color), bg = effBg(el);
      const hEl = el.closest('h1,h2,h3,h4,h5,h6,[role="heading"]');
      const level = hEl ? (hEl.tagName.match(/^H\d$/) ? hEl.tagName.toLowerCase() : `h${hEl.getAttribute('aria-level') || 2}`) : null;
      const key = [el.tagName, level, px(s.fontSize), s.fontWeight, px(s.lineHeight), px(s.letterSpacing), s.textTransform, family(s.fontFamily), color, bg].join('|');
      bump(text, key, {
        tag: el.tagName.toLowerCase(), heading: level, size: px(s.fontSize), weight: +s.fontWeight || s.fontWeight, lineHeight: px(s.lineHeight),
        tracking: px(s.letterSpacing), transform: s.textTransform, font: family(s.fontFamily), color, bg, chars: 0, firstFold: false, sample: own.slice(0, 50),
      }, (e) => { e.chars += own.length; if (firstFold) e.firstFold = true; });
    }

    // buttons and button-like links
    if (isButtonLike(el, s)) {
      const bg = hex(s.backgroundColor);
      const key = [bg, hex(s.color), hex(s.borderTopColor), px(s.borderTopWidth), px(s.borderTopLeftRadius), Math.round(r.height), px(s.fontSize), s.fontWeight, s.textTransform].join('|');
      bump(controls, key, {
        tag: el.tagName.toLowerCase(), bg, ambientBg: effBg(el.parentElement || el), color: hex(s.color),
        border: parseFloat(s.borderTopWidth) > 0 ? hex(s.borderTopColor) : null, borderWidth: px(s.borderTopWidth),
        radius: px(s.borderTopLeftRadius), height: Math.round(r.height), paddingX: px(s.paddingLeft), paddingY: px(s.paddingTop),
        size: px(s.fontSize), weight: +s.fontWeight || s.fontWeight, transform: s.textTransform, font: family(s.fontFamily),
        firstFold: false, samples: [],
      }, (e) => { if (firstFold) e.firstFold = true; const t = textOf(el).slice(0, 30); if (t && e.samples.length < 4 && !e.samples.includes(t)) e.samples.push(t); });
    }

    // form fields
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !/^(submit|button|reset|hidden|checkbox|radio|range|color|file|image)$/i.test(el.type || '')) {
      // many design systems draw the field border on a wrapper: use the closest ancestor (2 levels) that has one
      let fs = s;
      if (!(parseFloat(s.borderTopWidth) > 0) && !(parseFloat(s.borderBottomWidth) > 0)) {
        for (let a = el.parentElement, i = 0; a && i < 2; a = a.parentElement, i++) { const as = getComputedStyle(a); if (parseFloat(as.borderTopWidth) > 0 || parseFloat(as.borderBottomWidth) > 0) { fs = as; break; } }
      }
      const key = [hex(fs.backgroundColor), hex(fs.borderTopColor), px(fs.borderTopWidth), hex(fs.borderBottomColor), px(fs.borderBottomWidth), px(fs.borderTopLeftRadius), Math.round(r.height)].join('|');
      bump(fields, key, {
        tag: el.tagName.toLowerCase(), bg: hex(fs.backgroundColor) || hex(s.backgroundColor), ambientBg: effBg(el.parentElement || el), onWrapper: fs !== s,
        border: hex(fs.borderTopColor), borderWidth: px(fs.borderTopWidth), borderBottom: hex(fs.borderBottomColor), borderBottomWidth: px(fs.borderBottomWidth),
        radius: px(fs.borderTopLeftRadius), height: Math.round(r.height), size: px(s.fontSize), color: hex(s.color),
      });
    }

    // surfaces: elements that paint their own background
    const bg = hex(s.backgroundColor);
    if (bg && area >= 2000 && !isButtonLike(el, s)) {
      const rad = px(s.borderTopLeftRadius);
      const key = [bg, rad, s.boxShadow === 'none' ? '' : 'sh', Math.round(r.width / vw * 10)].join('|');
      bump(surfaces, key, {
        bg, radius: rad, shadow: s.boxShadow === 'none' ? null : s.boxShadow.slice(0, 160), widthRatio: Math.round((r.width / vw) * 100) / 100,
        area: 0, minHeight: Math.round(r.height), position: s.position, tags: [], firstFold: false, backdrop: s.backdropFilter && s.backdropFilter !== 'none' ? s.backdropFilter : null,
      }, (e) => { e.area += area; e.minHeight = Math.min(e.minHeight, Math.round(r.height)); if (firstFold) e.firstFold = true; const t = el.tagName.toLowerCase(); if (e.tags.length < 5 && !e.tags.includes(t)) e.tags.push(t); });
    }

    // borders (dividers, card outlines)
    for (const side of ['Top', 'Bottom']) {
      const w = parseFloat(s[`border${side}Width`]);
      if (w > 0 && w <= 2 && s[`border${side}Style`] !== 'none') {
        const c = hex(s[`border${side}Color`]);
        if (c) bump(borders, `${c}|${w}`, { color: c, width: w, onBg: effBg(el) });
      }
    }
    // radii, shadows, spacing, motion, containers
    const rad = parseFloat(s.borderTopLeftRadius);
    if (rad > 0 && (bg || parseFloat(s.borderTopWidth) > 0 || el.tagName === 'IMG')) bump(radii, `${px(s.borderTopLeftRadius)}|${Math.round(r.height)}`, { radius: px(s.borderTopLeftRadius), height: Math.round(r.height), tag: el.tagName.toLowerCase() });
    if (s.boxShadow && s.boxShadow !== 'none') bump(shadows, s.boxShadow.slice(0, 200), { value: s.boxShadow.slice(0, 200) });
    for (const p of ['paddingTop', 'paddingLeft', 'marginBottom', 'rowGap', 'columnGap']) {
      const v = parseFloat(s[p]);
      if (v > 0 && v <= 160) bump(spacing, String(Math.round(v * 10) / 10), { value: Math.round(v * 10) / 10 });
    }
    if (s.transitionDuration && s.transitionDuration !== '0s') bump(motion, `${s.transitionDuration.split(',')[0]}|${s.transitionTimingFunction.split(/,(?![^(]*\))/)[0]}`, { duration: s.transitionDuration.split(',')[0], easing: s.transitionTimingFunction.split(/,(?![^(]*\))/)[0] });
    if (s.maxWidth !== 'none' && r.width >= Math.min(600, vw * 0.8) && s.marginLeft === s.marginRight) {
      bump(containers, `${s.maxWidth}|${px(s.paddingLeft)}`, { maxWidth: px(s.maxWidth), paddingX: px(s.paddingLeft), width: Math.round(r.width) });
    }
  }

  // ---------- landmarks (shell) and page bands ----------
  const linkTexts = (root, sel = 'a, button') => {
    const out = [];
    for (const a of root.querySelectorAll(sel)) {
      const r = a.getBoundingClientRect();
      if (!visible(a, r)) continue;
      const t = textOf(a).slice(0, 40);
      if (t && !out.includes(t)) out.push(t);
      if (out.length >= LIMITS.links) break;
    }
    return out;
  };
  const describe = (root) => {
    if (!root) return null;
    let el = root;
    // landmarks are often zero-height wrappers around a fixed bar: use the widest painted descendant instead
    if (root.getBoundingClientRect().height < 10 || !hex(getComputedStyle(root).backgroundColor)) {
      const painted = [...root.querySelectorAll('*')].filter((c) => { const r = c.getBoundingClientRect(); return r.height >= 30 && r.width >= vw * 0.5 && hex(getComputedStyle(c).backgroundColor); });
      if (painted.length) el = painted.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    }
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return {
      tag: el.tagName.toLowerCase(), height: Math.round(r.height), top: Math.round(r.top + (s.position === 'fixed' ? 0 : window.scrollY)), position: s.position,
      bg: hex(s.backgroundColor) || effBg(el), color: hex(s.color), backdrop: s.backdropFilter && s.backdropFilter !== 'none' ? s.backdropFilter : null,
      headings: [...root.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,[class*="title" i]')].map(textOf).filter((t) => t && t.length < 40).slice(0, 12),
      items: linkTexts(root),
    };
  };
  const header = document.querySelector('header, [role="banner"]');
  const footer = [...document.querySelectorAll('footer, [role="contentinfo"]')].pop();
  const navs = [...document.querySelectorAll('nav, [role="navigation"]')].slice(0, 4).map((n) => ({ label: n.getAttribute('aria-label'), inHeader: !!header?.contains(n), inFooter: !!footer?.contains(n), items: linkTexts(n) }));
  const main = document.querySelector('main, [role="main"]') || document.body;
  let bandsRoot = main;
  while (bandsRoot.children.length === 1) bandsRoot = bandsRoot.children[0];
  const bands = [...bandsRoot.children].map((c) => {
    const r = c.getBoundingClientRect();
    if (r.height < 120 || !visible(c, r)) return null;
    const h = c.querySelector('h1,h2,h3');
    let bandBg = hex(getComputedStyle(c).backgroundColor);
    if (!bandBg) { // transparent wrapper: the descendant that paints the largest part of the band, else the inherited one
      let best = null, bestArea = r.width * r.height * 0.4;
      for (const d of c.querySelectorAll('*')) { const dr = d.getBoundingClientRect(); const a = dr.width * dr.height; if (a > bestArea && dr.width >= r.width * 0.9) { const b = hex(getComputedStyle(d).backgroundColor); if (b) { best = b; bestArea = a; } } }
      bandBg = best || effBg(c);
    }
    return { tag: c.tagName.toLowerCase(), top: Math.round(r.top + window.scrollY), height: Math.round(r.height), bg: bandBg, heading: h ? textOf(h).slice(0, 60) : null, headingTag: h ? h.tagName.toLowerCase() : null,
      cards: c.querySelectorAll('article, li, [class*="card" i]').length, buttons: c.querySelectorAll('button, a[class*="btn" i], a[class*="button" i]').length, forms: c.querySelectorAll('form, input:not([type=hidden])').length, images: c.querySelectorAll('img, picture, video').length };
  }).filter(Boolean).slice(0, 30);

  // ---------- density: how much the page holds, measured on the rendered layout ----------
  // "Ink" = what the user actually sees as content: text line boxes, media, form controls and buttons.
  // Backgrounds and padding are space, not ink. All numbers are CSS px at this viewport; no roles are guessed.
  const density = (() => {
    const med = (xs) => { const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
    const pct = (xs, p) => { const a = xs.filter((x) => Number.isFinite(x)).sort((m, n) => m - n); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; };
    // the page shell only counts when it sits where a shell sits (a <header> inside a card or band is content)
    const hdr = header && header.getBoundingClientRect().top + window.scrollY < 200 ? header : null;
    const ftr = footer && footer.getBoundingClientRect().top + window.scrollY > pageH * 0.5 ? footer : null;
    const hRect = hdr?.getBoundingClientRect(), fRect = ftr?.getBoundingClientRect();
    const top0 = hdr && hRect && hRect.height < vh * 0.4 && getComputedStyle(hdr).position !== 'fixed' ? Math.round(hRect.bottom + window.scrollY) : 0;
    const bottom0 = ftr && fRect && fRect.height > 0 ? Math.round(fRect.top + window.scrollY) : pageH;
    const H = Math.max(vh, Math.min(bottom0, 30000) - top0);
    const CELL = 8, cols = Math.ceil(vw / CELL), rows = Math.ceil(H / CELL);
    const grid = new Uint8Array(cols * rows);
    const ink = [];
    const mark = (r) => {
      const y1 = r.top + window.scrollY - top0, y2 = r.bottom + window.scrollY - top0;
      if (r.width < 2 || r.height < 2 || y2 <= 0 || y1 >= H || r.right <= 0 || r.left >= vw) return;
      ink.push({ x1: Math.max(0, r.left), x2: Math.min(vw, r.right), y1: Math.max(0, y1), y2: Math.min(H, y2) });
      for (let y = Math.max(0, Math.floor(y1 / CELL)); y < Math.min(rows, Math.ceil(y2 / CELL)); y++)
        for (let x = Math.max(0, Math.floor(r.left / CELL)); x < Math.min(cols, Math.ceil(r.right / CELL)); x++) grid[y * cols + x] = 1;
    };
    const inShell = (el) => (hdr && hdr.contains(el)) || (ftr && ftr.contains(el));
    const range = document.createRange();
    const lines = []; // [chars, lineCount, fontSize] per text block
    let chars = 0, ffChars = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t.length < 2) continue;
      const el = n.parentElement;
      if (!el || SKIP.has(el.tagName) || inShell(el)) continue;
      const er = el.getBoundingClientRect();
      if (!visible(el, er)) continue;
      range.selectNodeContents(n);
      const rs = [...range.getClientRects()].filter((r) => r.width >= 2 && r.height >= 2);
      if (!rs.length) continue;
      rs.forEach(mark);
      chars += t.length;
      if (rs[0].top + window.scrollY - top0 < vh) ffChars += t.length;
      if (t.length >= 80) lines.push([t.length, new Set(rs.map((r) => Math.round(r.top))).size, parseFloat(getComputedStyle(el).fontSize)]);
    }
    const targets = [], media = [], fieldsH = [], buttonsH = [];
    for (const el of document.body.querySelectorAll('img, picture, video, svg, canvas, input:not([type=hidden]), select, textarea, button, a[href], [role="button"]')) {
      if (inShell(el)) continue;
      const r = el.getBoundingClientRect();
      if (!visible(el, r) || r.width < 4 || r.height < 4) continue;
      const tag = el.tagName;
      if (/^(IMG|PICTURE|VIDEO|SVG|CANVAS|svg)$/.test(tag)) { if (r.width >= 16 && r.height >= 16) { media.push(r); if (r.width * r.height <= 0.35 * vw * vh) mark(r); } continue; } // hero/backdrop media (> 35% of a screen) is a backdrop, not ink
      targets.push(r.top + window.scrollY - top0);
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) { fieldsH.push(Math.round(r.height)); mark(r); }
      else if (isButtonLike(el, getComputedStyle(el))) { buttonsH.push(Math.round(r.height)); mark(r); }
    }
    const screens = H / vh;
    const covered = (y1, y2) => { let c = 0, t = 0; for (let y = Math.floor(y1 / CELL); y < Math.min(rows, Math.ceil(y2 / CELL)); y++) for (let x = 0; x < cols; x++) { t++; c += grid[y * cols + x]; } return t ? c / t : 0; };
    // the content column: where ink sits horizontally (ignores empty side margins of a centered layout)
    let xMin = cols, xMax = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (grid[y * cols + x]) { if (x < xMin) xMin = x; if (x > xMax) xMax = x; }
    const colW = Math.max(1, xMax - xMin + 1);
    let colCovered = 0; for (let y = 0; y < rows; y++) for (let x = xMin; x <= xMax; x++) colCovered += grid[y * cols + x];
    // vertical whitespace: runs of empty 8px rows inside the content column
    const gaps = []; let run = 0;
    for (let y = 0; y < rows; y++) {
      let any = 0; for (let x = xMin; x <= xMax; x++) if (grid[y * cols + x]) { any = 1; break; }
      if (any) { if (run) gaps.push(run * CELL); run = 0; } else run++;
    }
    // band padding: empty space between a band's edge and its first/last ink
    const pads = [];
    for (const b of bands) {
      const y1 = b.top - top0, y2 = b.top + b.height - top0;
      const inside = ink.filter((i) => i.y1 >= y1 - 1 && i.y2 <= y2 + 1);
      if (inside.length < 2) continue;
      pads.push(Math.round(Math.min(...inside.map((i) => i.y1)) - y1), Math.round(y2 - Math.max(...inside.map((i) => i.y2))));
    }
    // card inset: boxes that paint a surface (own background, border or shadow) with ink inside
    const insets = []; let cards = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (SKIP.has(el.tagName) || inShell(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.width > (vw < 768 ? vw - 16 : vw * 0.66) || r.height < 60 || r.height > vh * 1.5) continue;
      const s = getComputedStyle(el);
      const own = hex(s.backgroundColor), parentBg = effBg(el.parentElement || el);
      const surface = (own && own !== parentBg) || (s.boxShadow && s.boxShadow !== 'none') || (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0);
      if (!surface || !visible(el, r)) continue;
      const y1 = r.top + window.scrollY - top0, y2 = r.bottom + window.scrollY - top0;
      const inside = ink.filter((i) => i.y1 >= y1 && i.y2 <= y2 && i.x1 >= r.left && i.x2 <= r.right);
      if (inside.length < 2) continue;
      // media flush with the card edge (image on top) is not padding: measure from the sides and the bottom
      const inner = inside.filter((i) => i.x2 - i.x1 < r.width - 2); // full-width (edge-to-edge) media says nothing about padding
      const left = Math.min(...(inner.length ? inner : inside).map((i) => i.x1)) - r.left, bottom = y2 - Math.max(...inside.map((i) => i.y2));
      const v = Math.round(Math.min(left, bottom));
      if (v >= 0 && v <= 96) { insets.push(v); cards++; }
      if (cards >= 80) break;
    }
    // repeated rows: >= 3 stacked siblings with the same tag and similar height (lists, tables, menus)
    const rowsH = [];
    for (const parent of document.body.querySelectorAll('ul, ol, tbody, [role="list"], [role="rowgroup"], dl')) {
      if (inShell(parent)) continue;
      const kids = [...parent.children].map((k) => k.getBoundingClientRect()).filter((r) => r.height >= 12 && r.width > 0);
      if (kids.length < 3) continue;
      const stacked = kids.every((r, i) => i === 0 || r.top >= kids[i - 1].bottom - 2);
      if (stacked) kids.forEach((r) => rowsH.push(Math.round(r.height)));
      if (rowsH.length > 300) break;
    }
    // columns: the most common number of side-by-side siblings (>= 2) of similar width
    const colCounts = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el.children.length < 2 || el.children.length > 12 || inShell(el)) continue;
      const kr = [...el.children].map((k) => k.getBoundingClientRect()).filter((r) => r.width >= 80 && r.height >= 40);
      if (kr.length < 2) continue;
      const sameRow = kr.filter((r) => Math.abs(r.top - kr[0].top) < 4);
      const ws = sameRow.map((r) => r.width);
      if (sameRow.length >= 2 && Math.max(...ws) / Math.min(...ws) < 1.3) colCounts.push(sameRow.length);
    }
    const bodyLh = [...text.values()].filter((t) => !t.heading && typeof t.lineHeight === 'number' && t.size >= 13 && t.size <= 22).sort((a, b) => b.chars - a.chars)[0];
    const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
    return {
      region: { top: top0, height: Math.round(H), screens: r1(screens), contentWidth: colW * CELL },
      coverage: { page: r1(colCovered / (colW * rows) * 100), firstFold: r1(covered(0, vh) * 100) },
      perScreen: { chars: Math.round(chars / screens), targets: r1(targets.length / screens), media: r1(media.length / screens) },
      firstFold: { chars: ffChars, targets: targets.filter((y) => y < vh).length },
      gaps: { median: med(gaps), p75: pct(gaps, 0.75), p90: pct(gaps, 0.9), count: gaps.length },
      bandPadding: { median: med(pads), count: pads.length },
      cardInset: { median: med(insets), count: insets.length },
      controls: { button: med(buttonsH), field: med(fieldsH) },
      rows: { median: med(rowsH), count: rowsH.length },
      columns: { mode: colCounts.length ? +Object.entries(colCounts.reduce((m, c) => ((m[c] = (m[c] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1])[0][0] : null },
      text: { charsPerLine: med(lines.map(([c, l]) => c / Math.max(1, l))), bodySize: bodyLh?.size ?? null, lineHeightRatio: bodyLh ? Math.round(bodyLh.lineHeight / bodyLh.size * 100) / 100 : null },
    };
  })();

  // keep only color variables whose value was seen on an element, or whose name says a status/role (keeps output small)
  const seen = new Set();
  for (const m of [text, controls, fields, surfaces, borders]) for (const e of m.values()) for (const k of ['color', 'bg', 'border', 'borderBottom']) if (e[k]) seen.add(e[k]);
  for (const [k, v] of Object.entries(colorVars)) if (!seen.has(v) && !/error|danger|negative|critical|destructive|success|positive|warn|attention|caution|info|notice|primary|brand|accent/i.test(k)) delete colorVars[k];

  const sb = getComputedStyle(document.body);
  return JSON.stringify({
    format: 'design-capture/1',
    url: location.href, title: document.title, lang: document.documentElement.lang || null,
    capturedAt: new Date().toISOString(), viewport: { width: vw, height: vh }, pageHeight: pageH,
    page: { htmlBg: hex(getComputedStyle(document.documentElement).backgroundColor), bodyBg: hex(sb.backgroundColor), bodyColor: hex(sb.color), bodyFont: family(sb.fontFamily), bodySize: px(sb.fontSize), colorScheme: rs.colorScheme || null },
    vars: { color: capVars(colorVars), other: Object.fromEntries(Object.entries(otherVars).slice(0, 40)), total: varEntries.length },
    fonts: { faces: fonts.slice(0, 40), sources: [...fontSources].slice(0, 20) },
    text: top(text, LIMITS.text, 'chars'),
    controls: top(controls, LIMITS.controls),
    fields: top(fields, LIMITS.fields),
    surfaces: top(surfaces, LIMITS.surfaces, 'area'),
    borders: top(borders, 20), radii: top(radii, 30), shadows: top(shadows, 10), spacing: top(spacing, 40), motion: top(motion, 10), containers: top(containers, 15),
    shell: { header: describe(header), navs, footer: describe(footer) },
    bands,
    density,
  });
})();
