// MyOrbitDrive marketing site behaviour. No third-party scripts, no tracking, no storage, no cookies.
// Animations are decorative. With reduced motion, or without JavaScript, the final frame is shown and nothing loops.
const CONFIG = {
  // Preview values; the owner sets the real addresses when the site is approved.
  appUrl: 'https://app.myorbitdrive.app/',
  downloadUrl: 'https://github.com/nisar87/OrbitDrive/releases/tag/desktop-dev',
};
const $ = (id) => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const ease = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
document.documentElement.classList.add('js');
document.querySelectorAll('[data-app]').forEach((a) => { a.href = CONFIG.appUrl; });
document.querySelectorAll('[data-dl]').forEach((a) => { a.href = CONFIG.downloadUrl; });
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, ...kids) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); kids.forEach((c) => e.append(c)); return e; }
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }
  kids.forEach((c) => e.append(c));
  return e;
}
const ico = (name) => svgEl('svg', { 'aria-hidden': 'true', focusable: 'false', viewBox: ['i-pc', 'i-phone', 'i-relay', 'i-browser'].includes(name) ? '0 0 48 48' : '0 0 24 24' }, svgEl('use', { href: '#' + name }));

// Runs a callback every frame while the element is on screen and the tab is visible. Time is paused while hidden.
function whileVisible(el, tick) {
  let on = false, raf = 0, last = 0, acc = 0;
  const loop = (now) => { if (!on) return; acc += last ? Math.min(now - last, 100) : 0; last = now; tick(acc / 1000); raf = requestAnimationFrame(loop); };
  const set = (v) => { if (v === on) return; on = v; last = 0; cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(loop); };
  let seen = false;
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; set(seen && !document.hidden); }).observe(el);
  document.addEventListener('visibilitychange', () => set(seen && !document.hidden));
}

// Theme: follows the system. The button switches for this visit only (nothing is stored).
const themeBtn = $('theme');
if (themeBtn) {
  const dark = () => (document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  const sync = () => { themeBtn.setAttribute('aria-pressed', String(dark())); themeBtn.setAttribute('aria-label', dark() ? 'Dark theme is on. Switch to light theme' : 'Light theme is on. Switch to dark theme'); };
  themeBtn.addEventListener('click', () => { document.documentElement.dataset.theme = dark() ? 'light' : 'dark'; sync(); });
  sync();
}

// Mobile menu
const mb = document.querySelector('.menu-btn'), nav = $('nav');
if (mb && nav) {
  mb.addEventListener('click', () => { const o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); mb.focus(); } });
}

// Tabs (arrow keys, Home, End)
const tabs = [...document.querySelectorAll('[role=tab]')];
function selectTab(t) {
  tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $(x.getAttribute('aria-controls')).hidden = !on; });
  t.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (k === undefined) return; e.preventDefault(); selectTab(tabs[(k + tabs.length) % tabs.length]);
  });
});

// Hero: a file lifts off the PC, travels the orbit line and opens as a preview on the phone. One loop is about 9.6 seconds.
// The page holds a wide drawing and a tall one (small screens); each is animated the same way.
(function hero() {
  const stage = $('stage');
  if (!stage || reduce) return;
  const T = 9.6;
  const parts = [...stage.querySelectorAll('svg')].map((svg) => {
    const paths = [...svg.querySelectorAll('.h-line')], grp = svg.querySelector('.h-linegrp'), fly = svg.querySelector('.h-flyer'), open = svg.querySelector('.h-open');
    return { path: paths[paths.length - 1], paths, grp, fly, open, len: paths[0].getTotalLength(), unit: parseFloat(fly.dataset.s), c: open.dataset.c, rings: [...svg.querySelectorAll('.h-ring')], glow: svg.querySelector('.h-glow'), ring0: parseFloat(svg.querySelector('.h-ring').getAttribute('r')) };
  });
  const frame = (time) => {
    const t = time % T;
    const p = clamp((t - 1) / 4.2), e = ease(p);
    const landing = smooth((t - 5.2) / 0.6), closing = smooth((t - 8.6) / 0.7);
    const o = smooth((t - 5.35) / 0.55) * (1 - closing);
    for (const { path, paths, grp, fly, open, len, unit, c, rings, glow, ring0 } of parts) {
      const a = path.getPointAtLength(len * e), b = path.getPointAtLength(Math.min(len, len * e + 2));
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      const scale = (1 + 1.5 * smooth(p / 0.12) - 1.7 * smooth((p - 0.88) / 0.12)) * (1 - 0.6 * landing) * unit;
      fly.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${(angle * 0.18).toFixed(1)}) scale(${scale.toFixed(3)})`);
      fly.style.opacity = t < 1 ? 0 : (smooth((t - 1) / 0.3) * (1 - landing)).toFixed(3);
      const dash = `${(len * e).toFixed(1)} ${len.toFixed(1)}`;
      for (const q of paths) q.setAttribute('stroke-dasharray', dash);
      grp.style.opacity = (p > 0.004 ? 1 - closing : 0).toFixed(3);
      open.style.opacity = o.toFixed(3);
      const pop = 0.9 + 0.1 * o + 0.03 * Math.sin(Math.PI * clamp((t - 5.3) / 0.9));
      open.setAttribute('transform', `translate(${c}) scale(${pop.toFixed(3)}) translate(${c.split(' ').map((n) => -n).join(' ')})`);
      // The landing: two rings leave the point where the file arrives and the phone's edge lights up once.
      rings.forEach((r, i) => { const u = clamp((t - 5.2 - i * 0.28) / 1.2); r.setAttribute('r', (ring0 + ease(u) * 190 * unit).toFixed(1)); r.style.opacity = (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3); });
      glow.style.opacity = (smooth((t - 5.2) / 0.25) * (1 - smooth((t - 6) / 1.1)) * 0.9).toFixed(3);
    }
  };
  frame(0);
  whileVisible(stage, frame);
})();

// How a file travels: draws itself when scrolled into view, then a small file passes along it now and then (only while visible).
(function travel() {
  const fig = $('travel-fig');
  if (!fig) return;
  if (reduce || !('IntersectionObserver' in window)) { fig.classList.add('in'); return; }
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { fig.classList.add('in'); io.disconnect(); setTimeout(startPackets, 3300); } }, { threshold: 0.35 });
  io.observe(fig);
  function startPackets() {
    const T = 6;
    let svg = null, legs = [], lens = [], pkt = null, cycle = -1;
    whileVisible(fig, (time) => {
      const k = Math.floor(time / T), t = time % T;
      if (k !== cycle) { cycle = k; svg = [...fig.querySelectorAll('svg')].find((s) => s.getBoundingClientRect().width > 0); legs = [...svg.querySelectorAll('path[pathLength]')]; lens = legs.map((l) => l.getTotalLength()); pkt = svg.querySelector('.t-pkt-g'); [...fig.querySelectorAll('.t-pkt-g')].forEach((g) => { if (g !== pkt) g.style.opacity = 0; }); }
      const leg = t < 1.6 ? 0 : t >= 2.2 && t < 3.8 ? 1 : -1;
      if (leg < 0) { pkt.style.opacity = 0; return; }
      const u = leg === 0 ? (t) / 1.6 : (t - 2.2) / 1.6, pt = legs[leg].getPointAtLength(lens[leg] * ease(clamp(u)));
      pkt.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      pkt.style.opacity = (smooth(u / 0.12) * (1 - smooth((u - 0.88) / 0.12))).toFixed(3);
    });
  }
})();

// Demo explorer. Sample data only; nothing is fetched, stored or sent. Pictures open as small web copies of the sample files; the PDF preview is a real screenshot shipped with the site.
(function demo() {
  const root = $('demo-app');
  if (!root) return;
  const D = (s) => new Date(s).getTime();
  const file = (name, kind, size, mod) => ({ name, kind, size, mod: D(mod) });
  const folder = (name, mod, children) => ({ name, kind: 'folder', mod: D(mod), children });
  const TREE = [
    folder('Documents', '2026-11-02', [
      folder('Invoices', '2026-10-14', [file('Invoice 1042.pdf', 'pdf', 131 * 1024, '2026-10-14'), file('Invoice 1043.pdf', 'pdf', 96 * 1024, '2026-10-28')]),
      file('Travel plan.pdf', 'pdf', 88 * 1024, '2026-11-02'), file('Meeting notes.txt', 'text', 1024 / 4, '2026-11-09'),
    ]),
    folder('Photos', '2026-09-21', [
      folder('Trip to the north', '2026-09-21', [file('Sunrise over the valley.jpg', 'image', Math.round(56.9 * 1024), '2026-09-20'), file('Lake at noon.jpg', 'image', 61 * 1024, '2026-09-20'), file('Camp at dusk.jpg', 'image', 58 * 1024, '2026-09-21')]),
      folder('Family', '2026-04-18', [file('Garden in spring.jpg', 'image', 64 * 1024, '2026-04-18')]),
    ]),
    folder('Projects', '2026-11-12', [file('Budget 2026.csv', 'sheet', 1024 / 2, '2026-11-12'), file('Ideas.md', 'text', 1024 / 8, '2026-10-30'), file('export.bin', 'bin', 2400000, '2026-08-05')]),
  ];
  const TYPE = { folder: 'File folder', image: 'JPEG image', pdf: 'PDF document', text: 'Text document', sheet: 'CSV file', bin: 'BIN file' };
  const ICON = { folder: 'i-folder', image: 'i-image', pdf: 'i-pdf', text: 'i-text', sheet: 'i-sheet', bin: 'i-file' };
  // The sample pictures are the demo files the screenshots were taken of (capture/make-demo-files.py, fixed seeds), as small web copies.
  const PIC = {
    'Sunrise over the valley.jpg': { key: 'sunrise', alt: 'Sample picture: a pale sun over dark green hills at sunrise' },
    'Lake at noon.jpg': { key: 'lake', alt: 'Sample picture: a white sun in a pale blue sky over teal hills' },
    'Camp at dusk.jpg': { key: 'camp', alt: 'Sample picture: a warm glow in a deep blue dusk sky over dark hills' },
    'Garden in spring.jpg': { key: 'garden', alt: 'Sample picture: a pale sun in a light sky over green hills' },
  };
  const SHOT = {
    'Invoice 1042.pdf': { src: 'assets/shots/desktop-08-preview-pdf.webp', alt: 'The app’s Preview window showing page 1 of the sample Invoice 1042 PDF', cap: 'A real screenshot of the app’s Preview window. Sample document; nothing is downloaded in this demo.' },
  };
  const TEXT = {
    'Meeting notes.txt': 'Sample notes.\n- Review the budget\n- Plan the trip\n',
    'Budget 2026.csv': 'Month,Income,Spending\nJan,3200,2100\nFeb,3200,1980\nMar,3250,2230\n',
    'Ideas.md': '# Ideas\n\nSample project notes.\n',
  };
  const fmtSize = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : b + ' B');
  const fmtDate = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  const st = { path: [1, 0], view: 'icons', key: 'name', dir: 1, filter: '', sel: null, prev: null };
  const here = () => st.path.reduce((n, i) => n.children[i], { children: TREE });
  const crumbNames = () => { const out = []; let n = { children: TREE }; for (const i of st.path) { n = n.children[i]; out.push(n.name); } return out; };

  // Fixed parts, built once
  const up = h('button', { type: 'button', class: 'd-btn', 'aria-label': 'Up one folder', onclick: () => { st.path.pop(); st.sel = null; refresh('main'); } }, ico('i-up'));
  const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Folder path' });
  const search = h('input', { type: 'search', placeholder: 'Filter this folder', 'aria-label': 'Filter files in this folder', oninput: (e) => { st.filter = e.target.value.trim().toLowerCase(); refresh(); } });
  const sort = h('select', { 'aria-label': 'Sort by', onchange: (e) => { st.key = e.target.value; refresh(); } },
    ...[['name', 'Name'], ['mod', 'Date modified'], ['type', 'Type'], ['size', 'Size']].map(([v, l]) => h('option', { value: v }, l)));
  const dirBtn = h('button', { type: 'button', class: 'd-btn', onclick: () => { st.dir *= -1; refresh(); } });
  const bList = h('button', { type: 'button', class: 'd-btn', 'aria-label': 'List view', onclick: () => { st.view = 'list'; refresh(); } }, ico('i-list'));
  const bGrid = h('button', { type: 'button', class: 'd-btn', 'aria-label': 'Icon view', onclick: () => { st.view = 'icons'; refresh(); } }, ico('i-grid'));
  const bar = h('div', { class: 'd-bar' }, up, crumbs, search, sort, dirBtn, h('div', { class: 'seg' }, bList, bGrid));
  const meta = h('div', { class: 'd-meta' }, h('span', {}, 'Demo PC (sample files)'), h('span', {}, 'Read-only'));
  const tree = h('nav', { class: 'd-tree', 'aria-label': 'Shared folders' });
  const main = h('div', { class: 'd-main' });
  const body = h('div', { class: 'd-body' }, tree, main);
  const status = h('div', { class: 'd-status', role: 'status' });
  const prevBox = h('div', { class: 'd-prev', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dp-title' });
  root.append(bar, meta, body, status, prevBox);

  function visibleItems() {
    let items = here().children.filter((c) => !st.filter || c.name.toLowerCase().includes(st.filter));
    const cmp = { name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), mod: (a, b) => a.mod - b.mod, type: (a, b) => TYPE[a.kind].localeCompare(TYPE[b.kind]) || a.name.localeCompare(b.name), size: (a, b) => (a.size || 0) - (b.size || 0) }[st.key];
    items = items.slice().sort((a, b) => (a.kind === 'folder') !== (b.kind === 'folder') ? (a.kind === 'folder' ? -1 : 1) : cmp(a, b) * st.dir);
    return items;
  }
  function activate(item) {
    if (item.kind === 'folder') { st.path.push(here().children.indexOf(item)); st.sel = null; st.filter = ''; search.value = ''; refresh('main'); return; }
    st.sel = item.name; showPreview(item); refresh();
  }
  function nameButton(item, cls) {
    return h('button', { type: 'button', class: cls, 'data-fk': 'item:' + item.name, onclick: () => activate(item) }, ico(ICON[item.kind]), h('span', {}, item.name));
  }
  function renderMain(items) {
    if (!items.length) { main.replaceChildren(h('p', { class: 'd-empty' }, st.filter ? 'No files here match your filter.' : 'This folder is empty.')); return; }
    if (st.view === 'icons') {
      main.replaceChildren(h('div', { class: 'd-grid' }, ...items.map((i) => { const pic = PIC[i.name]; const b = h('button', { type: 'button', class: 'd-tile' + (pic ? ' pic' : '') + (st.sel === i.name ? ' sel' : ''), 'data-fk': 'item:' + i.name, onclick: () => activate(i) }, pic ? h('img', { class: 'thumb', src: `assets/pics/${pic.key}-360.webp`, alt: '', width: '360', height: '240' }) : ico(ICON[i.kind]), h('span', {}, i.name)); return b; })));
      return;
    }
    const arrow = (k) => (st.key === k ? h('span', { 'aria-hidden': 'true' }, st.dir > 0 ? '↑' : '↓') : '');
    const th = (k, l) => h('th', { scope: 'col', 'aria-sort': st.key === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none' }, h('button', { type: 'button', 'data-fk': 'col:' + k, onclick: () => { if (st.key === k) st.dir *= -1; else { st.key = k; st.dir = 1; } refresh(); } }, l, arrow(k)));
    const rows = items.map((i) => h('tr', { class: st.sel === i.name ? 'sel' : '' }, h('td', { class: 'n' }, nameButton(i, 'd-name')), h('td', {}, fmtDate(i.mod)), h('td', {}, TYPE[i.kind]), h('td', {}, i.kind === 'folder' ? '' : fmtSize(i.size))));
    main.replaceChildren(h('table', { class: 'd-list' }, h('thead', {}, h('tr', {}, th('name', 'Name'), th('mod', 'Date modified'), th('type', 'Type'), th('size', 'Size'))), h('tbody', {}, ...rows)));
  }
  function refresh(focusFirst) {
    const fk = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fk : null;
    const names = crumbNames(), items = visibleItems();
    up.disabled = st.path.length === 0;
    crumbs.replaceChildren(...[['Demo PC', -1], ...names.map((n, i) => [n, i])].flatMap(([n, i], k, all) => {
      const last = k === all.length - 1;
      const b = h('button', { type: 'button', 'aria-current': last ? 'true' : false, onclick: () => { if (!last) { st.path = st.path.slice(0, i + 1); st.sel = null; refresh('main'); } } }, n);
      return last ? [b] : [b, h('span', { class: 'sep', 'aria-hidden': 'true' }, '›')];
    }));
    tree.replaceChildren(h('h3', {}, 'Demo PC'), ...TREE.map((f, i) => h('button', { type: 'button', 'aria-current': st.path[0] === i ? 'true' : false, onclick: () => { st.path = [i]; st.sel = null; refresh('main'); } }, ico('i-folder'), f.name)));
    sort.value = st.key;
    dirBtn.setAttribute('aria-label', st.dir > 0 ? 'Sort ascending. Switch to descending' : 'Sort descending. Switch to ascending');
    dirBtn.replaceChildren(ico('i-up')); dirBtn.firstChild.style.transform = st.dir > 0 ? '' : 'rotate(180deg)';
    bList.setAttribute('aria-pressed', String(st.view === 'list')); bGrid.setAttribute('aria-pressed', String(st.view === 'icons'));
    renderMain(items);
    status.textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'}${st.filter ? ' matching' : ''}`;
    if (focusFirst === 'main') { const f = main.querySelector('[data-fk]'); if (f) f.focus(); }
    else if (fk) { const f = main.querySelector(`[data-fk="${CSS.escape(fk)}"]`); if (f) f.focus(); }
  }

  let opener = null;
  function showPreview(item) {
    opener = document.activeElement;
    const shot = SHOT[item.kind === 'folder' ? '' : item.name];
    let content;
    const pic = PIC[item.name];
    if (pic) content = h('img', { class: 'pic', src: `assets/pics/${pic.key}-1000.webp`, alt: pic.alt, width: '1000', height: '667' });
    else if (shot) content = h('img', { src: shot.src, alt: shot.alt, width: '1600', height: '1000' });
    else if (TEXT[item.name]) content = h('pre', {}, TEXT[item.name]);
    else content = h('p', { class: 'msg' }, item.kind === 'pdf' ? 'This demo has no preview for this document. Open Invoice 1042.pdf to see one.' : 'No preview for this file type. In the app you would download the original.');
    const cap = pic ? 'Sample picture, shown at preview size. Nothing is downloaded in this demo.' : shot ? shot.cap : TEXT[item.name] ? 'Sample file contents. Nothing is downloaded in this demo.' : 'Sample file.';
    prevBox.replaceChildren(
      h('header', {}, h('button', { type: 'button', class: 'd-btn', 'data-close': '', onclick: closePreview }, ico('i-close'), h('span', { class: 'vh' }, 'Close preview')), h('strong', { id: 'dp-title' }, item.name), h('span', { class: 'muted' }, fmtSize(item.size))),
      h('div', { class: 'pv' }, content), h('div', { class: 'cap' }, cap));
    prevBox.hidden = false; bar.inert = true; body.inert = true;
    prevBox.querySelector('[data-close]').focus();
  }
  function closePreview() {
    prevBox.hidden = true; bar.inert = false; body.inert = false;
    const f = main.querySelector(`[data-fk="${CSS.escape('item:' + st.sel)}"]`);
    const target = f || opener; if (target) target.focus();
  }
  prevBox.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePreview(); } });
  refresh();
})();

// Pairing simulation (illustrative only; connects to nothing). Approving shows the same orbit link as the web app does when pairing succeeds.
(function pairing() {
  const btn = $('simbtn'), ok = $('simok'), code = $('simcode'), msg = $('simmsg'), link = $('simlink');
  if (!btn) return;
  let timer;
  btn.addEventListener('click', () => {
    clearInterval(timer); link.classList.remove('on'); link.replaceChildren();
    code.textContent = String(Math.floor(Math.random() * 900000) + 100000);
    ok.disabled = false;
    let left = 120;
    const tick = () => { msg.textContent = left > 0 ? `Demo code. In the real app it expires in two minutes and you must also approve it on the PC. ${left}s left.` : 'Expired. Real codes expire after two minutes.'; if (left <= 0) { clearInterval(timer); ok.disabled = true; } left--; };
    tick(); timer = setInterval(tick, reduce ? 10000 : 1000);
  });
  ok.addEventListener('click', () => {
    clearInterval(timer); ok.disabled = true;
    msg.textContent = 'Approved on the PC (demo). In the real app you approve on the PC, and only the folders you ticked are shared.';
    const d = 'M42 40C58 8 92 8 108 40';
    const dot = svgEl('circle', { r: '4.5', class: 'inkfill', opacity: reduce ? '0' : '1' });
    link.replaceChildren(svgEl('use', { href: '#i-pc', x: '0', y: '16', width: '44', height: '44' }), svgEl('use', { href: '#i-phone', x: '106', y: '16', width: '44', height: '44' }), svgEl('path', { d, class: 'orbit', fill: 'none', 'stroke-width': '2.5' }), dot);
    link.classList.add('on');
    if (!reduce) {
      const mo = svgEl('animateMotion', { dur: '1.4s', begin: 'indefinite', fill: 'freeze', path: d, calcMode: 'spline', keyTimes: '0;1', keyPoints: '0;1', keySplines: '.5 0 .2 1' });
      const fade = svgEl('animate', { attributeName: 'opacity', values: '1;1;0', keyTimes: '0;.85;1', dur: '1.4s', begin: 'indefinite', fill: 'freeze' });
      dot.append(mo, fade); mo.beginElement(); fade.beginElement();
    }
  });
})();

// Gallery with filter and enlargement
(function gallery() {
  const gal = $('gal');
  if (!gal) return;
  const SHOTS = [
    ['desktop-04-pc-online', 'desktop', 'The PC shows online with its approved folder', 'Browser'],
    ['desktop-05-explorer', 'desktop', 'Browsing the approved folder', 'Browser'],
    ['desktop-06-photos', 'desktop', 'A folder of pictures', 'Browser'],
    ['desktop-07-preview-image', 'desktop', 'A picture opened in Preview', 'Browser'],
    ['desktop-08-preview-pdf', 'desktop', 'A PDF opened in Preview', 'Browser'],
    ['desktop-09-icons', 'desktop', 'Icon view', 'Browser'],
    ['desktop-10-transfers', 'desktop', 'Transfers say what the app can and cannot see', 'Browser'],
    ['desktop-13-inbox', 'desktop', 'A file offered from the PC waits in the Inbox', 'Browser'],
    ['desktop-11-dark', 'desktop', 'Dark theme', 'Browser'],
    ['phone-05-explorer', 'phone', 'Folder list on a phone-sized screen', 'Phone-sized'],
    ['phone-07-preview-image', 'phone', 'Picture preview on a phone-sized screen', 'Phone-sized'],
    ['phone-10-transfers', 'phone', 'Transfers on a phone-sized screen', 'Phone-sized'],
    ['phone-13-inbox', 'phone', 'The Inbox on a phone-sized screen', 'Phone-sized'],
    ['phone-11-dark', 'phone', 'Dark theme on a phone-sized screen', 'Phone-sized'],
  ];
  const WIN = [['win-home', 'The Windows app home'], ['win-devices', 'Paired devices, removable at any time'], ['win-pair', 'Pairing with a QR code'], ['win-dark', 'The Windows app in dark theme']];
  const entries = [
    ...SHOTS.map(([f, k, c, l]) => ({ src: `assets/shots/${f}.webp`, kind: k, cap: c, label: l, w: k === 'phone' ? 600 : 1600, h: k === 'phone' ? 1300 : 1000 })),
    ...WIN.map(([f, c]) => ({ src: `assets/win/${f}.webp`, kind: 'windows', cap: c, label: 'Windows app', w: 980, h: 680 })),
  ];
  const lb = $('lb');
  entries.forEach((e) => {
    const b = h('button', { type: 'button', class: e.kind === 'phone' ? 'phone' : '', 'data-kind': e.kind });
    const alt = `${e.cap} (${e.label})`;
    b.append(h('img', { loading: 'lazy', alt: '', src: e.src, width: e.w, height: e.h }), h('span', {}, alt)); b.setAttribute('aria-label', `Enlarge: ${alt}`);
    b.addEventListener('click', () => { $('lbbox').replaceChildren(h('img', { src: e.src, alt, width: e.w, height: e.h })); $('lbcap').textContent = alt; lb.showModal(); });
    gal.append(b);
  });
  document.querySelectorAll('.filters button').forEach((fb) => fb.addEventListener('click', () => {
    document.querySelectorAll('.filters button').forEach((x) => x.setAttribute('aria-pressed', String(x === fb)));
    gal.querySelectorAll('button').forEach((b) => { b.hidden = fb.dataset.f !== 'all' && b.dataset.kind !== fb.dataset.f; });
  }));
  $('lbx').addEventListener('click', () => lb.close());
  lb.addEventListener('close', () => $('lbbox').replaceChildren());
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
})();
