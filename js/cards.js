// カード（いつ・どうする）のことば
const OPT = {
  dir: { r: 'みぎ', l: 'ひだり', u: 'うえ', d: 'した' },
  dist: { s: 'すこし', m: 'たくさん', e: 'はしまで' },
  sp: { 1: 'ゆっくり', 2: 'ふつう', 3: 'はやく' },
  snd: { pinpon: 'ピンポン', bubu: 'ブブー', kira: 'キラキラ', pyon: 'ピョン', don: 'ドン', pa: 'ファンファーレ', pi: 'ピッ' },
  sc: { 1: '1てん ふやす', 5: '5てん ふやす', '-1': '1てん へらす' },
  n: { 1: '1', 3: '3', 5: '5', 10: '10', 20: '20', 30: '30' },
  sec: { .5: '0.5びょう', 1: '1びょう', 2: '2びょう', 3: '3びょう' },
  wp: { top: 'うえの どこか', side: 'みぎの はし', any: 'どこか', home: 'もとの ばしょ' },
  fg: { x: 'よこだけ', free: 'じゆうに' },
  end: { clear: 'クリア！', over: 'おしまい' },
};
// t の {…} が、えらべるところ
const WHENS = {
  start: { t: 'はじまったら', basic: 1 },
  tap: { t: 'さわったら', basic: 1 },
  hit: { t: '{who} に ぶつかったら', basic: 1, def: { who: '*' } },
  always: { t: 'ずっと くりかえす' },
  scoreis: { t: '{n} てんに なったら', def: { n: '5' } },
  timeup: { t: 'じかんぎれに なったら' },
};
const DOS = {
  move: { t: '{dir} へ {dist} {sp} うごく', basic: 1, def: { dir: 'r', dist: 's', sp: '2' }, short: 'うごく' },
  path: { t: '{path} を {sp} うごく', basic: 1, def: { path: null, sp: '2' }, short: 'なぞった みちを うごく' },
  jump: { t: 'ジャンプする', basic: 1 },
  spin: { t: 'まわる', basic: 1 },
  say: { t: '{text} と いう', basic: 1, def: { text: 'こんにちは！' }, short: 'セリフを いう' },
  sound: { t: '{snd} と ならす', basic: 1, def: { snd: 'pinpon' }, short: 'おとを ならす' },
  voice: { t: '{vo} で しゃべる', basic: 1, def: { vo: null }, short: 'こえで しゃべる' },
  hide: { t: 'きえる', basic: 1 },
  page: { t: '{pg} へ いく', basic: 1, def: { pg: 'next' }, short: 'ページを かえる' },
  show: { t: 'でてくる' },
  henshin: { t: '{im} に へんしんする', def: { im: null }, short: 'へんしんする' },
  big: { t: 'おおきく なる' },
  small: { t: 'ちいさく なる' },
  warp: { t: '{wp} へ ワープ', def: { wp: 'any' }, short: 'ワープする' },
  finger: { t: 'ゆびで {fg} うごかせる', def: { fg: 'x' }, short: 'ゆびで うごかせる' },
  score: { t: '{sc}', def: { sc: '1' }, short: 'てんを ふやす・へらす' },
  wait: { t: '{sec} まつ', def: { sec: '1' }, short: 'まつ' },
  end: { t: '{end} で おわる', def: { end: 'clear' }, short: 'ゲームを おわる' },
};
const PHRASES = ['こんにちは！', 'やったー！', 'せいかい！', 'ざんねん…', 'まってー！', 'おいしい！', 'たすけて！', 'またね！'];

// ---------- みほん ----------
let _n = 0;
const T = (img, name, x, y, s, rules = []) => ({ id: 't' + (++_n), k: 'img', img: 'st:' + img, name, x, y, s, rules });
const TX = (text, x, y, s, rules = [], color = '#2b2a4c') => ({ id: 't' + (++_n), k: 'text', text, color, name: text, x, y, s, rules });
const R = (w, ...dos) => ({ w: typeof w === 'string' ? { c: w } : w, d: dos.map(d => typeof d === 'string' ? { c: d } : d) });
const D = (c, a) => ({ c, ...DOS[c].def, ...a });

const SAMPLES = {
  ehon() {
    return { name: 'ひよこの おさんぽ', nav: true, pages: [
      { bg: 'sc:kusa', time: 0, things: [
        TX('ひよこの おさんぽ', 500, 90, 64),
        T('hana', 'はな', 780, 540, 190, [R('tap', D('spin'), D('sound', { snd: 'kira' }))]),
        T('hiyoko', 'ひよこ', 200, 510, 220, [R('start', D('say', { text: 'おさんぽに いくよ！' }), D('move', { dist: 'm', sp: '1' })), R('tap', D('jump'), D('sound', { snd: 'pyon' }))]),
      ] },
      { bg: 'sc:umi', time: 0, things: [
        TX('うみの なかを のぞいたよ', 500, 80, 52),
        T('sakana', 'さかな', 700, 280, 240, [R('always', D('move', { dir: 'l', dist: 'e', sp: '1' }), D('warp', { wp: 'side' })), R('tap', D('spin'), D('say', { text: 'こんにちは！' }))]),
        T('hiyoko', 'ひよこ', 300, 510, 180, [R('tap', D('jump'), D('say', { text: 'おさかなだ！' }))]),
      ] },
      { bg: 'sc:yoru', time: 0, things: [
        TX('よるに なりました', 400, 80, 56, [], '#ffffff'),
        T('hoshi', 'ほし', 560, 260, 130, [R('tap', D('sound', { snd: 'kira' }), D('path', { path: [[0, 0], [60, 60], [150, 100], [250, 110], [360, 100]], sp: '3' }), D('warp', { wp: 'home' }))]),
        T('neko', 'ねこ', 700, 520, 210, [R('tap', D('say', { text: 'おやすみ〜' }))]),
        T('hiyoko', 'ひよこ', 320, 530, 190, [R('start', D('say', { text: 'おやすみなさい' }))]),
      ] },
    ] };
  },
  quiz() {
    const no = () => [R('tap', D('sound', { snd: 'bubu' }), D('say', { text: 'ざんねん…' }))];
    const yes = () => [R('tap', D('sound', { snd: 'pinpon' }), D('score', {}), D('jump'), D('say', { text: 'せいかい！' }), D('page', {}))];
    return { name: 'なかまの クイズ', nav: false, pages: [
      { bg: 'sc:kiiro', time: 0, things: [TX('たべものは どれ？', 500, 110, 72), T('kuruma', 'くるま', 200, 420, 220, no()), T('ringo', 'りんご', 500, 420, 220, yes()), T('booru', 'ボール', 800, 420, 200, no())] },
      { bg: 'sc:ao', time: 0, things: [TX('そらを とぶのは どれ？', 500, 110, 68), T('roketto', 'ロケット', 200, 420, 240, yes()), T('ie', 'いえ', 500, 420, 220, no()), T('ki', 'き', 800, 420, 220, no())] },
      { bg: 'sc:pinku', time: 0, things: [TX('うみに いるのは どれ？', 500, 110, 68), T('neko', 'ねこ', 200, 420, 220, no()), T('hana', 'はな', 500, 420, 220, no()), T('sakana', 'さかな', 800, 420, 230, yes())] },
      { bg: 'sc:sora', time: 0, things: [TX('ぜんぶ せいかい！', 500, 200, 84), T('hiyoko', 'ひよこ', 500, 460, 260, [R('start', D('sound', { snd: 'pa' }), D('jump'), D('jump'), D('end', {}))])] },
    ] };
  },
  catch() {
    const kago = T('kago', 'かご', 500, 590, 190, [R('start', D('finger', {})), R('timeup', D('sound', { snd: 'pa' }), D('end', { end: 'over' }))]);
    const fall = sp => R('always', D('move', { dir: 'd', dist: 'e', sp }), D('warp', { wp: 'top' }));
    const got = () => R({ c: 'hit', who: kago.id }, D('sound', { snd: 'pi' }), D('score', {}), D('warp', { wp: 'top' }));
    return { name: 'りんご キャッチ', nav: false, pages: [
      { bg: 'sc:kusa', time: 30, things: [
        T('ringo', 'りんご', 260, 120, 120, [fall('2'), got()]),
        T('banana', 'バナナ', 700, 40, 130, [fall('2'), got()]),
        T('obake', 'おばけ', 480, 60, 130, [fall('1'), R({ c: 'hit', who: kago.id }, D('sound', { snd: 'bubu' }), D('score', { sc: '-1' }), D('warp', { wp: 'top' }))]),
        kago,
      ] },
    ] };
  },
};
