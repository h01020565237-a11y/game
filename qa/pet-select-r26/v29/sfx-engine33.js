// sfx-engine33.js — 효과음 출력 엔진 (무엇을 언제 낼지는 combat-audio31.js 가 정한다). 2026-12-15
// 1) 재료(음원 파일·합성음)를 시작 무음을 잘라 한 덩어리로 미리 섞어 둔다 → 연타해도 앞부분 무음 때문에 소리가 묻히지 않음
// 2) 출력: WebAudio 가 기본. 컨텍스트가 멈췄거나 쓸 수 없을 때만 <audio> 풀로 낸다.
// iOS 주의점 (같은 실수 반복 금지)
//  - <audio> 는 touchend/click 같은 '사용자 조작' 안에서 play() 해야 풀린다. pointerdown 은 조작으로 안 쳐 준다.
//  - audio.volume 을 무시한다(항상 100%). 크기 조절은 WAV 에 굽거나 WebAudio gain 으로.
//  - 전화·잠금 뒤 컨텍스트가 'interrupted' 이거나, 'running' 인데 시계가 안 가는 때가 있다.
(() => {
  'use strict';
  const RATE = 44100, VOICES = 24, POOL = 8;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const session = navigator.audioSession || null;   // Safari 16.4+ : 무음 스위치가 켜져 있어도 WebAudio 가 들리게 한다
  const files = new Map(), bank = new Map(), urls = new Map(), last = new Map(), live = new Set(), counts = {};
  let bus = null, busCtx = null, lastError = '', lastRoute = '';
  const on = () => typeof sound15 === 'undefined' || !!sound15;

  // ── 컨텍스트 ─────────────────────────────────────────────
  const clock = { t: -1, at: 0, stalled: false };
  function context() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { if (!audio15 || audio15.state === 'closed') audio15 = new AC(); return audio15; } catch (e) { lastError = e.name; return null; }
  }
  function healthy(ctx) {
    if (!ctx || ctx.state !== 'running') { clock.t = -1; return false; }
    const now = performance.now();
    if (clock.t < 0 || ctx.currentTime !== clock.t) { clock.t = ctx.currentTime; clock.at = now; clock.stalled = false; }
    else if (now - clock.at > 600) clock.stalled = true;
    return !clock.stalled;
  }
  function output(ctx) {   // 겹쳐도 찢어지지 않게 압축기 하나를 거친다
    if (busCtx === ctx && bus) return bus;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = .002; comp.release.value = .09;
    comp.connect(ctx.destination); bus = comp; busCtx = ctx; return bus;
  }
  function wake() {
    if (!on()) return;
    if (session) try { if (session.type !== 'playback') session.type = 'playback'; } catch (_) { }
    let ctx = context();
    if (ctx && ctx.state === 'running' && !healthy(ctx) && clock.stalled) {   // 시계가 멈춘 컨텍스트는 버리고 새로 만든다
      try { ctx.close(); } catch (_) { } audio15 = null; clock.t = -1; clock.stalled = false; ctx = context();
    }
    if (ctx && ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(e => { lastError = e.name || 'resume'; });
    if (ios || !ctx) openPool();
  }
  // pointerdown 은 컨텍스트 깨우기에만 도움이 되고 <audio> 는 풀지 못하므로 목록에서 뺀다
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on() && audio15 && audio15.state !== 'running' && audio15.state !== 'closed') Promise.resolve(audio15.resume()).catch(() => { }); });

  // ── 재료 섞기 ─────────────────────────────────────────────
  function load(path) {
    if (!files.has(path)) files.set(path, (async () => {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, r = await fetch(path); if (!r.ok) throw Error('sfx ' + r.status + ' ' + path);
      const data = await r.arrayBuffer(), ac = new OAC(1, 1, RATE);
      const buf = await new Promise((ok, no) => { const q = ac.decodeAudioData(data, ok, no); q?.then?.(ok, no); });
      return { a: buf.getChannelData(0), sr: buf.sampleRate };
    })());
    return files.get(path);
  }
  // layers: [{ file, from, len, rate, vol, at } | { synth(t, f, noise) => 값, len, vol, at }], peak = 완성된 소리의 최대 크기
  async function define(name, layers, peak = .9) {
    const src = await Promise.all(layers.map(l => l.file ? load(l.file).catch(e => { lastError = e.message; return null; }) : null));
    const out = new Float32Array(Math.ceil(RATE * Math.max(...layers.map(l => (l.at || 0) + l.len))));
    layers.forEach((l, k) => {
      const n = Math.floor(l.len * RATE), o = Math.floor((l.at || 0) * RATE), vol = l.vol ?? 1, s = src[k]; if (l.file && !s) return;
      let seed = 2911 + k * 97;
      for (let i = 0; i < n; i++) {
        const t = i / RATE, f = i / n, edge = Math.min(1, t * 900, (n - i) / (RATE * .018)); let v;
        if (s) { const q = ((l.from || 0) + t * (l.rate || 1)) * s.sr, j = Math.floor(q); v = (s.a[j] || 0) + ((s.a[j + 1] || 0) - (s.a[j] || 0)) * (q - j); }
        else { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; v = l.synth(t, f, seed / 2147483648 - 1); }
        out[o + i] += v * vol * edge;
      }
    });
    let m = 0; for (const v of out) m = Math.max(m, Math.abs(v));
    if (m) for (let i = 0; i < out.length; i++) out[i] *= peak / m;
    bank.set(name, { a: out, buf: null });
  }
  function wavURL(name) {
    if (urls.has(name)) return urls.get(name);
    const a = bank.get(name).a, b = new ArrayBuffer(44 + a.length * 2), v = new DataView(b);
    for (const [p0, s] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']]) for (let i = 0; i < s.length; i++) v.setUint8(p0 + i, s.charCodeAt(i));
    for (const [p0, n] of [[4, b.byteLength - 8], [16, 16], [24, RATE], [28, RATE * 2], [40, a.length * 2]]) v.setUint32(p0, n, true);
    for (const [p0, n] of [[20, 1], [22, 1], [32, 2], [34, 16]]) v.setUint16(p0, n, true);
    for (let i = 0; i < a.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a[i])) * 32767, true);
    const url = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); urls.set(name, url); return url;
  }

  // ── 출력 ─────────────────────────────────────────────────
  function web(name, vol, rate) {
    const ctx = context(); if (!healthy(ctx)) return false;
    if (live.size >= VOICES) { const old = live.values().next().value; live.delete(old); try { old.stop(); } catch (_) { } }   // 새 소리 우선
    try {
      const s = bank.get(name);
      if (!s.buf) { s.buf = ctx.createBuffer(1, s.a.length, RATE); s.buf.getChannelData(0).set(s.a); }
      const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = s.buf; n.playbackRate.value = rate; g.gain.value = vol;
      n.connect(g).connect(output(ctx)); live.add(n); n.onended = () => { live.delete(n); g.disconnect(); }; n.start(); lastRoute = 'web'; return true;
    } catch (e) { lastError = e.name; return false; }
  }
  const pool = []; let turn = 0;
  function openPool() {   // 반드시 사용자 조작 안에서만 부른다. 실패하면 다음 조작 때 다시 시도
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    const first = bank.keys().next().value; if (!first) return;
    while (pool.length < POOL) { const el = new Audio(); el.preload = 'auto'; el.playsInline = true; pool.push({ el, open: false, busy: false, used: 0 }); }
    for (const r of pool) {
      if (r.open || r.busy) continue; r.busy = true; const id = r.used; r.el.src = wavURL(first); r.el.muted = true;
      Promise.resolve(r.el.play()).then(() => { r.open = true; if (id === r.used) { r.el.pause(); r.el.muted = false; } }).catch(e => { lastError = e.name; r.el.muted = false; }).finally(() => { r.busy = false; });
    }
  }
  function media(name, vol) {
    const ready = pool.filter(r => r.open); if (!ready.length) return false;
    const r = ready.find(x => x.el.paused || x.el.ended) || ready[turn++ % ready.length]; r.used++;
    const url = wavURL(name); r.el.muted = false; r.el.volume = Math.min(1, vol); if (r.el.src !== url) r.el.src = url; else try { r.el.currentTime = 0; } catch (_) { }
    Promise.resolve(r.el.play()).catch(e => { if (e.name === 'NotAllowedError') r.open = false; lastError = e.name; });   // 막히면 다음 터치에서 다시 연다
    lastRoute = 'media'; return true;
  }
  // 무음 스위치를 이길 방법(audioSession)이 없는 구형 iOS 만 <audio> 우선
  const mediaFirst = ios && !session;
  function play(name, { vol = 1, rate = 1, channel = name, gap = 45 } = {}) {
    if (!on() || !bank.has(name)) return false;
    const now = performance.now(); if (now - (last.get(channel) ?? -1e4) < gap) return false;
    const ok = mediaFirst ? media(name, vol) || web(name, vol, rate) : web(name, vol, rate) || media(name, vol);
    if (ok) { last.set(channel, now); counts[channel] = (counts[channel] || 0) + 1; }
    return ok;
  }
  function mute() { for (const n of live) try { n.stop(); } catch (_) { } live.clear(); for (const r of pool) { r.used++; r.el.pause(); } }
  window.addEventListener('click', () => { if (!on()) mute(); });

  window.Sfx33 = { define, play, mute, wake, context, healthy: () => healthy(audio15), canRoute: !!session || !ios, status: () => ({ on: on(), ios, session: session?.type || '없음', context: audio15?.state || 'none', stalled: clock.stalled, pool: pool.filter(r => r.open).length, sounds: bank.size, route: lastRoute, error: lastError, counts: { ...counts } }) };
})();
