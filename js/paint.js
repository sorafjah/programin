// おえかき と しゃしん
const COLORS = ['#2b2a4c', '#ffffff', '#e8453c', '#ff9a3d', '#ffd23f', '#53b265', '#5bb8f0', '#3b62c4', '#9a6fd6', '#ff8fb8', '#a8703f', '#ffd9b8'];
const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function trimmed(cv) {             // まわりの とうめいを きる
  const { width: w, height: h } = cv, d = cv.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const o = newCanvas(x1 - x0 + 5, y1 - y0 + 5); o.getContext('2d').drawImage(cv, 2 - x0, 2 - y0); return o;
}
function floodFill(cv, sx, sy, color) {
  const w = cv.width, h = cv.height, c = cv.getContext('2d'), im = c.getImageData(0, 0, w, h), d = im.data;
  sx |= 0; sy |= 0; if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
  const p = (sy * w + sx) * 4, a0 = d[p + 3], r0 = d[p], g0 = d[p + 1], b0 = d[p + 2];
  const same = i => { const a = d[i + 3]; if (a0 < 40) return a < 130; return a > 130 && Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) < 90; };
  const m = new Uint8Array(w * h), q = [sy * w + sx]; m[q[0]] = 1;
  while (q.length) { const i = q.pop(), x = i % w; for (const n of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (n >= 0 && n < w * h && !m[n] && same(n * 4)) { m[n] = 1; q.push(n); } }
  const [r, g, b] = [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
  const under = newCanvas(w, h), uc = under.getContext('2d'), ui = uc.createImageData(w, h), u = ui.data;
  for (let i = 0; i < w * h; i++) if (m[i]) {
    d[i * 4 + 3] = 0;
    const x = i % w, y = (i / w) | 0;
    for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++) { const k = (yy * w + xx) * 4; u[k] = r; u[k + 1] = g; u[k + 2] = b; u[k + 3] = 255; }
  }
  c.putImageData(im, 0, 0); uc.putImageData(ui, 0, 0);
  c.save(); c.globalCompositeOperation = 'destination-over'; c.drawImage(under, 0, 0); c.restore();
}
function posOn(cv, e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }

// kind: 'thing' | 'bg'  done(dataURL)
function openPaint(kind, src, done) {
  const cw = kind === 'bg' ? 1000 : 640, ch = kind === 'bg' ? 700 : 640;
  let color = '#2b2a4c', size = 14, tool = 'pen'; const hist = [];
  const el = document.createElement('div'); el.className = 'full paint';
  el.innerHTML = `<header><button class="b" data-p="x">${ic('x')}やめる</button><h2>${kind === 'bg' ? 'はいけいを かく' : 'えを かく'}</h2><button class="b" data-p="undo">${ic('undo')}もどす</button><button class="b" data-p="clear">${ic('trash')}ぜんぶ けす</button><button class="b go" data-p="ok">${ic('ok')}できた</button></header>
  <div class="pwork"><div class="ptools"></div><div class="pcv"><canvas width="${cw}" height="${ch}" style="aspect-ratio:${cw}/${ch}" aria-label="ここに ゆびで かく"></canvas></div></div>`;
  document.body.append(el);
  const cv = el.querySelector('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); c.lineCap = c.lineJoin = 'round';
  if (src) { const im = new Image(); im.onload = () => { const k = Math.min(cw / im.naturalWidth, ch / im.naturalHeight, kind === 'bg' ? 9 : 1.6) * (kind === 'bg' ? 1 : .94), w = im.naturalWidth * k, h = im.naturalHeight * k; c.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h); }; im.src = src; }
  const tools = () => el.querySelector('.ptools').innerHTML = `<div class="prow">${[['pen', 'ペン'], ['fill', 'ぬる'], ['erase', 'けしゴム']].map(([k, n]) => `<button class="pt${tool === k ? ' on' : ''}" data-tool="${k}" aria-pressed="${tool === k}">${ic(k, 28)}${n}</button>`).join('')}</div>
    <div class="prow">${[[6, 'ほそい'], [14, 'ふつう'], [34, 'ふとい']].map(([s, n]) => `<button class="pt${size === s ? ' on' : ''}" data-size="${s}" aria-pressed="${size === s}"><i style="width:${s}px;height:${s}px"></i>${n}</button>`).join('')}</div>
    <div class="cols">${COLORS.map(k => `<button class="${color === k && tool !== 'erase' ? 'on' : ''}" data-col="${k}" style="background:${k}" aria-label="いろ ${k}"></button>`).join('')}</div>`;
  tools();
  const save = () => { hist.push(c.getImageData(0, 0, cw, ch)); if (hist.length > 15) hist.shift(); };
  let pid = null, lx, ly, mx, my;
  cv.onpointerdown = e => {
    e.preventDefault(); if (pid !== null) return; save(); const [x, y] = posOn(cv, e);
    if (tool === 'fill') return floodFill(cv, x, y, color);
    pid = e.pointerId; cv.setPointerCapture(pid); lx = mx = x; ly = my = y;
    c.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over'; c.strokeStyle = c.fillStyle = color; c.lineWidth = tool === 'erase' ? size * 1.8 : size;
    c.beginPath(); c.arc(x, y, c.lineWidth / 2, 0, 7); c.fill();
  };
  cv.onpointermove = e => {
    if (e.pointerId !== pid) return;
    const evs = e.getCoalescedEvents?.() || []; for (const ev of evs.length ? evs : [e]) {
      const [x, y] = posOn(cv, ev), nx = (lx + x) / 2, ny = (ly + y) / 2;
      c.beginPath(); c.moveTo(mx, my); c.quadraticCurveTo(lx, ly, nx, ny); c.stroke(); lx = x; ly = y; mx = nx; my = ny;
    }
  };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId !== pid) return; pid = null; c.beginPath(); c.moveTo(mx, my); c.lineTo(lx, ly); c.stroke(); c.globalCompositeOperation = 'source-over'; };
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const { p, tool: t, size: s, col } = b.dataset;
    if (t) tool = t; if (s) size = +s; if (col) { color = col; if (tool === 'erase') tool = 'pen'; } if (t || s || col) return tools();
    if (p === 'x') el.remove();
    if (p === 'undo' && hist.length) c.putImageData(hist.pop(), 0, 0);
    if (p === 'clear') { save(); c.clearRect(0, 0, cw, ch); }
    if (p === 'ok') {
      let out;
      if (kind === 'bg') { out = newCanvas(cw, ch); const o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, cw, ch); o.drawImage(cv, 0, 0); }
      else out = trimmed(cv);
      if (!out) return toast('なにか かいてから 「できた」を おしてね');
      el.remove(); done(kind === 'bg' ? out.toDataURL('image/jpeg', .85) : out.toDataURL('image/png'));
    }
  };
}

function pickPhoto(cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.append(i);
  i.onchange = () => {
    const f = i.files[0]; i.remove(); if (!f) return;
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { cb(im); URL.revokeObjectURL(u); };
    im.onerror = () => toast('この がぞうは よみこめませんでした');
    im.src = u;
  };
  i.click();
}
// かみの しろを けす：まわりの明るさとくらべて「紙」を見つけ、はしからつながる部分だけ消す
function removePaper(cv, level) {
  const w = cv.width, h = cv.height, c = cv.getContext('2d'), im = c.getImageData(0, 0, w, h), d = im.data;
  const gw = 16, gh = 16, g = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {   // ますごとの「紙の明るさ」
    const v = []; for (let y = (gy * h / gh) | 0; y < ((gy + 1) * h / gh | 0); y += 3) for (let x = (gx * w / gw) | 0; x < ((gx + 1) * w / gw | 0); x += 3) { const i = (y * w + x) * 4; v.push(Math.max(d[i], d[i + 1], d[i + 2])); }
    v.sort((a, b) => a - b); g[gy * gw + gx] = v[(v.length * .85) | 0] || 255;
  }
  const all = [...g].sort((a, b) => a - b)[(g.length * .6) | 0];
  for (let i = 0; i < g.length; i++) if (g[i] < all * .62) g[i] = all;
  const lum = [.88, .8, .7][level], sat = [.12, .2, .32][level], paper = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
    const fx = Math.min(gw - 1.001, Math.max(0, x / w * gw - .5)), fy = Math.min(gh - 1.001, Math.max(0, y / h * gh - .5)), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
    const L = (g[iy * gw + ix] * (1 - tx) + g[iy * gw + ix + 1] * tx) * (1 - ty) + (g[(iy + 1) * gw + ix] * (1 - tx) + g[(iy + 1) * gw + ix + 1] * tx) * ty;
    paper[y * w + x] = mx > L * lum && (mx - mn) / (mx || 1) < sat ? 1 : 0;
  }
  const q = []; const add = i => { if (paper[i] === 1) { paper[i] = 2; q.push(i); } };
  for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); } for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); }
  while (q.length) { const i = q.pop(), x = i % w; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i < w * (h - 1)) add(i + w); }
  for (let i = 0; i < w * h; i++) if (paper[i] === 2) d[i * 4 + 3] = 0;
    else { const x = i % w; if ((x && paper[i - 1] === 2) || (x < w - 1 && paper[i + 1] === 2) || paper[i - w] === 2 || paper[i + w] === 2) d[i * 4 + 3] = 130; }
  c.putImageData(im, 0, 0);
}
function openPhoto(kind, done) {
  pickPhoto(img => {
    const k = Math.min(1, (kind === 'bg' ? 1200 : 760) / Math.max(img.naturalWidth, img.naturalHeight));
    const base = newCanvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k))); base.getContext('2d').drawImage(img, 0, 0, base.width, base.height);
    if (kind === 'bg') return done(base.toDataURL('image/jpeg', .85));
    let mode = 'raw', level = 1, pts = [];
    const el = document.createElement('div'); el.className = 'full paint';
    el.innerHTML = `<header><button class="b" data-p="x">${ic('x')}やめる</button><h2>しゃしんを つかう</h2><button class="b go" data-p="ok">${ic('ok')}できた</button></header><div class="pwork"><div class="ptools"></div><div class="pcv"><canvas width="${base.width}" height="${base.height}" style="aspect-ratio:${base.width}/${base.height}"></canvas></div></div>`;
    document.body.append(el);
    const cv = el.querySelector('canvas'), c = cv.getContext('2d', { willReadFrequently: true });
    const show = () => {
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cv.width, cv.height); c.drawImage(base, 0, 0);
      if (mode === 'paper') removePaper(cv, level);
      if (mode === 'cut' && pts.length > 5 && !drawing) { c.globalCompositeOperation = 'destination-in'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); c.globalCompositeOperation = 'source-over'; }
      if (mode === 'cut' && drawing) { c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#d7433b'; c.stroke(); }
      el.querySelector('.ptools').innerHTML = `<div class="pcol">${[['raw', 'photo', 'そのまま つかう'], ['paper', 'pen', 'かみの しろを けす'], ['cut', 'erase', 'ゆびで きりぬく']].map(([m, i, n]) => `<button class="pt wide${mode === m ? ' on' : ''}" data-m="${m}" aria-pressed="${mode === m}">${ic(i, 28)}${n}</button>`).join('')}</div>
      ${mode === 'paper' ? `<p>けす つよさ</p><div class="prow">${['よわい', 'ふつう', 'つよい'].map((n, i) => `<button class="pt${level === i ? ' on' : ''}" data-l="${i}">${n}</button>`).join('')}</div>` : ''}${mode === 'cut' ? '<p>のこしたい ところを<br>ゆびで ぐるっと かこんでね</p>' : ''}${mode === 'paper' ? '<p>かみに かいた えに<br>つかってね</p>' : ''}`;
    };
    let drawing = false; show();
    cv.onpointerdown = e => { if (mode !== 'cut') return; e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true; pts = [posOn(cv, e)]; show(); };
    cv.onpointermove = e => { if (drawing) { pts.push(posOn(cv, e)); show(); } };
    cv.onpointerup = cv.onpointercancel = () => { if (drawing) { drawing = false; show(); } };
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const { p, m, l } = b.dataset;
      if (m) { mode = m; pts = []; show(); } if (l) { level = +l; show(); }
      if (p === 'x') el.remove();
      if (p === 'ok') { const o = trimmed(cv); if (!o) return toast('ぜんぶ きえて しまいました。よわく してみてね'); el.remove(); done(mode === 'raw' ? base.toDataURL('image/jpeg', .85) : o.toDataURL('image/png')); }
    };
  });
}
