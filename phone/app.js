'use strict';
// L&E for phones. Everything happens on the phone: clips are never sent anywhere.
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), any = l => l[Math.floor(Math.random() * l.length)], wait = ms => new Promise(r => setTimeout(r, ms));
const STYLES = {
  memes: { name: 'Memes', says: 'Words, a sticker and a sound on every big moment.' },
  aura: { name: 'Aura', says: 'Black and white, then the color comes back on the hit.' },
  clean: { name: 'Clean', says: 'Just the zooms, slow motion and the beat.' }
};
const BEATS = { phonk: { name: 'Phonk', bpm: 130 }, trap: { name: 'Trap', bpm: 140 }, chill: { name: 'Chill', bpm: 92 }, none: { name: 'None', bpm: 120 } };
const WIN = { words: ['SIT DOWN', 'GOODNIGHT', 'TOO EASY', 'CLIPPED', 'ONE PUMPED', 'STAY DOWN', 'IM SO LOCKED', 'NEXT'], stickers: ['big-w', 'too-easy', 'goodnight', 'sit-down', 'one-pumped', 'cooked', 'skill-issue'], sounds: ['air-horn', 'level-up', 'victory'] };
const FAIL = { words: ['BRO WHAT', 'IM COOKED', 'BACK TO LOBBY', 'NOT LIKE THIS', 'WHY ME'], stickers: ['rip', 'lag', 'bro-what', 'back-to-lobby', 'skill-issue'], sounds: ['sad-trombone', 'wrong-buzzer', 'record-scratch'] };
const S = { clips: [], style: 'memes', beat: 'phonk', busy: false, running: null, file: null };
try { const o = JSON.parse(localStorage.le || '{}'); if (STYLES[o.style]) S.style = o.style; if (BEATS[o.beat]) S.beat = o.beat; $('fit').checked = !!o.fit; } catch (e) { }
const keep = () => { try { localStorage.le = JSON.stringify({ style: S.style, beat: S.beat, fit: $('fit').checked }); } catch (e) { } };

// ---------- pictures and sounds
const art = {}; function sticker(n) { return art[n] || (art[n] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete art[n]; no(new Error('sticker ' + n)); }; i.src = PACK.stickers[n]; })); }
for (const i of document.querySelectorAll('.fan img')) i.src = PACK.stickers[i.dataset.s];
let ac; const audio = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
const heard = {}; function sound(n) { return heard[n] || (heard[n] = decode(Uint8Array.from(atob(PACK.sounds[n]), x => x.charCodeAt(0)).buffer).catch(e => { delete heard[n]; throw e; })); }
const decode = b => new Promise((ok, no) => { const p = audio().decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); });

// ---------- a video that is ready to be drawn. Phones only show a frame after the video has played once
const on = (x, good, ms) => new Promise((ok, no) => { const t = setTimeout(() => end(no, new Error(good + ' took too long')), ms), yes = () => end(ok), bad = () => end(no, new Error('this phone can\'t play the clip')), end = (f, v) => { clearTimeout(t); x.removeEventListener(good, yes); x.removeEventListener('error', bad); f(v); }; x.addEventListener(good, yes); x.addEventListener('error', bad); });
async function open(url) { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.className = 'hid'; v.setAttribute('playsinline', ''); document.body.append(v); try { const ready = on(v, 'loadeddata', 20000); v.src = url; v.load(); await ready; try { await v.play(); v.pause(); } catch (e) { } return v; } catch (e) { shut(v); throw e; } }
async function seek(v, t) { t = clamp(t, 0, Math.max(0, v.duration - .05)); if (Math.abs(v.currentTime - t) < .01 && v.readyState > 1) return; const p = on(v, 'seeked', 6000); v.currentTime = t; await p; }
function shut(v) { if (!v) return; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }

// ---------- adding clips
$('files').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = ''; if (!files.length || S.busy) return; busy(true); audio(); let bad = 0, n = 0; const room = 8 - S.clips.length, use = files.slice(0, room); show(true);
  for (const f of use) { says('Finding the big moment, clip ' + ++n + ' of ' + use.length); try { S.clips.push(await load(f)); list(); } catch (x) { console.warn(x); bad++; } }
  busy(false); list(); if (bad) says(bad === 1 ? 'One clip wouldn\'t open on this phone.' : bad + ' clips wouldn\'t open on this phone.'); else if (files.length > use.length) says('That\'s the most it can use: 8 clips.');
});
async function load(f) {
  const c = { url: URL.createObjectURL(f), fail: false, sound: null, loud: [] }; let v;
  try {
    v = await open(c.url); c.dur = v.duration; c.w = v.videoWidth; c.h = v.videoHeight; if (!c.w || !isFinite(c.dur) || c.dur < 1) throw new Error('no picture');
    if (f.size < 4e8) try { c.sound = await decode(await f.arrayBuffer()); } catch (e) { }
    listen(c); if (/DVR/.test(f.name) && c.dur > 19 && c.dur < 21.5) c.at = 14.85; pickWords(c); await frame(c, v); return c;
  } catch (e) { URL.revokeObjectURL(c.url); throw e; } finally { shut(v); }
}
// the big moment is where it suddenly gets loud compared to the two seconds before
function listen(c) {
  c.at = c.dur * .65; if (!c.sound) return; const d = c.sound.getChannelData(0), step = Math.floor(c.sound.sampleRate / 10), v = []; for (let i = 0; i + step <= d.length; i += step) { let e = 0; for (let k = 0; k < step; k += 4) e += d[i + k] * d[i + k]; v.push(Math.sqrt(e / (step / 4))); }
  const top = Math.max(...v, 1e-6); c.loud = v.map(x => x / top); if (top < .003) return; let best = -1; for (let i = 10; i < v.length - 6; i++) { let was = 0, now = 0; for (let k = Math.max(0, i - 20); k < i; k++) was += v[k]; was /= Math.min(20, i); for (let k = 0; k < 4; k++) now += v[i + k] / 4; const late = (i / v.length - .72) / .2, s = (now - was * .8) * (.35 + .65 * Math.exp(-late * late)); if (s > best) { best = s; c.at = i / 10; } }
}
function pickWords(c) { const p = c.fail ? FAIL : WIN, taken = S.clips.filter(x => x !== c), free = (l, k) => { const o = l.filter(x => !taken.some(t => t[k] === x) && x !== c[k]); return any(o.length ? o : l); }; c.words = free(p.words, 'words'); c.sticker = free(p.stickers.filter(s => s.replace(/-/g, ' ') !== c.words.toLowerCase()), 'sticker'); c.noise = free(p.sounds, 'noise'); }
async function frame(c, v) { await seek(v, c.at); const k = document.createElement('canvas'); k.width = 640; k.height = 360; const x = k.getContext('2d'), s = Math.max(640 / c.w, 360 / c.h); x.drawImage(v, (640 - c.w * s) / 2, (360 - c.h * s) / 2, c.w * s, c.h * s); c.shot = k; }

// ---------- the list
function show(work) { $('empty').hidden = work; $('work').hidden = !work; $('bar').hidden = !work; }
function busy(b) { S.busy = b; $('make').disabled = b || !S.clips.length; }
const says = t => { $('says').textContent = t; };
function total() { const b = 60 / BEATS[S.beat].bpm; return S.clips.length * 8 * b; }
function list() {
  if (!S.clips.length && !S.busy) { show(false); return; } $('count').textContent = S.clips.length + (S.clips.length === 1 ? ' clip' : ' clips'); if (!S.busy) says('Your Short will be about ' + Math.round(total()) + ' seconds.'); $('make').disabled = S.busy || !S.clips.length;
  $('clips').replaceChildren(...S.clips.map(c => c.li || (c.li = card(c)))); S.clips.forEach(paint);
}
function el(tag, cls, text) { const x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; }
function card(c) {
  const li = el('li'), pic = el('canvas', 'pic'), wave = el('canvas', 'wave'), tools = el('div', 'tools'), words = el('input', 'words'), row = el('div', 'row'), kind = el('button', 'quiet'), mix = el('button', 'quiet', 'New sticker'), out = el('button', 'quiet', 'Remove');
  pic.width = 640; pic.height = 360; c.pic = pic; c.wave = wave; c.input = words; c.kind = kind; c.mix = mix; pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', 'The big moment in this clip'); wave.tabIndex = 0; wave.setAttribute('role', 'slider'); wave.setAttribute('aria-label', 'Big moment'); wave.setAttribute('aria-valuemin', 0); wave.setAttribute('aria-valuemax', c.dur.toFixed(1));
  words.maxLength = 24; words.setAttribute('aria-label', 'Words on the hit'); words.oninput = () => { c.words = words.value; };
  kind.onclick = () => { c.fail = !c.fail; pickWords(c); paint(c); }; mix.onclick = () => { const w = c.words; pickWords(c); c.words = w; paint(c); }; out.onclick = () => { S.clips = S.clips.filter(x => x !== c); shut(c.v); URL.revokeObjectURL(c.url); list(); };
  const go = t => { c.at = clamp(t, .1, c.dur - .1); paint(c); scrub(c); }, at = e => { const r = wave.getBoundingClientRect(); go((e.clientX - r.left) / r.width * c.dur); };
  wave.onpointerdown = e => { wave.setPointerCapture(e.pointerId); at(e); }; wave.onpointermove = e => { if (wave.hasPointerCapture(e.pointerId)) at(e); }; wave.onkeydown = e => { const d = { ArrowLeft: -.1, ArrowRight: .1 }[e.key]; if (d) { e.preventDefault(); go(c.at + d); } };
  row.append(kind, mix, out); tools.append(words, row); li.append(pic, wave, tools); return li;
}
let last; async function scrub(c) { c.want = c.at; if (c.moving) return; c.moving = true; try { if (last && last !== c) { shut(last.v); last.v = null; } last = c; if (!c.v) c.v = await open(c.url); while (c.want != null) { const t = c.want; c.want = null; await seek(c.v, t); const x = c.shot.getContext('2d'), s = Math.max(640 / c.w, 360 / c.h); x.drawImage(c.v, (640 - c.w * s) / 2, (360 - c.h * s) / 2, c.w * s, c.h * s); paint(c); } } catch (e) { console.warn(e); } c.moving = false; }
const clock = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
async function paint(c) {
  if (!c.pic) return; const memes = S.style === 'memes'; c.input.hidden = c.mix.hidden = !memes; if (document.activeElement !== c.input) c.input.value = c.words; c.kind.textContent = c.fail ? 'It\'s a fail' : 'It\'s a win'; c.kind.setAttribute('aria-pressed', !c.fail); c.kind.hidden = !memes;
  const x = c.pic.getContext('2d'); x.drawImage(c.shot, 0, 0); x.fillStyle = '#0b0d08d9'; x.font = '600 24px Archivo,sans-serif'; const t = 'Hits at ' + clock(c.at), w = x.measureText(t).width; x.beginPath(); if (x.roundRect) x.roundRect(14, 302, w + 28, 44, 12); else x.rect(14, 302, w + 28, 44); x.fill(); x.fillStyle = '#fff'; x.fillText(t, 28, 332);
  const g = c.wave, W = g.width = Math.round((g.clientWidth || 360) * 2), H = g.height = 128, y = g.getContext('2d'), n = 72, p = c.at / c.dur; for (let i = 0; i < n; i++) { let m = 0; if (c.loud.length) for (let k = Math.floor(i / n * c.loud.length); k < Math.max(Math.floor((i + 1) / n * c.loud.length), Math.floor(i / n * c.loud.length) + 1); k++) m = Math.max(m, c.loud[k] || 0); const h = 6 + m * (H - 34); y.fillStyle = Math.abs((i + .5) / n - p) < 1.6 / c.dur ? '#b3c960' : '#4d5636'; y.fillRect(i * W / n + 2, (H - h) / 2, W / n - 4, h); }
  y.fillStyle = '#fff'; y.fillRect(p * W - 3, 0, 6, H); y.beginPath(); y.arc(clamp(p * W, 14, W - 14), H / 2, 14, 0, 7); y.fill(); g.setAttribute('aria-valuenow', c.at.toFixed(1)); g.setAttribute('aria-valuetext', clock(c.at));
  if (memes) try { const i = await sticker(c.sticker), h = 150, q = i.width / i.height * h; if (S.style === 'memes') x.drawImage(i, 626 - q, 14, q, h); } catch (e) { }
}
function options(box, all, key, then) { for (const k in all) { const b = el('button', '', all[k].name); b.onclick = () => { S[key] = k; keep(); then(); }; b.dataset.k = k; $(box).append(b); } }
function lit() { for (const [box, key] of [['styles', 'style'], ['beats', 'beat']]) for (const b of $(box).children) b.setAttribute('aria-pressed', b.dataset.k === S[key]); $('styleSays').textContent = STYLES[S.style].says; if (S.clips.length) list(); }
options('styles', STYLES, 'style', lit); options('beats', BEATS, 'beat', lit); lit(); $('fit').onchange = keep;

// ---------- the beat, made from scratch so it's free to post. Quiet until the first hit, then it drops
async function music(kind, len) {
  if (kind === 'none') return null; const sr = 44100, o = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(len * sr), sr), b = 60 / BEATS[kind].bpm, drop = 4, beats = Math.ceil(len / b), out = o.createGain(); out.connect(o.destination);
  const nb = o.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1; const bend = o.createWaveShaper(), cv = new Float32Array(513); for (let i = 0; i < 513; i++) cv[i] = Math.tanh((i / 256 - 1) * 3.2); bend.curve = cv; bend.connect(out);
  const env = (t, a, d, to) => { const g = o.createGain(); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(to || out); return g; };
  const tone = (t, type, f, a, d, to, f2, slide) => { if (t >= len) return; const s = o.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t); if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + slide); s.connect(env(t, a, d, to)); s.start(t); s.stop(t + d); };
  const hiss = (t, type, f, a, d) => { if (t >= len) return; const s = o.createBufferSource(), q = o.createBiquadFilter(); s.buffer = nb; q.type = type; q.frequency.value = f; s.connect(q); q.connect(env(t, a, d)); s.start(t, Math.random() * .5); s.stop(t + d); };
  const kick = t => tone(t, 'sine', 160, .95, .28, bend, 46, .09), snare = t => { hiss(t, 'bandpass', 1900, .75, .17); tone(t, 'triangle', 210, .35, .1); }, hat = (t, a) => hiss(t, 'highpass', 8500, a, .045), bass = (t, n, d) => tone(t, 'sine', 55 * Math.pow(2, n / 12), .62, d, bend);
  const bell = (t, n, a) => { const f = 554 * Math.pow(2, n / 12); tone(t, 'square', f, a, .2); tone(t, 'square', f * 1.48, a * .6, .14); };
  const line = [0, 0, 3, 0, 5, 3, 0, -2], roots = [0, 0, -4, -2], chords = [[0, 3, 7, 10], [-4, 0, 3, 7]];
  for (let i = 0; i < beats; i++) {
    const t = i * b, bar = Math.floor(i / 4), n = i % 4, full = i >= drop, r = roots[bar % 4];
    if (kind === 'phonk') { bell(t, line[(i * 2) % 8], full ? .13 : .06); bell(t + b / 2, line[(i * 2 + 1) % 8], full ? .11 : .05); if (full) { kick(t); if (n % 2) snare(t); bass(t + b / 2, r, b * .9); } hat(t, .16); hat(t + b / 2, .3); if (full) hat(t + b * .75, .14); }
    if (kind === 'trap') { if (full) { if (n === 0) { kick(t); bass(t, r, b * 2.2); } if (n === 2) { snare(t); kick(t + b * .75); bass(t + b * .75, r + 3, b); } } const roll = full && n === 3 ? 6 : 4; for (let k = 0; k < roll; k++) hat(t + k * b / roll, k ? .13 : .24); tone(t, 'triangle', 440 * Math.pow(2, (r + [0, 7, 3, 10][n]) / 12), full ? .16 : .09, b * 1.4); }
    if (kind === 'chill') { if (n === 0) for (const c of chords[bar % 2]) tone(t, 'triangle', 220 * Math.pow(2, c / 12), .11, b * 4.2); if (full) { if (n === 0 || n === 2) kick(t + (n === 2 ? b * .5 : 0)); if (n % 2) snare(t); bass(t, chords[bar % 2][0], b * .9); } hat(t, .09); hat(t + b * .58, .12); }
  }
  return o.startRendering().then(x => x);
}

// ---------- drawing one frame. x is seconds into this clip's part, hit is when the moment lands
const small = document.createElement('canvas'); small.width = 18; small.height = 32; const ARMY = '#4b5320';
const out3 = p => 1 - Math.pow(1 - clamp(p, 0, 1), 3), punch = p => { p = clamp(p, 0, 1); return 1 + .75 * Math.pow(1 - p, 3) * Math.cos(p * 5); };
function letters(g, text, cx, cy, W, k, alpha, glow, size) {
  text = text.trim().toUpperCase(); if (!text) return; const w = text.split(/\s+/); let lines = [text]; if (text.length > 10 && w.length > 1) { let best = 1, d = 99; for (let i = 1; i < w.length; i++) { const x = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (x < d) { d = x; best = i; } } lines = [w.slice(0, best).join(' '), w.slice(best).join(' ')]; }
  let px = (size || .165) * W; g.font = px + 'px Anton,Impact,sans-serif'; const wide = Math.max(...lines.map(l => g.measureText(l).width)); px = Math.min(px, px * W * .8 / wide); g.save(); g.globalAlpha = clamp(alpha, 0, 1); g.translate(cx, cy); g.transform(1, 0, -.18, 1, 0, 0); g.rotate(-.05); g.scale(k, k); g.font = px + 'px Anton,Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * px * 1.12; if (glow) { g.shadowColor = glow; g.shadowBlur = px * .35; g.strokeStyle = '#000'; g.lineWidth = px * .1; g.strokeText(l, 0, y); g.shadowBlur = 0; g.fillStyle = '#fff'; } else { g.strokeStyle = '#000'; g.lineWidth = px * .3; g.strokeText(l, 0, y); g.strokeStyle = '#fff'; g.lineWidth = px * .17; g.strokeText(l, 0, y); g.fillStyle = ARMY; } g.fillText(l, 0, y); }); g.restore();
}
function draw(g, j, s, x) {
  const W = g.canvas.width, H = g.canvas.height, v = s.v, c = s.c, a = x - j.hit, aura = j.style === 'aura'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); if (!v || v.readyState < 2) return;
  let z = a < 0 ? 1.02 + .07 * Math.pow(clamp(x / j.hit, 0, 1), 2) + (s.i ? .16 * (1 - out3(x / .2)) : 0) : 1.1 + .24 * Math.exp(-a * 5); const sh = a >= 0 && a < .4 ? (1 - a / .4) * W * .014 : 0, dx = sh * Math.sin(a * 75), dy = sh * Math.cos(a * 61);
  if (j.fit && c.w / c.h > W / H * 1.05) { const q = small.getContext('2d'), m = Math.max(18 / c.w, 32 / c.h); q.drawImage(v, (18 - c.w * m) / 2, (32 - c.h * m) / 2, c.w * m, c.h * m); g.imageSmoothingEnabled = true; g.drawImage(small, -W * .05, -H * .05, W * 1.1, H * 1.1); g.fillStyle = '#0007'; g.fillRect(0, 0, W, H); const f = W / c.w * (z - .02); g.drawImage(v, (W - c.w * f) / 2 + dx, (H - c.h * f) / 2 + dy, c.w * f, c.h * f); }
  else { const f = Math.max(W / c.w, H / c.h) * z * (c.w > c.h ? 1.075 : 1); g.drawImage(v, (W - c.w * f) / 2 + dx, (H - c.h * f) / 2 + dy, c.w * f, c.h * f); }
  if (aura) { if (a < 0) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, W, H); } else { g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.fillStyle = '#66752a'; g.fillRect(0, 0, W, H); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const r = j.shade || (j.shade = shade(g, W, H)); g.fillStyle = r; g.fillRect(0, 0, W, H); }
  if (a >= 0 && a < .16) { g.globalAlpha = .5 * (1 - a / .16); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  if (s.i === 0 && j.title && x < j.hit - .1) letters(g, j.title, W / 2, H * .24, W, punch(x / .3), Math.min(x / .1, (j.hit - .1 - x) / .18), aura ? '#b3c960' : '');
  const end = j.len - .12; if (j.style === 'memes' && a >= 0) { letters(g, c.words || '', W / 2, H * .24, W, punch(a / .26), Math.min(1, (end - x) / .1), ''); const q = a - j.beat * 1.5; if (q > 0 && s.art) { const k = punch(q / .3), h = Math.min(H * .2, W * .7 * s.art.height / s.art.width), w = h * s.art.width / s.art.height; g.save(); g.globalAlpha = clamp((end - x) / .1, 0, 1); g.translate(W / 2, H * .7); g.rotate(.05 * Math.sin(q * 9)); g.scale(k, k); g.drawImage(s.art, -w / 2, -h / 2, w, h); g.restore(); } }
  if (aura && a >= 0) letters(g, '+' + Math.round(1000 * (s.i + out3(a / .5))) + ' AURA', W / 2, H * .24, W, punch(a / .26), Math.min(1, (end - x) / .1), '#b3c960', .15);
  const left = j.total - (s.at + x); if (left < .35) { g.globalAlpha = 1 - clamp(left / .35, 0, 1); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
}
function shade(g, W, H) { const r = g.createRadialGradient(W / 2, H / 2, W * .45, W / 2, H / 2, H * .62); r.addColorStop(0, '#0000'); r.addColorStop(1, '#000b'); return r; }

// ---------- making it. It plays through once while it records
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const kindOf = () => window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null;
class Stop extends Error { }
async function make() {
  if (S.running || !S.clips.length) return; const type = kindOf(); if (!type) { says('This browser can\'t make videos. Update your phone, or try Safari or Chrome.'); return; }
  const ctx = audio(); const woke = ctx.resume(); if (last) { shut(last.v); last.v = null; } S.file = null; $('result').hidden = true; $('screen').hidden = false; $('making').hidden = false; $('done').hidden = true; $('stage').hidden = false; document.body.style.overflow = 'hidden'; meter(0, 'Getting ready'); let lock; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { }
  try { await woke; await document.fonts.load('80px Anton').catch(() => { }); let r = await run(type, 1080, 1920); if (!r) r = await run(type, 720, 1280); finish(r, type); }
  catch (e) { if (!(e instanceof Stop)) console.error(e); close(); says(e instanceof Stop ? e.message || 'Stopped.' : 'That didn\'t work: ' + (e.message || 'something went wrong') + '. Try again.'); }
  finally { S.running = null; try { if (lock) await lock.release(); } catch (e) { } }
}
const meter = (p, t) => { $('meter').style.transform = 'scaleX(' + clamp(p, 0, 1) + ')'; if ($('progressSays').textContent !== t) $('progressSays').textContent = t; };
async function run(type, W, H) {
  const b = 60 / BEATS[S.beat].bpm, j = { style: S.style, beat: b, hit: 4 * b, slow: 1.5 * b, len: 8 * b, title: $('title').value, fit: $('fit').checked, stop: '' }; const segs = S.clips.map((c, i) => ({ c, i, at: i * j.len })); j.total = segs.length * j.len; S.running = j; const ok = () => { if (j.stop) throw new Stop(j.stop); };
  const ctx = audio(), nodes = []; let rec, wire, frameNo = 0, raf = 0;
  const src = (s, x) => { const m = s.c.at; return x < j.hit ? m - j.hit + x : x < j.hit + j.slow ? m + (x - j.hit) * .5 : m + j.slow * .5 + (x - j.hit - j.slow); };
  const prep = s => s && !s.p ? (s.p = open(s.c.url).then(async v => { await seek(v, src(s, 0) - .05); s.v = v; if (j.over) shut(v); })) : s && s.p;
  try {
    const names = ['whoosh', 'kill-hit', 'big-impact', 'suspense-riser']; if (j.style === 'memes') for (const s of segs) names.push(s.c.noise); const got = {}; await Promise.all(names.map(async n => { try { got[n] = await sound(n); } catch (e) { console.warn(e); } })); if (j.style === 'memes') for (const s of segs) s.art = await sticker(s.c.sticker).catch(() => null);
    const tune = await music(S.beat, j.total); ok(); await prep(segs[0]); prep(segs[1]) && await segs[1].p.catch(() => { }); ok();
    const can = $('screen'); can.width = W; can.height = H; const g = can.getContext('2d', { alpha: false }); draw(g, j, segs[0], 0);
    const mix = ctx.createDynamicsCompressor(); mix.threshold.value = -9; mix.ratio.value = 12; mix.attack.value = .003; mix.release.value = .12; const end = ctx.createMediaStreamDestination(); mix.connect(end); mix.connect(ctx.destination); wire = mix; const t0 = ctx.currentTime + .25;
    const play = (buf, at, vol, from, stop) => { if (!buf) return null; const n = ctx.createBufferSource(), v = ctx.createGain(); n.buffer = buf; v.gain.value = vol; n.connect(v); v.connect(mix); n.start(t0 + at, from || 0); if (stop) n.stop(t0 + stop); nodes.push(n); return { n, v }; };
    play(tune, 0, S.beat === 'chill' ? .6 : .5); segs.forEach(s => {
      if (s.c.sound) { const early = Math.max(0, j.hit - s.c.at), p = play(s.c.sound, s.at + early, 0, Math.max(0, s.c.at - j.hit), s.at + j.len), q = p.v.gain, r = p.n.playbackRate; q.setValueAtTime(0, t0 + s.at + early); q.linearRampToValueAtTime(.8, t0 + s.at + early + .06); q.setValueAtTime(.8, t0 + s.at + j.len - .08); q.linearRampToValueAtTime(0, t0 + s.at + j.len); r.setValueAtTime(.5, t0 + s.at + j.hit); r.setValueAtTime(1, t0 + s.at + j.hit + j.slow); }
      if (s.i) play(got.whoosh, s.at - .08, .5); play(got['kill-hit'], s.at + j.hit, .7); if (j.style === 'aura') play(got['big-impact'], s.at + j.hit, .6); if (j.style === 'memes') play(got[s.c.noise], s.at + j.hit + j.beat * 1.5, .42); });
    const stream = can.captureStream(30); for (const t of end.stream.getAudioTracks()) stream.addTrack(t); const bits = []; rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: W > 1000 ? 12e6 : 7e6, audioBitsPerSecond: 160000 }); rec.ondataavailable = e => { if (e.data.size) bits.push(e.data); }; const ended = new Promise((yes, no) => { rec.onstop = yes; rec.onerror = e => no(e.error || new Error('recording stopped')); });
    const slowPhone = await new Promise((yes, no) => { let seen = 0, begun = false; const tick = () => { try {
        ok(); raf = requestAnimationFrame(tick); const t = ctx.currentTime - t0; if (!begun && t > -.06) { begun = true; rec.start(500); } if (t < -.06) { draw(g, j, segs[0], 0); return; }
        if (t >= j.total) { cancelAnimationFrame(raf); yes(false); return; } const i = clamp(Math.floor(t / j.len), 0, segs.length - 1), s = segs[i], x = Math.max(0, t - s.at); if (i !== seen) { shut(segs[seen].v); segs[seen].v = null; seen = i; } prep(segs[i + 1]);
        for (const q of [s, segs[i + 1]]) if (q && q.v) { const y = t - q.at, want = src(q, y); if (y > -.1 && want >= -.1 && want < q.c.dur - .06) { const rate = y >= j.hit && y < j.hit + j.slow ? .5 : 1, off = want - q.v.currentTime; if (q.v.paused && !q.going) { q.going = true; q.v.play().catch(() => { }).then(() => { q.going = false; }); } if (Math.abs(off) > .3 && !q.v.seeking) q.v.currentTime = Math.max(0, want + .05); const r = rate * (Math.abs(off) > .05 ? 1 + clamp(off * 1.2, -.2, .2) : 1); if (Math.abs(q.v.playbackRate - r) > .04) q.v.playbackRate = r; } }
        draw(g, j, s, x); frameNo++; meter(t / j.total, 'Making your Short, ' + (n => n + (n === 1 ? ' second left' : ' seconds left'))(Math.max(1, Math.ceil(j.total - t)))); if (W > 1000 && t > 1.6 && !j.checked) { j.checked = true; j.fps = frameNo / t; if (j.fps < 20) { cancelAnimationFrame(raf); yes(true); } } } catch (e) { cancelAnimationFrame(raf); no(e); } }; raf = requestAnimationFrame(tick); });
    if (slowPhone) { if (rec.state !== 'inactive') rec.stop(); return null; } rec.stop(); await ended; j.fps = frameNo / j.total; S.fps = j.fps; return new Blob(bits, { type: type.split(';')[0] });
  } finally { j.over = true; cancelAnimationFrame(raf); if (rec && rec.state !== 'inactive') try { rec.stop(); } catch (e) { } for (const n of nodes) try { n.stop(); } catch (e) { } if (wire) wire.disconnect(); for (const s of segs) shut(s.v); }
}
function finish(blob, type) { const name = ($('title').value.trim() || 'L&E Short').replace(/[\\/:*?"<>|]/g, '') + (type.includes('mp4') ? '.mp4' : '.webm'); S.file = new File([blob], name, { type: blob.type }); const v = $('result'); if (v.dataset.url) URL.revokeObjectURL(v.dataset.url); v.src = v.dataset.url = URL.createObjectURL(blob); v.hidden = false; $('screen').hidden = true; $('making').hidden = true; $('done').hidden = false; $('saveSays').textContent = S.beat === 'none' ? 'No music on it, so add a sound when you post it.' : ''; v.play().catch(() => { }); }
function close() { $('stage').hidden = true; document.body.style.overflow = ''; const v = $('result'); v.pause(); }
$('make').onclick = make; $('stop').onclick = () => { if (S.running) S.running.stop = 'Stopped.'; }; $('back').onclick = () => { close(); list(); }; $('shuffle').onclick = () => { $('result').pause(); for (const c of S.clips) pickWords(c); list(); make(); };
$('save').onclick = async () => { const f = S.file; if (!f) return; if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }); $('saveSays').textContent = 'Done.'; return; } catch (e) { if (e.name === 'AbortError') return; } } const a = el('a'); a.href = $('result').dataset.url; a.download = f.name; a.click(); $('saveSays').textContent = 'Saved to your downloads.'; };
document.addEventListener('visibilitychange', () => { if (document.hidden && S.running && !S.running.over) S.running.stop = 'It stopped because you left the app. Keep it open while it makes your Short.'; });

// ---------- home screen icon, and working without internet
let ask; const app = matchMedia('(display-mode:standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); $('install').hidden = app;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').onclick = async () => { if (ask) { ask.prompt(); ask = null; return; } $('howSays').textContent = ios ? '1. Open this page in Safari.\n2. Tap the Share button.\n3. Tap Add to Home Screen, then Add.' : '1. Tap the menu in the corner of your browser.\n2. Tap Add to Home screen or Install app.'; $('how').showModal(); };
$('howOk').onclick = () => $('how').close();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
