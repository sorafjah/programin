// 画面
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = o => JSON.parse(JSON.stringify(o));
let toastT; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

// ---------- ほぞん（この端末のブラウザの中） ----------
const mem = new Map(); let dbp;
function db() {
  return dbp ||= new Promise(r => { try { const q = indexedDB.open('tsukutte', 1); q.onupgradeneeded = () => q.result.createObjectStore('works', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = () => r(null); setTimeout(() => r(null), 3000); } catch { r(null); } });
}
async function store(mode, f) {
  const d = await db(); if (!d) return undefined;
  return new Promise(r => { try { const tx = d.transaction('works', mode), q = f(tx.objectStore('works')); tx.oncomplete = () => r({ v: q.result }); tx.onerror = tx.onabort = () => r(undefined); } catch { r(undefined); } });
}
let warned = false;
async function saveWork(w) { mem.set(w.id, w); if (!await store('readwrite', s => s.put(w)) && !warned) { warned = true; toast('ほぞん できていません。このまま とじると きえます'); } }
async function listWorks() { const r = await store('readonly', s => s.getAll()); const m = new Map((r?.v || []).map(w => [w.id, w])); for (const [k, v] of mem) m.set(k, v); return [...m.values()].sort((a, b) => b.at - a.at); }
async function delWork(id) { mem.delete(id); await store('readwrite', s => s.delete(id)); }

// ---------- 状態 ----------
let work = null, pi = 0, sel = null, undo = [], redo = [], saveT, trace = null, tryRun = null;
const pg = () => work.pages[pi], cur = () => pg().things.find(t => t.id === sel);
const snap = () => JSON.stringify({ pages: work.pages, nav: work.nav, name: work.name });
let dirty = false;
function touchWork() {
  dirty = true;  work.at = Date.now(); clearTimeout(saveT); saveT = setTimeout(flush, 500);
}
function flush() {
  clearTimeout(saveT); saveT = null; if (!work || !dirty) return; dirty = false;
  const c = document.createElement('canvas'); drawPage(fit2(c, 400), work.pages[0]); try { work.thumb = c.toDataURL('image/jpeg', .8); } catch { }
  return saveWork(clone(work));
}
const fit2 = (c, w) => { c.width = w; c.height = w * H / W; const x = c.getContext('2d'); x.scale(w / W, w / W); return x; };
function mark() { undo.push(snap()); if (undo.length > 60) undo.shift(); redo = []; }
function edit(f) { mark(); f(); touchWork(); draw(); }
function goBack(from, to) { if (!from.length) return; to.push(snap()); Object.assign(work, JSON.parse(from.pop())); pi = Math.min(pi, work.pages.length - 1); if (!cur()) sel = null; touchWork(); draw(); }
addEventListener('pagehide', () => { if (saveT) flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) flush(); });

// ---------- はじめの画面 ----------
const g = (x, y, k, n) => `<g transform="translate(${x} ${y}) scale(${k})">${STAMPS[n].svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
const HOW = () => `<div class="how">
<div><svg viewBox="0 0 300 180" aria-hidden="true"><rect x="6" y="6" width="288" height="168" rx="14" fill="#aee3fa"/><path d="M6 130h288v30a14 14 0 0 1-14 14H20a14 14 0 0 1-14-14z" fill="#8fd16f"/>${g(100, 40, .55, 'hiyoko')}<circle cx="238" cy="48" r="24" fill="#127a53"/><path d="M238 36v24M226 48h24" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg><p>1. えを おく</p></div>
<div><svg viewBox="0 0 300 180" aria-hidden="true"><path d="M46 44a26 26 0 0 1 26-26h156a26 26 0 0 1 26 26v28H46z" fill="#ffb27a"/><text x="150" y="54" font-size="26" font-weight="700" text-anchor="middle" fill="${INK}">さわったら</text><path d="M138 82h24l-12 16z" fill="${INK}"/><rect x="46" y="106" width="208" height="56" rx="12" fill="#bfe0ff"/><text x="150" y="143" font-size="26" font-weight="700" text-anchor="middle" fill="${INK}">ジャンプする</text></svg><p>2. カードを つける</p></div>
<div><svg viewBox="0 0 300 180" aria-hidden="true"><rect x="6" y="6" width="288" height="168" rx="14" fill="#aee3fa"/><path d="M6 130h288v30a14 14 0 0 1-14 14H20a14 14 0 0 1-14-14z" fill="#8fd16f"/>${g(100, 14, .5, 'hiyoko')}<path d="M80 126c0-40 10-60 24-74M220 126c0-40-10-60-24-74" stroke="${INK}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round" fill="none"/><path d="M128 134l50 22-50 22z" transform="translate(0 -10)" fill="#127a53" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg><p>3. ▶で うごかす</p></div></div>`;
const SNAMES = { ehon: 'えほん', quiz: 'クイズ', catch: 'ゲーム' };
async function home() {
  if (work) { await flush(); work = null; } sel = null; trace = null;
  const ws = await listWorks();
  app.innerHTML = `<main class="home"><header><h1>プログラみん</h1></header>${HOW()}
  <h2>つくる</h2><div class="works"><div class="work"><button data-a="new"><div class="new">${ic('plus', 72)}</div><span>あたらしく つくる</span></button></div>
  ${Object.keys(SNAMES).map(k => `<div class="work"><button data-a="sample" data-k="${k}"><canvas data-s="${k}"></canvas><span>みほん：${SNAMES[k]}</span></button></div>`).join('')}</div>
  ${ws.length ? `<h2>じぶんの さくひん</h2><div class="works">${ws.map(w => `<div class="work"><button data-a="open" data-id="${esc(w.id)}"><img alt="" src="${esc(w.thumb || '')}"><span>${esc(w.name)}</span></button><button class="b sq dots" data-a="wmenu" data-id="${esc(w.id)}" aria-label="${esc(w.name)}の メニュー">${ic('dots')}</button></div>`).join('')}</div>` : ''}
  <p class="note">さくひんは、いま つかっている きかいの なかだけに ほぞんします。しゃしんも こえも そとには おくりません。</p></main>`;
  scrollTo(0, 0);
  for (const c of app.querySelectorAll('canvas[data-s]')) { const p = SAMPLES[c.dataset.s]().pages[0]; await loadAll([p.bg, ...p.things.map(t => t.img)]); if (c.isConnected) drawPage(fit2(c, 440), p); }
}
async function open(w, p = 0) {
  dirty = false; work = clone(w); work.imgs ||= {}; imgs = work.imgs; voices = work.voices ||= {}; vbuf.clear();
  const used = JSON.stringify(work.pages); for (const k in imgs) if (!used.includes(k)) delete imgs[k]; // もう使っていない絵は すてる
  pi = Math.min(p, work.pages.length - 1); sel = null; undo = []; redo = [];
  await loadAll(work.pages.flatMap(p => [p.bg, ...p.things.flatMap(t => [t.img, ...t.rules.flatMap(r => r.d.map(d => d.im !== 'self' && d.im))])])); layout(); draw();
}
const newPage = () => ({ bg: 'sc:shiro', time: 0, things: [] });

// ---------- つくる画面 ----------
function layout() {
  app.innerHTML = `<div class="ed"><div class="bar"><button class="b" data-a="home" aria-label="はじめの がめんへ">${ic('home')}</button><button class="nm" data-a="rename"></button>
  <button class="b" data-a="undo" aria-label="もどす">${ic('undo')}<span>もどす</span></button><button class="b sq" data-a="redo" aria-label="やりなおす">${ic('redo')}</button><button class="b go play" data-a="play">${ic('play', 28)}<span>うごかす</span></button></div>
  <div class="left"><div class="add"><button class="b" data-a="stamp">${ic('stamp')}スタンプ</button><button class="b" data-a="paint">${ic('pen')}かく</button><button class="b" data-a="photo">${ic('photo')}しゃしん</button><button class="b" data-a="text">${ic('text')}もじ</button><button class="b" data-a="bg">${ic('bg')}はいけい</button></div>
  <div class="stbox"><canvas id="stage" aria-label="ぶたい"></canvas></div><div class="pages"></div></div><div class="right"></div></div>`;
  bindStage($('#stage'));
}
const HS = 26; // すみの まる
function paintStage() {
  const cv = $('#stage'); if (!cv || !work) return;
  const box = cv.parentElement, port = getComputedStyle(box).flexGrow === '0';
  const w = port ? Math.min(box.clientWidth - 8, innerHeight * .42 * W / H) : Math.min(box.clientWidth - 8, (box.clientHeight - 8) * W / H);
  if (w < 20) return; cv.style.width = w + 'px'; cv.style.height = w * H / W + 'px';
  const c = fit(cv, w);
  if (tryRun) return tryRun.draw(c);
  drawPage(c, pg());
  const t = cur(); if (!t) return;
  const [tw, th] = sizeOf(t);
  c.save(); c.strokeStyle = '#fff'; c.lineWidth = 9; c.strokeRect(t.x - tw / 2 - 8, t.y - th / 2 - 8, tw + 16, th + 16); c.strokeStyle = '#3b62c4'; c.lineWidth = 5; c.setLineDash([16, 10]); c.strokeRect(t.x - tw / 2 - 8, t.y - th / 2 - 8, tw + 16, th + 16);
  const paths = t.rules.flatMap(r => r.d).filter(d => d.c === 'path' && d.path).map(d => d.path); if (trace?.pts) paths.push(trace.pts);
  for (const p of paths) for (const [col, lw] of [['#fff', 14], ['#d7433b', 8]]) { c.setLineDash([2, 18]); c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); p.forEach(q => c.lineTo(t.x + q[0], t.y + q[1])); c.stroke(); }
  c.setLineDash([]);
  if (!trace) { const [hx, hy] = handle(t); c.fillStyle = '#3b62c4'; c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(hx, hy, HS, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(hx - 9, hy - 9); c.lineTo(hx + 9, hy + 9); c.moveTo(hx + 9, hy - 1); c.lineTo(hx + 9, hy + 9); c.lineTo(hx - 1, hy + 9); c.moveTo(hx - 9, hy + 1); c.lineTo(hx - 9, hy - 9); c.lineTo(hx + 1, hy - 9); c.lineWidth = 4; c.stroke(); }
  c.restore();
}
const handle = t => { const [w, h] = sizeOf(t); return [Math.min(W - HS, t.x + w / 2 + 8), Math.min(H - HS, t.y + h / 2 + 8)]; };
let sq = false; onImg = () => { if (sq) return; sq = true; requestAnimationFrame(() => { sq = false; if (work && $('#stage')) { paintStage(); strips(); } }); };
addEventListener('resize', () => paintStage());

function bindStage(cv) {
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  let d = null;
  cv.onpointerdown = e => {
    e.preventDefault(); if (d || tryRun) return; const [x, y] = at(e); try { cv.setPointerCapture(e.pointerId); } catch { }
    if (trace) { const t = cur(); trace.o = [x, y]; trace.pts = [[0, 0]]; d = { id: e.pointerId, m: 'trace' }; return; }
    const s = cur();
    if (s) { const [hx, hy] = handle(s); if (Math.hypot(x - hx, y - hy) < HS * 1.8) { d = { id: e.pointerId, m: 'size', t: s, s0: s.s, d0: Math.max(20, Math.hypot(x - s.x, y - s.y)), before: snap() }; return; } }
    const inside = t => { const [w, h] = sizeOf(t); return Math.abs(x - t.x) < w / 2 + 8 && Math.abs(y - t.y) < h / 2 + 8; };
    const hit = [...pg().things].reverse().find(inside);
    if ((hit?.id || null) !== sel) { sel = hit?.id || null; draw(); $('.right').scrollTop = 0; }
    if (hit) d = { id: e.pointerId, m: 'move', t: hit, dx: hit.x - x, dy: hit.y - y, x0: x, y0: y, before: snap() };
  };
  cv.onpointermove = e => {
    if (!d || e.pointerId !== d.id) return; const [x, y] = at(e);
    if (d.m === 'trace') { const l = trace.pts.at(-1), p = [x - trace.o[0], y - trace.o[1]]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 8) trace.pts.push(p.map(Math.round)); }
    if (d.m === 'move') { if (!d.on && Math.hypot(x - d.x0, y - d.y0) < 8) return; d.on = 1; d.t.x = Math.round(Math.min(W, Math.max(0, x + d.dx))); d.t.y = Math.round(Math.min(H, Math.max(0, y + d.dy))); }
    if (d.m === 'size') { d.on = 1; const mx = d.t.k === 'text' ? 200 : 1000; d.t.s = Math.round(Math.min(mx, Math.max(30, d.s0 * Math.hypot(x - d.t.x, y - d.t.y) / d.d0))); }
    paintStage();
  };
  cv.onpointerup = cv.onpointercancel = e => {
    if (!d || e.pointerId !== d.id) return; const q = d; d = null;
    if (q.m === 'trace') { const p = trace.pts, tr = trace; if (p.length < 4) { trace.pts = null; toast('ゆびを はなさずに、すーっと なぞってね'); return paintStage(); } trace = null; return edit(() => { tr.d.path = p; }); }
    if (q.on) { undo.push(q.before); redo = []; touchWork(); draw(); }
  };
}
function strips() { document.querySelectorAll('.pages canvas').forEach((c, i) => work.pages[i] && drawPage(fit2(c, 184), work.pages[i])); }
const thumbOf = t => { if (t.k === 'text') return `<span class="ic">${ic('text', 30)}</span>`; return `<img alt="" src="${esc(srcOf(t.img))}">`; };

function chip(a, k, ri, di) {
  const v = a[k]; let label, need = '';
  if (k === 'who') { const t = pg().things.find(t => t.id === v); label = v === '*' ? 'なにか' : t ? thumbOf(t) + esc(t.name) : 'えらんでね'; if (v !== '*' && !t) need = ' need'; }
  else if (k === 'text') label = '「' + esc(v) + '」';
  else if (k === 'path') { label = v ? 'なぞった みち' : 'ここを おして みちを なぞる'; if (!v) need = ' need'; }
  else if (k === 'im') { label = v === 'self' ? 'もとの すがた' : v ? `<img alt="${esc(STAMPS[v.slice(3)]?.name || 'じぶんの え')}" src="${esc(srcOf(v))}">` : 'ここを おして えを えらぶ'; if (!v) need = ' need'; }
  else if (k === 'vo') { label = voices[v] ? voices[v].name : 'ここを おして ろくおん'; if (!voices[v]) need = ' need'; }
  else if (k === 'pg') { label = v === 'next' ? 'つぎの ページ' : v === 'prev' ? 'まえの ページ' : work.pages[v] ? `${+v + 1} ページ` : 'えらんでね'; if (v !== 'next' && v !== 'prev' && !work.pages[v]) need = ' need'; }
  else label = OPT[k][v];
  return `<button class="chip${need}" data-a="arg" data-k="${k}" data-r="${ri}" data-d="${di}">${label}</button>`;
}
const sentence = (def, a, ri, di) => def.t.split(/(\{\w+\})/).map(s => s.trim()).filter(Boolean).map(s => s[0] === '{' ? chip(a, s.slice(1, -1), ri, di) : `<span>${s}</span>`).join('');
function ruleHtml(r, ri) {
  return `<section class="rule"><div class="card when">${ic(r.w.c, 28)}<p>${sentence(WHENS[r.w.c], r.w, ri, -1)}</p><button class="more" data-a="rmenu" data-r="${ri}" aria-label="この めいれいの メニュー">${ic('dots')}</button></div>
  ${r.d.map((d, di) => `<div class="card">${ic(d.c, 28)}<p>${sentence(DOS[d.c], d, ri, di)}</p><button class="more" data-a="dmenu" data-r="${ri}" data-d="${di}" aria-label="この カードの メニュー">${ic('dots')}</button></div>`).join('')}
  <div class="rfoot"><button class="b" data-a="addd" data-r="${ri}" style="background:var(--do)">${ic('plus')}どうする？</button>${r.d.length ? `<button class="b" data-a="try" data-r="${ri}">${ic('play', 20)}ためす</button>` : ''}</div></section>`;
}
function draw() {
  if (!$('.ed')) return;
  $('.nm').textContent = work.name; $('[data-a=undo]').disabled = !undo.length; $('[data-a=redo]').disabled = !redo.length;
  const pl = $('.pages'), sx = pl.scrollLeft;
  pl.innerHTML = work.pages.map((p, i) => `<button class="pg${i === pi ? ' on' : ''}" data-a="page" data-i="${i}" aria-label="${i + 1}ページ"><canvas></canvas><b>${i + 1}</b></button>`).join('') + (work.pages.length < 12 ? `<button class="b sq" data-a="addpage" aria-label="ページを ふやす">${ic('plus')}</button>` : '') + `<button class="b sq" data-a="pmenu" aria-label="ページの メニュー">${ic('dots')}</button>`;
  pl.scrollLeft = sx; strips();
  const t = cur(), R = $('.right');
  if (t) R.innerHTML = `<div class="tinfo">${thumbOf(t)}<h2>${esc(t.name)}</h2><button class="b sq" data-a="unsel" aria-label="とじる">${ic('x')}</button></div>
    <div class="tools"><button data-a="${t.k === 'text' ? 'retext' : 'repaint'}">${ic('pen')}${t.k === 'text' ? 'なおす' : 'かきたす'}</button><button data-a="tname">${ic('text')}なまえ</button><button data-a="dup">${ic('copy')}ふやす</button><button data-a="front">${ic('front')}まえに</button><button data-a="del">${ic('trash')}けす</button></div>
    ${t.rules.map(ruleHtml).join('')}<button class="b addrule" data-a="addr">${ic('plus')}いつ？</button>`;
  else R.innerHTML = `<div class="hint"><svg width="120" height="120" viewBox="0 0 200 200">${g(0, 0, 1, 'hiyoko')}</svg><p>${pg().things.length ? 'うごかしたい えを<br>おして えらんでね' : '「スタンプ」や「かく」で<br>えを おいてね'}</p></div>
    <div class="set"><h2>この ページの じかん</h2><div class="seg">${[[0, 'なし'], [10, '10びょう'], [20, '20びょう'], [30, '30びょう'], [60, '60びょう']].map(([v, n]) => `<button data-a="time" data-v="${v}" class="${pg().time === v ? 'on' : ''}">${n}</button>`).join('')}</div>
    <h2>ページを めくる やじるし</h2><div class="seg"><button data-a="nav" data-v="1" class="${work.nav ? 'on' : ''}">だす</button><button data-a="nav" data-v="" class="${work.nav ? '' : 'on'}">ださない</button></div></div>`;
  paintStage();
}

// ---------- まど ----------
function sheet(title, html, on) {
  const el = document.createElement('div'); el.className = 'shade';
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${title}</h2><button class="b sq" data-x aria-label="とじる">${ic('x')}</button></header><div>${html}</div></div>`;
  const close = () => el.remove();
  el.onclick = e => { if (e.target === el || e.target.closest('[data-x]')) return close(); const b = e.target.closest('button'); if (b && on(b.dataset, el) !== false) close(); };
  document.body.append(el); return el;
}
function menu(title, items) { sheet(title, `<div class="pick">${items.filter(Boolean).map(([i, n, , off], k) => `<button data-i="${k}" ${off ? 'disabled style="opacity:.35"' : ''}>${ic(i, 28)}${n}</button>`).join('')}</div>`, d => { items.filter(Boolean)[d.i]?.[2](); }); }
function ask(title, val, ph, f, max = 40) {
  const el = sheet(title, `<textarea id="ask" rows="2" maxlength="${max}">${esc(val)}</textarea>${ph ? `<div class="seg" style="margin-top:12px">${PHRASES.map(p => `<button data-p="${p}">${p}</button>`).join('')}</div>` : ''}<div class="acts"><button class="b go" data-ok>${ic('ok')}けってい</button></div>`, (d, el) => {
    const i = $('#ask', el); if (d.p) { i.value = d.p; return false; }
    const v = i.value.trim(); if (!v) { toast('もじを いれてね'); return false; } f(v);
  });
  if (!ph) $('#ask', el).focus();
}
let moreCards = false; try { moreCards = localStorage.getItem('tsukutte.more') === '1'; } catch { }
function pickCard(kind, f) {
  const defs = kind === 'w' ? WHENS : DOS;
  const html = () => `<div class="pick ${kind}">${Object.entries(defs).filter(([, d]) => moreCards || d.basic).map(([k, d]) => `<button data-c="${k}">${ic(k, 32)}${d.short || (k === 'hit' ? 'ぶつかったら' : k === 'scoreis' ? 'てんが たまったら' : d.t)}</button>`).join('')}</div><button class="b morebtn" data-more="1">${moreCards ? 'カードを すくなく する' : ic('plus') + 'もっと カードを だす'}</button>`;
  sheet(kind === 'w' ? 'いつ うごく？' : 'どうする？', html(), (d, el) => {
    if (d.more) { moreCards = !moreCards; try { localStorage.setItem('tsukutte.more', moreCards ? '1' : '0'); } catch { } el.querySelector('.sheet>div').innerHTML = html(); return false; }
    f({ c: d.c, ...clone(defs[d.c].def || {}) });
  });
}
function editArg(d) {
  const r = cur().rules[d.r], a = d.d < 0 ? r.w : r.d[d.d], k = d.k, set = v => edit(() => { a[k] = v; });
  if (k === 'path') return startTrace(a);
  if (k === 'vo') return pickVoice(a, set);
  if (k === 'im') return pickImage(a, set);
  if (k === 'text') return ask('なんて いう？', a.text, true, set);
  if (k === 'who') { const o = pg().things.filter(t => t.id !== sel); return sheet('なにに ぶつかる？', `<div class="grid"><button data-v="*" class="${a.who === '*' ? 'on' : ''}">${ic('stamp', 60)}なにか</button>${o.map(t => `<button data-v="${t.id}" class="${a.who === t.id ? 'on' : ''}">${thumbOf(t)}${esc(t.name)}</button>`).join('')}</div>`, x => set(x.v)); }
  if (k === 'pg') return sheet('どの ページへ いく？', `<div class="grid"><button data-v="next">${ic('right', 40)}つぎの ページ</button><button data-v="prev">${ic('left', 40)}まえの ページ</button>${work.pages.map((p, i) => `<button data-v="${i}">${ic('page', 40)}${i + 1} ページ</button>`).join('')}</div>`, x => set(x.v));
  const icon = { dir: { r: 'move', l: 'left', u: 'up', d: 'down' } }[k];
  const el = sheet('えらんでね', `<div class="pick">${Object.entries(OPT[k]).sort((p, q) => k === 'n' || k === 'sec' ? p[0] - q[0] : 0).map(([v, n]) => `<button data-v="${v}" class="${String(a[k]) === v ? 'on' : ''}">${icon ? ic(icon[v], 28) : k === 'snd' ? ic('sound', 28) : ''}${n}</button>`).join('')}</div>${k === 'snd' ? '<div class="acts"><button class="b go" data-ok="1">けってい</button></div>' : ''}`, x => {
    if (k !== 'snd') return set(x.v);
    if (x.ok) return; play(x.v); set(x.v); el.querySelectorAll('.pick button').forEach(b => b.classList.toggle('on', b.dataset.v === x.v)); return false;
  });
}
function pickImage(a, set) {
  const t = cur(), put = async u => { const k = uid('i'); imgs[k] = u; await loadAll([k]); set(k); };
  const mine = Object.keys(imgs).filter(k => k !== t.img && JSON.stringify(work.pages).includes(k) && !work.pages.some(p => p.bg === k));
  const b = (k, src, n) => `<button data-v="${esc(k)}" class="${a.im === k ? 'on' : ''}"><img alt="" src="${esc(src)}">${n}</button>`;
  sheet('なにに へんしんする？', `<div class="pick two">${t.k === 'text' ? '' : `<button data-m="edit">${ic('pen', 28)}この えを かきかえる</button>`}<button data-m="new">${ic('plus', 28)}あたらしく かく</button><button data-m="photo">${ic('photo', 28)}しゃしん</button><button data-v="self" class="${a.im === 'self' ? 'on' : ''}">${ic('undo', 28)}もとの すがた</button></div>
  <div class="grid">${mine.map(k => b(k, srcOf(k), 'じぶんの え')).join('')}${Object.entries(STAMPS).filter(([k]) => 'st:' + k !== t.img).map(([k, s]) => b('st:' + k, svgUrl(s.svg), s.name)).join('')}</div>`, d => {
    if (d.m === 'photo') return void openPhoto('thing', put);
    if (d.m) return void openPaint('thing', d.m === 'edit' ? srcOf(t.img) : null, put);
    if (d.v === 'self') return void set('self');
    loadAll([d.v]).then(() => set(d.v));
  });
}
function pickVoice(a, set) {
  const rec = () => openRecorder(k => { set(k); });
  const ks = Object.keys(voices); if (!ks.length) return rec();
  let now = voices[a.vo] ? a.vo : null;
  const html = () => `<div class="pick"><button data-n="1" style="background:#ffd9d6">${ic('mic', 28)}あたらしく ろくおん</button>${Object.entries(voices).map(([k, v]) => `<button data-v="${k}" class="${k === now ? 'on' : ''}">${ic('sound', 28)}${esc(v.name)}</button>`).join('')}</div>${now ? `<div class="acts"><button class="b" data-del="1">${ic('trash')}この こえを けす</button><button class="b go" data-ok="1">${ic('ok')}けってい</button></div>` : ''}`;
  const el = sheet('どの こえ？', html(), x => {
    stopVoices();
    if (x.n) return void setTimeout(rec); if (x.ok) return void set(now);
    if (x.v) { now = x.v; playVoice(now); }
    if (x.del) { const k = now; sheet('ほんとうに けしますか？', `<p>「${esc(voices[k].name)}」は もとに もどせません。</p><div class="acts"><button class="b">けさない</button><button class="b red" data-y="1">${ic('trash')}けす</button></div>`, y => { if (!y.y) return; delete voices[k]; vbuf.delete(k); el.remove(); touchWork(); draw(); }); return false; }
    $('.sheet>div', el).innerHTML = html(); return false;
  });
}
function startTrace(d) {
  trace = { d, pts: null }; paintStage();
  const b = document.createElement('div'); b.className = 'tracing'; b.innerHTML = `ぶたいの うえを ゆびで なぞってね<button class="b" data-a="trx">やめる</button>`; $('.stbox').append(b);
  const w = setInterval(() => { if (!trace) { b.remove(); clearInterval(w); } }, 100);
}
function addThing(t) { edit(() => { t.id = uid('t'); t.rules ||= []; pg().things.push(t); sel = t.id; }); }
const spot = () => { const n = pg().things.length; return { x: 320 + n * 130 % 480, y: 360 + n * 70 % 200 }; };
function addImage(url, name) { const k = uid('i'); imgs[k] = url; return loadAll([k]).then(() => ({ k: 'img', img: k, name, ...spot(), s: 240 })); }

// ---------- ためす ----------
function tryRule(ri) {
  if (tryRun) return; audio();
  const o0 = cur(), r = o0.rules[ri], run = new Run({ pages: [{ ...pg(), time: 0 }] }, 0); run.jobs = []; run.only = true;
  const o = run.os.find(o => o.id === sel); o.hid = false; run.fire(o, r); run.t = 1; tryRun = run;
  let last = performance.now(), end = 0; const w0 = work;
  const f = n => { const dt = Math.min(1 / 30, (n - last) / 1000); last = n; run.step(dt); if (!run.jobs.length) end += dt; if (work !== w0 || end > .6 || !$('#stage') || run.t > 25) { tryRun = null; stopVoices(); return paintStage(); } paintStage(); requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

// ---------- うごかす ----------
function runAll() {
  audio(); Object.keys(voices).forEach(loadVoice); flush(); tryRun = null; trace = null;
  const showScore = uses(work, c => c === 'score'), el = document.createElement('div'); el.className = 'run';
  el.innerHTML = `<header><button class="b" data-q="stop">${ic('stop')}とめる</button><div class="hud"></div><button class="b" data-q="again">${ic('redo')}はじめから</button></header><div class="rbox"><canvas></canvas><button class="b turn l" data-q="prev" aria-label="まえの ページ">${ic('left', 40)}</button><button class="b turn r" data-q="next" aria-label="つぎの ページ">${ic('right', 40)}</button></div>`;
  document.body.append(el);
  const cv = $('canvas', el), box = $('.rbox', el); let run, alive = true, last = performance.now(), conf = [];
  const hud = () => { if (!run) return; $('.hud', el).innerHTML = (showScore ? `<span>${run.score} てん</span>` : '') + (run.pg.time ? `<span>のこり ${Math.ceil(run.left)}</span>` : ''); };
  const nav = i => { $('.l', el).hidden = !work.nav || i === 0; $('.r', el).hidden = !work.nav || i === work.pages.length - 1; el.querySelectorAll('.turn').forEach(b => b.style.display = b.hidden ? 'none' : ''); };
  const begin = p => {
    $('.fin', el)?.remove(); conf = []; run = null;
    run = new Run(work, p, { page: i => { nav(i); setTimeout(hud); }, hud, end: k => {
      if (k === 'clear') conf = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: -Math.random() * 500, v: 200 + Math.random() * 260, r: Math.random() * 6, c: COLORS[2 + Math.random() * 8 | 0] }));
      setTimeout(() => { if (!alive || !run?.done) return; const f = document.createElement('div'); f.className = 'fin'; f.innerHTML = `<div><h2>${OPT.end[k]}</h2>${showScore ? `<p>${run.score} てん</p>` : '<p></p>'}<button class="b go" data-q="again">${ic('redo')}もういちど</button></div>`; box.append(f); }, 700);
    } }); hud(); window.__G = { run };
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.onpointerdown = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } run.down(e.pointerId, ...at(e)); };
  cv.onpointermove = e => run.moveTo(e.pointerId, ...at(e)); cv.onpointerup = cv.onpointercancel = e => run.up(e.pointerId);
  el.onclick = e => { const q = e.target.closest('button')?.dataset.q; if (q === 'stop') { alive = false; stopVoices(); el.remove(); paintStage(); } if (q === 'again') begin(run.startPi ?? 0); if (q === 'next' || q === 'prev') if (!run.done) run.enter(run.pi + (q === 'next' ? 1 : -1)); };
  const f = n => {
    if (!alive) return; const dt = Math.min(1 / 30, Math.max(0, (n - last) / 1000)); last = n; run.step(dt);
    const w = Math.min(box.clientWidth - 12, (box.clientHeight - 12) * W / H); cv.style.width = w + 'px'; cv.style.height = w * H / W + 'px'; const c = fit(cv, w); run.draw(c);
    for (const p of conf) { p.y += p.v * dt; p.r += dt * 4; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-10, -6, 20, 12); c.restore(); }
    requestAnimationFrame(f);
  };
  begin(0); requestAnimationFrame(f);
}

// ---------- ボタン ----------
const A = {
  home, new() { open({ id: uid('w'), name: 'わたしの さくひん', at: Date.now(), nav: false, imgs: {}, pages: [newPage()] }); },
  sample(d) { const s = SAMPLES[d.k](); open({ id: uid('w'), at: Date.now(), imgs: {}, ...s }); },
  async open(d) { const w = (await listWorks()).find(w => w.id === d.id); if (w) open(w); },
  async wmenu(d) {
    const w = (await listWorks()).find(w => w.id === d.id); if (!w) return;
    menu(esc(w.name), [['copy', 'コピーを つくる', async () => { await saveWork({ ...clone(w), id: uid('w'), name: w.name.slice(0, 16) + ' コピー', at: Date.now() }); home(); }],
    ['trash', 'けす', () => sheet('ほんとうに けしますか？', `<p>「${esc(w.name)}」は もとに もどせません。</p><div class="acts"><button class="b" data-n="1">けさない</button><button class="b red" data-y="1">${ic('trash')}けす</button></div>`, async x => { if (x.y) { await delWork(w.id); home(); } })]]);
  },
  rename() { ask('さくひんの なまえ', work.name, false, v => edit(() => { work.name = v; }), 20); },
  undo() { goBack(undo, redo); }, redo() { goBack(redo, undo); }, play: runAll,
  stamp() { sheet('スタンプ', `<div class="grid">${Object.entries(STAMPS).map(([k, s]) => `<button data-k="${k}"><img alt="" src="${svgUrl(s.svg)}">${s.name}</button>`).join('')}</div>`, d => { loadAll(['st:' + d.k]).then(() => addThing({ k: 'img', img: 'st:' + d.k, name: STAMPS[d.k].name, ...spot(), s: 200 })); }); },
  paint() { openPaint('thing', null, async u => addThing(await addImage(u, 'じぶんの え'))); },
  photo() { openPhoto('thing', async u => addThing(await addImage(u, 'しゃしん'))); },
  text() { ask('もじを かく', '', false, v => addThing({ k: 'text', text: v, name: v.slice(0, 12), color: '#2b2a4c', ...spot(), x: 500, s: 64 })); },
  retext() { const t = cur(), el = sheet('もじを なおす', `<textarea id="ask" rows="2" maxlength="40">${esc(t.text)}</textarea><div class="cols" style="grid-template-columns:repeat(auto-fill,48px);margin-top:14px">${COLORS.map(c => `<button data-c="${c}" class="${c === t.color ? 'on' : ''}" style="background:${c}" aria-label="いろ ${c}"></button>`).join('')}</div><div class="acts"><button class="b go" data-ok="1">${ic('ok')}けってい</button></div>`, d => {
    if (d.c) { col = d.c; el.querySelectorAll('.cols button').forEach(b => b.classList.toggle('on', b.dataset.c === col)); return false; }
    const v = $('#ask', el).value.trim(); if (!v) { toast('もじを いれてね'); return false; } edit(() => { if (t.name === t.text.slice(0, 12)) t.name = v.slice(0, 12); t.text = v; t.color = col; });
  }); let col = t.color; },
  repaint() { const t = cur(); openPaint('thing', srcOf(t.img), async u => { const k = uid('i'); imgs[k] = u; await loadAll([k]); edit(() => { t.img = k; }); }); },
  bg() {
    sheet('はいけい', `<div class="acts" style="margin:0 0 14px"><button class="b" data-m="paint">${ic('pen')}じぶんで かく</button><button class="b" data-m="photo">${ic('photo')}しゃしん</button></div><div class="grid wide">${Object.entries(SCENES).map(([k, s]) => `<button data-k="${k}" class="${pg().bg === 'sc:' + k ? 'on' : ''}"><img alt="" src="${svgUrl(s.svg)}">${s.name}</button>`).join('')}</div>`, d => {
      const put = async u => { const k = uid('i'); imgs[k] = u; await loadAll([k]); edit(() => { pg().bg = k; }); };
      if (d.m === 'paint') return void openPaint('bg', pg().bg.startsWith('sc:') ? null : srcOf(pg().bg), put); if (d.m === 'photo') return void openPhoto('bg', put);
      loadAll(['sc:' + d.k]).then(() => edit(() => { pg().bg = 'sc:' + d.k; }));
    });
  },
  page(d) { pi = +d.i; sel = null; trace = null; draw(); },
  addpage() { edit(() => { work.pages.splice(pi + 1, 0, newPage()); shift(pi + 1, 1); pi++; sel = null; }); },
  pmenu() {
    menu(`${pi + 1} ページ`, [['copy', 'この ページを コピー', () => edit(() => { work.pages.splice(pi + 1, 0, clone(pg())); shift(pi + 1, 1); pi++; sel = null; }), work.pages.length >= 12], ['left', 'まえに うごかす', () => swap(-1), pi === 0], ['right', 'うしろに うごかす', () => swap(1), pi === work.pages.length - 1],
    ['trash', 'この ページを けす', () => edit(() => { work.pages.splice(pi, 1); shift(pi, -1); pi = Math.max(0, pi - 1); sel = null; }), work.pages.length === 1]]);
  },
  time(d) { edit(() => { pg().time = +d.v; }); }, nav(d) { edit(() => { work.nav = !!d.v; }); },
  unsel() { sel = null; trace = null; draw(); }, trx() { trace = null; paintStage(); },
  tname() { const t = cur(); ask('えの なまえ', t.name, false, v => edit(() => { t.name = v; }), 12); },
  dup() { const t = clone(cur()); t.x = Math.min(W - 40, t.x + 70); t.y = Math.min(H - 40, t.y + 40); addThing(t); toast('カードも いっしょに ふえました'); },
  front() { edit(() => { const a = pg().things, t = cur(); a.splice(a.indexOf(t), 1); a.push(t); }); },
  del() { edit(() => { const a = pg().things; a.splice(a.indexOf(cur()), 1); sel = null; }); toast('まちがえたら「もどす」で もどせます'); },
  addr() { pickCard('w', w => edit(() => { cur().rules.push({ w, d: [] }); })); setTimeout(() => $('.right').scrollTop = 9e9); },
  addd(d) { pickCard('d', c => { edit(() => { cur().rules[d.r].d.push(c); }); const a = cur().rules[d.r].d.at(-1); if (c.c === 'path') startTrace(a); if (c.c === 'henshin') setTimeout(() => pickImage(a, v => edit(() => { a.im = v; }))); if (c.c === 'voice') setTimeout(() => pickVoice(a, v => edit(() => { a.vo = v; }))); }); },
  arg(d) { editArg(d); }, try(d) { tryRule(+d.r); },
  rmenu(d) { const a = cur().rules, i = +d.r; menu('この めいれい', [['trash', 'ぜんぶ けす', () => edit(() => { a.splice(i, 1); })], ['copy', 'コピーする', () => edit(() => { a.splice(i + 1, 0, clone(a[i])); })]]); },
  dmenu(d) { const a = cur().rules[d.r].d, i = +d.d, mv = n => edit(() => { const [x] = a.splice(i, 1); a.splice(i + n, 0, x); }); menu('この カード', [['up', 'うえへ', () => mv(-1), i === 0], ['down', 'したへ', () => mv(1), i === a.length - 1], ['copy', 'コピーする', () => edit(() => { a.splice(i + 1, 0, clone(a[i])); })], ['trash', 'けす', () => edit(() => { a.splice(i, 1); })]]); },
};
// ページ番号で とぶカードを、ならびがえに あわせて なおす
const eachPg = f => { for (const p of work.pages) for (const t of p.things) for (const r of t.rules) for (const d of r.d) if (d.c === 'page' && d.pg !== 'next' && d.pg !== 'prev') d.pg = String(f(+d.pg)); };
function shift(at, n) { eachPg(v => n < 0 && v === at ? 99 : v >= at ? v + n : v); }
function swap(n) { edit(() => { const a = work.pages, j = pi + n;[a[pi], a[j]] = [a[j], a[pi]]; eachPg(v => v === pi ? j : v === j ? pi : v); pi = j; }); }

app.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (trace && !['trx', 'home', 'play', 'page'].includes(b.dataset.a)) return toast('さきに みちを なぞってね'); A[b.dataset.a](b.dataset); };
document.addEventListener('gesturestart', e => e.preventDefault());

const hot = window.claude?.hot;
hot?.snapshot?.(() => { if (work && saveT) flush(); return work ? { id: work.id, pi } : {}; });
async function boot(d) { try { navigator.storage?.persist?.(); } catch { } document.fonts?.load(`700 40px "BIZ UDPGothic"`, 'あア亜').then(() => onImg(), () => { }); const w = d?.id && (await listWorks()).find(w => w.id === d.id); w ? open(w, d.pi) : home(); }
hot?.ready ? hot.ready(boot) : boot(hot?.data);
