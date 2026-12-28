// え の読みこみ・描画・音・実行エンジン
const W = 1000, H = 700;
const FONT = '"BIZ UDPGothic","BIZ UDPゴシック","Hiragino Maru Gothic ProN",sans-serif';
let imgs = {};               // いまの作品の じぶんの え {key: dataURL}
const cache = new Map();
let onImg = () => {};
function srcOf(key) {
  if (!key) return '';
  if (key.startsWith('st:')) return svgUrl((STAMPS[key.slice(3)] || STAMPS.hoshi).svg);
  if (key.startsWith('sc:')) return svgUrl((SCENES[key.slice(3)] || SCENES.shiro).svg);
  return imgs[key] || '';
}
function getImg(key) {
  let im = cache.get(key);
  if (!im) {
    im = new Image(); cache.set(key, im);
    im.onload = () => { im.ok = true; onImg(); };
    im.src = srcOf(key);
  }
  return im;
}
const loadAll = keys => Promise.all([...new Set(keys)].filter(Boolean).map(k => new Promise(r => {
  const im = getImg(k); if (im.ok) return r();
  im.addEventListener('load', r); im.addEventListener('error', r); setTimeout(r, 4000);
})));

const _mc = document.createElement('canvas').getContext('2d');
function sizeOf(t) {               // もとの大きさ（倍率をかける前）
  if (t.k === 'text') {
    _mc.font = `700 ${t.s}px ${FONT}`;
    const ls = t.text.split('\n');
    return [Math.max(t.s, ...ls.map(l => _mc.measureText(l).width)), ls.length * t.s * 1.25];
  }
  const im = getImg(t.img), w = im.naturalWidth || 1, h = im.naturalHeight || 1, k = t.s / Math.max(w, h);
  return [w * k, h * k];
}
function drawThing(c, t, o) {
  const [w, h] = sizeOf(t);
  c.save();
  c.translate(o.x, o.y - (o.oy || 0));
  c.rotate(o.rot || 0); c.scale(o.scale ?? 1, o.scale ?? 1);
  c.globalAlpha = o.alpha ?? 1;
  if (t.k === 'text') {
    c.font = `700 ${t.s}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const ls = t.text.split('\n'), lh = t.s * 1.25;
    ls.forEach((l, i) => {
      const y = (i - (ls.length - 1) / 2) * lh;
      c.strokeStyle = t.color === '#ffffff' ? '#2b2a4c' : '#fff'; c.lineWidth = t.s * .2; c.strokeText(l, 0, y);
      c.fillStyle = t.color; c.fillText(l, 0, y);
    });
  } else { const im = getImg(t.img); if (im.ok) c.drawImage(im, -w / 2, -h / 2, w, h); }
  c.restore();
}
function drawBg(c, key) {
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const im = getImg(key); if (!im.ok) return;
  const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
  c.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
}
function drawSay(c, t, o) {
  const [, h] = sizeOf(t), fs = 36;
  c.save(); c.font = `700 ${fs}px ${FONT}`;
  const lines = []; let cur = '';
  for (const ch of o.say) { if (ch === '\n' || c.measureText(cur + ch).width > 400) { lines.push(cur); cur = ch === '\n' ? '' : ch; } else cur += ch; }
  if (cur) lines.push(cur);
  const w = Math.max(...lines.map(l => c.measureText(l).width), 40) + 48, bh = lines.length * fs * 1.3 + 28;
  const top = o.y - (o.oy || 0) - h * o.scale / 2;
  let bx = Math.min(W - w - 10, Math.max(10, o.x - w / 2)), by = top - bh - 24, below = false;
  if (by < 8) { by = Math.min(H - bh - 8, o.y + h * o.scale / 2 + 24); below = true; }
  const px = Math.min(bx + w - 40, Math.max(bx + 40, o.x));
  c.fillStyle = '#fff'; c.strokeStyle = '#2b2a4c'; c.lineWidth = 6; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(bx, by, w, bh, 24); c.stroke(); c.fill();
  c.beginPath();
  if (below) { c.moveTo(px - 14, by + 3); c.lineTo(px, by - 18); c.lineTo(px + 14, by + 3); }
  else { c.moveTo(px - 14, by + bh - 3); c.lineTo(px, by + bh + 18); c.lineTo(px + 14, by + bh - 3); }
  c.fill(); c.lineWidth = 6; c.stroke();
  c.fillStyle = '#2b2a4c'; c.textBaseline = 'middle'; c.textAlign = 'center';
  lines.forEach((l, i) => c.fillText(l, bx + w / 2, by + 14 + fs * 1.3 * (i + .5)));
  c.restore();
}
// 画面にあわせて canvas を用意する
function fit(cv, cssW) {
  const d = Math.min(2, devicePixelRatio || 1), w = Math.round(cssW * d), h = Math.round(w * H / W);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d'); c.setTransform(w / W, 0, 0, w / W, 0, 0); return c;
}
function drawPage(c, pg) { drawBg(c, pg.bg); for (const t of pg.things) drawThing(c, t, t); }

// ---------- 音 ----------
let AC;
function audio() {
  try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch { }
  return AC;
}
function note(f, t, d, type = 'triangle', v = .22, f2) {
  const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + .012); g.gain.exponentialRampToValueAtTime(.0005, s + d);
  o.connect(g).connect(AC.destination); o.start(s); o.stop(s + d + .03);
}
const SND = {
  pinpon() { note(988, 0, .35); note(784, .2, .6); },
  bubu() { note(150, 0, .18, 'square', .09); note(150, .24, .42, 'square', .09); },
  kira() { [1568, 2093, 2637, 3136].forEach((f, i) => note(f, i * .07, .35, 'sine', .13)); },
  pyon() { note(300, 0, .22, 'triangle', .25, 900); },
  don() { note(160, 0, .35, 'sine', .5, 45); },
  pa() { [[523, 0], [523, .14], [523, .28], [698, .42], [659, .7], [698, .85]].forEach(([f, t], i) => { note(f, t, i > 4 ? .7 : .2); note(f * 1.26, t, i > 4 ? .7 : .2, 'triangle', .12); }); },
  pi() { note(1200, 0, .12, 'sine', .2); },
};
function play(n) { if (audio()) try { SND[n]?.(); } catch { } }

// ---------- 実行 ----------
const SPEED = { 1: 150, 2: 300, 3: 580 }, DIST = { s: 160, m: 420 }, DV = { r: [1, 0], l: [-1, 0], u: [0, -1], d: [0, 1] };
class Run {
  constructor(work, pi, cb = {}) { this.work = work; this.cb = cb; this.score = 0; this.done = false; this.dt = 0; this.startPi = pi; this.enter(pi); }
  enter(pi) {
    this.pi = pi; this.pg = this.work.pages[pi]; this.t = 0; this.left = this.pg.time || 0; this.timed = false; this.drags = new Map(); this.touch = new Set();
    this.os = this.pg.things.map(t => ({ t, id: t.id, x: t.x, y: t.y, scale: 1, rot: 0, alpha: 1, oy: 0, hid: false, say: '', drag: '' }));
    this.jobs = []; stopVoices();
    this.cb.page?.(pi);
    if (this.only) return;
    for (const o of this.os) for (const r of o.t.rules) if (r.w.c === 'start' || r.w.c === 'always') this.fire(o, r);
  }
  fire(o, r) {
    if (!r.d.length || this.jobs.some(j => j.o === o && j.r === r)) return;
    this.jobs.push({ o, r, g: this.chain(o, r) });
  }
  *chain(o, r) {
    const loop = r.w.c === 'always' && !this.only;
    do { const t0 = this.t; for (const a of r.d) yield* this.act(o, a); if (loop) { yield; if (this.t - t0 < .4) yield* this.tween(.4, () => { }); } } while (loop);
  }
  *tween(d, f) { let e = 0; while (e < d) { e = Math.min(d, e + this.dt); f(e / d); yield; } }
  *act(o, a) {
    switch (a.c) {
      case 'move': {
        const [dx, dy] = DV[a.dir], v = SPEED[a.sp]; let left = DIST[a.dist] ?? Infinity;
        while (left > 0) {
          const s = Math.min(left, v * this.dt); o.x += dx * s; o.y += dy * s; left -= s;
          const [w, h] = sizeOf(o.t).map(n => n * o.scale / 2);
          if (left === Infinity && ((dx > 0 && o.x - w > W) || (dx < 0 && o.x + w < 0) || (dy > 0 && o.y - h > H) || (dy < 0 && o.y + h < 0))) break;
          yield;
        }
        break;
      }
      case 'path': {
        const p = a.path; if (!p || p.length < 2) break;
        const x0 = o.x - p[0][0], y0 = o.y - p[0][1], v = SPEED[a.sp]; let i = 1, seg = 0;
        while (i < p.length) {
          seg += v * this.dt;
          let d; while (i < p.length && seg >= (d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))) { seg -= d; i++; }
          const [q, r, k] = i < p.length ? [p[i - 1], p[i], seg / d] : [p[i - 1], p[i - 1], 0];
          o.x = x0 + q[0] + (r[0] - q[0]) * k; o.y = y0 + q[1] + (r[1] - q[1]) * k; yield;
        }
        break;
      }
      case 'jump': yield* this.tween(.55, k => o.oy = Math.sin(k * Math.PI) * 130); o.oy = 0; break;
      case 'spin': { const r0 = o.rot; yield* this.tween(.7, k => o.rot = r0 + k * Math.PI * 2); o.rot = r0; break; }
      case 'big': case 'small': { const s0 = o.scale, s1 = Math.min(5, Math.max(.2, s0 * (a.c === 'big' ? 1.4 : 1 / 1.4))); yield* this.tween(.3, k => o.scale = s0 + (s1 - s0) * k); break; }
      case 'henshin': {                // 見た目だけ かわる。カードは そのまま
        const t0 = this.pg.things.find(t => t.id === o.id); if (!a.im) break;
        const me = o.popId = {}; yield* this.tween(.16, k => { if (o.popId === me) o.pop = 1 - k; });
        o.t = a.im === 'self' ? t0 : { ...t0, k: 'img', img: a.im, s: t0.k === 'text' ? 200 : t0.s };
        yield* this.tween(.3, k => { if (o.popId === me) { o.pop = Math.min(1.12, k * 1.9) - Math.max(0, k - .7) * .4; o.burst = k; } });
        if (o.popId === me) o.pop = o.burst = null;
        break;
      }
      case 'hide': if (this.t > .1) yield* this.tween(.2, k => o.alpha = 1 - k); o.alpha = 0; o.hid = true; break;
      case 'show': if (o.hid) { o.hid = false; yield* this.tween(.2, k => o.alpha = k); } break;
      case 'say': { const me = o.sayId = {}; o.say = a.text; yield* this.tween(1.2 + a.text.length * .1, () => { }); if (o.sayId === me) o.say = ''; break; }
      case 'sound': play(a.snd); break;
      case 'voice': {
        const v = voices[a.vo]; if (!v) break;
        playVoice(a.vo); const me = o.talkId = {}; o.talk = true; yield* this.tween(v.sec + .1, () => { }); if (o.talkId === me) o.talk = false; break;
      }
      case 'score': this.score = Math.max(0, this.score + +a.sc); this.cb.hud?.(); break;
      case 'wait': yield* this.tween(+a.sec, () => { }); break;
      case 'finger': o.drag = a.fg; break;
      case 'warp': {
        const [w, h] = sizeOf(o.t).map(n => n * o.scale / 2), rnd = m => Math.min(m, W / 2) + Math.random() * Math.max(0, W - 2 * m);
        if (a.wp === 'home') { o.x = o.t.x; o.y = o.t.y; }
        else if (a.wp === 'top') { o.x = rnd(w); o.y = -h - Math.random() * 120; }
        else if (a.wp === 'side') o.x = W + w;
        else { o.x = rnd(w); o.y = h + Math.random() * Math.max(0, H - 2 * h); }
        for (const k of [...this.touch]) if (k.split('|').includes(o.id)) this.touch.delete(k);
        break;
      }
      case 'page': if (this.only) break; this.next = a.pg === 'next' ? this.pi + 1 : a.pg === 'prev' ? this.pi - 1 : +a.pg; yield; break;
      case 'end': if (this.only) break; this.done = true; this.cb.end?.(a.end); yield; break;
    }
  }
  box(o) { const [w, h] = sizeOf(o.t); return [o.x, o.y - o.oy, w * o.scale / 2, h * o.scale / 2]; }
  step(dt) {
    if (this.done) return;
    this.dt = dt; const s0 = this.score;
    for (const j of [...this.jobs]) {
      if (j.g.next().done) this.jobs.splice(this.jobs.indexOf(j), 1);
      if (this.done) return;
      if (this.next != null) { const n = Math.min(this.work.pages.length - 1, Math.max(0, this.next)); this.next = null; if (n !== this.pi) return this.enter(n); }
    }
    this.t += dt;
    if (this.only) return;
    // ぶつかった？
    const vis = this.os.filter(o => !o.hid);
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
      const a = vis[i], b = vis[j], k = a.id + '|' + b.id, [ax, ay, aw, ah] = this.box(a), [bx, by, bw, bh] = this.box(b);
      const on = Math.abs(ax - bx) < (aw + bw) * .78 && Math.abs(ay - by) < (ah + bh) * .78;
      if (on && !this.touch.has(k)) {
        this.touch.add(k);
        for (const [o, q] of [[a, b], [b, a]]) for (const r of o.t.rules) if (r.w.c === 'hit' && (r.w.who === '*' ? q.t.k !== 'text' : r.w.who === q.id)) this.fire(o, r);
      } else if (!on) this.touch.delete(k);
    }
    if (this.score !== s0) this.each('scoreis', r => s0 < +r.w.n && this.score >= +r.w.n);
    if (this.pg.time && !this.timed) {
      const b = Math.ceil(this.left); this.left -= dt;
      if (Math.ceil(this.left) !== b) this.cb.hud?.();
      if (this.left <= 0) { this.left = 0; this.timed = true; this.each('timeup', () => true); }
    }
  }
  each(c, f) { for (const o of this.os) for (const r of o.t.rules) if (r.w.c === c && f(r)) this.fire(o, r); }
  down(id, x, y) {
    if (this.done) return;
    let hit = null;
    for (const o of [...this.os].reverse()) {
      if (o.hid || (!o.drag && !o.t.rules.some(r => r.w.c === 'tap'))) continue;
      const [bx, by, bw, bh] = this.box(o); if (Math.abs(x - bx) < bw + 12 && Math.abs(y - by) < bh + 12) { hit = o; break; }
    }
    if (hit) for (const r of hit.t.rules) if (r.w.c === 'tap') this.fire(hit, r);
    let d = hit?.drag ? hit : null;
    if (!hit) { const ds = this.os.filter(o => o.drag && !o.hid); if (ds.length === 1) d = ds[0]; }
    if (d) this.drags.set(id, { o: d, x, y });
  }
  moveTo(id, x, y) {
    const g = this.drags.get(id); if (!g || this.done) return;
    g.o.x = Math.min(W, Math.max(0, g.o.x + x - g.x)); if (g.o.drag === 'free') g.o.y = Math.min(H, Math.max(0, g.o.y + y - g.y));
    g.x = x; g.y = y;
  }
  up(id) { this.drags.delete(id); }
  draw(c) {
    drawBg(c, this.pg.bg);
    for (const o of this.os) if (!o.hid || o.alpha > 0) {
      if (o.pop != null) {
        drawThing(c, o.t, { ...o, scale: o.scale * Math.max(.01, o.pop) });
        if (o.burst) { const [x, y, w, h] = this.box(o), r = Math.max(w, h) * (.7 + o.burst * .6); c.save(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5; c.fillStyle = i % 2 ? '#ffd23f' : '#fff'; c.strokeStyle = '#2b2a4c'; c.lineWidth = 4; c.beginPath(); c.arc(x + Math.cos(q) * r, y + Math.sin(q) * r, 13 * (1.1 - o.burst), 0, 7); c.fill(); c.stroke(); } c.restore(); }
        continue;
      }
      if (!o.talk) { drawThing(c, o.t, o); continue; }
      drawThing(c, o.t, { ...o, scale: o.scale * (1 + .05 * Math.abs(Math.sin(this.t * 11))) });
      const [x, y, w, h] = this.box(o), cx = Math.min(W - 70, x + w * .8), cy = Math.max(60, y - h * .75);
      c.save(); c.lineCap = 'round';
      for (let i = 0; i < 1 + (this.t * 5 | 0) % 3; i++) for (const [col, lw] of [['#fff', 14], ['#2b2a4c', 7]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(cx, cy, 14 + i * 18, -1.2, .35); c.stroke(); }
      c.restore();
    }
    for (const o of this.os) if (o.say && !o.hid) drawSay(c, o.t, o);
  }
}
const uses = (w, f) => w.pages.some(p => p.things.some(t => t.rules.some(r => f(r.w.c) || r.d.some(d => f(d.c)))));
