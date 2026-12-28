// こえの ろくおんと さいせい（声は作品の中に WAV で入れる。外には送らない）
const REC_MAX = 8, RATE = 22050;
let voices = {};                   // いまの作品の こえ {key: {name, url, sec}}
const vbuf = new Map(), playing = new Set();
const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch { } };
session('playback');               // iPadの消音モードでも 音を出す
const b64bytes = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0)).buffer;
function loadVoice(k) {
  if (!voices[k] || !audio()) return Promise.resolve(null);
  if (!vbuf.has(k)) vbuf.set(k, new Promise(r => { try { AC.decodeAudioData(b64bytes(voices[k].url), r, () => r(null)); } catch { r(null); } }).then(b => { vbuf.get(k).buf = b; return b; }));
  return vbuf.get(k);
}
function playVoice(k) {
  loadVoice(k).then(b => {
    if (!b) return; const s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.onended = () => playing.delete(s); playing.add(s); s.start();
  });
}
function stopVoices() { for (const s of playing) try { s.stop(); } catch { } playing.clear(); }

// まえとうしろの 無音をきって、音の大きさを そろえる
function tidy(buf) {
  const a = buf.getChannelData(0), n = a.length, w = Math.round(buf.sampleRate * .02); let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(a[i]));
  if (peak < .01) return null;
  const th = Math.max(.008, peak * .06); let s = 0, e = n;
  while (s < n && Math.abs(a[s]) < th) s++; while (e > s && Math.abs(a[e - 1]) < th) e--;
  s = Math.max(0, s - w * 4); e = Math.min(n, e + w * 8);
  const k = Math.min(8, .9 / peak), step = buf.sampleRate / RATE, m = Math.floor((e - s) / step), o = new Int16Array(m), fade = RATE * .01;
  for (let i = 0; i < m; i++) {
    const p = s + i * step, q = Math.max(1, Math.floor(step)); let v = 0; for (let j = 0; j < q; j++) v += a[Math.min(n - 1, (p | 0) + j)];
    o[i] = Math.max(-1, Math.min(1, v / q * k * Math.min(1, i / fade, (m - i) / fade))) * 32767;
  }
  return o;
}
function wavUrl(o) {
  const b = new ArrayBuffer(44 + o.length * 2), d = new DataView(b), t = (p, s) => [...s].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
  t(0, 'RIFF'); d.setUint32(4, 36 + o.length * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, o.length * 2, true);
  new Int16Array(b, 44).set(o); const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return 'data:audio/wav;base64,' + btoa(s);
}

// ろくおんの まど  done(key)
function openRecorder(done) {
  let st = 'idle', key = null, rec = null, stream = null, busy = false;
  const el = sheet('こえを ろくおん', '<div class="rec"></div>', d => { act[d.v]?.(); return d.v === 'ok' ? undefined : false; });
  const box = $('.rec', el);
  const show = msg => {
    box.innerHTML = st === 'rec' ? `<div class="lv"><i></i></div><p>はなしてね</p><div class="tm"><i></i></div><button class="b red big" data-v="stop">${ic('stop', 34)}おわり</button>`
      : st === 'done' ? `<p>ろくおん できました</p><div class="acts"><button class="b" data-v="hear">${ic('sound')}きいてみる</button><button class="b" data-v="start">${ic('mic')}とりなおす</button><button class="b go" data-v="ok">${ic('ok')}これに する</button></div>`
        : st === 'wait' ? '<p>まってね…</p>' : `<p>${msg || `ボタンを おして はなしてね（${REC_MAX}びょうまで）`}</p><button class="b red big" data-v="start">${ic('mic', 34)}ろくおん</button>`;
  };
  const off = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; session('playback'); };
  const drop = () => { if (key) { delete voices[key]; vbuf.delete(key); key = null; } };
  const act = {
    async start() {
      if (busy) return; busy = true; stopVoices(); drop(); audio(); st = 'wait'; show();
      try {
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw 0;
        session('play-and-record');
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!el.isConnected) { busy = false; return off(); }
        const chunks = [], me = rec = new MediaRecorder(stream), t0 = performance.now();
        const an = AC.createAnalyser(), src = AC.createMediaStreamSource(stream), dat = new Uint8Array(an.fftSize = 512); src.connect(an);
        me.ondataavailable = e => e.data.size && chunks.push(e.data);
        me.onstop = async () => {
          src.disconnect(); off(); rec = null; busy = false; if (!el.isConnected) return;
          st = 'wait'; show(); let pcm = null;
          try { const ab = await new Blob(chunks, { type: me.mimeType }).arrayBuffer(); pcm = tidy(await new Promise((r, j) => AC.decodeAudioData(ab, r, j))); } catch { }
          if (!el.isConnected) return;
          if (!pcm || pcm.length < RATE * .12) { st = 'idle'; return show('こえが きこえませんでした。もういちど どうぞ'); }
          key = uid('v'); const n = Object.values(voices).reduce((m, v) => Math.max(m, +(v.name.match(/^こえ(\d+)$/)?.[1] || 0)), 0) + 1;
          voices[key] = { name: 'こえ' + n, url: wavUrl(pcm), sec: pcm.length / RATE }; st = 'done'; show(); playVoice(key);
        };
        me.start(); st = 'rec'; show();
        const f = () => {
          if (rec !== me) return; const t = (performance.now() - t0) / 1000;
          if (!el.isConnected || t > REC_MAX) { if (me.state !== 'inactive') me.stop(); return; }
          an.getByteTimeDomainData(dat); let m = 0; for (const v of dat) m = Math.max(m, Math.abs(v - 128));
          const lv = $('.lv i', box), tm = $('.tm i', box); if (lv) lv.style.transform = `scale(${.35 + Math.min(1, m / 60) * .65})`; if (tm) tm.style.width = t / REC_MAX * 100 + '%';
          requestAnimationFrame(f);
        }; f();
      } catch (e) {
        off(); busy = false; st = 'idle';
        show(e?.name === 'NotAllowedError' ? 'マイクが つかえません。<br>マイクを「きょか」してください。' : 'この がめんでは ろくおん できません。');
      }
    },
    stop() { if (rec && rec.state !== 'inactive') rec.stop(); }, hear() { stopVoices(); playVoice(key); },
    ok() { stopVoices(); const k = key; key = null; done(k); },
  };
  // とじたら、えらばなかった こえは のこさない
  const w = setInterval(() => { if (!el.isConnected) { clearInterval(w); if (!rec && !busy) off(); drop(); } }, 200);
  show();
}
