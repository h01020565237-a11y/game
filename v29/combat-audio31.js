// combat-audio31.js — 전투 효과음: 어떤 순간에 어떤 소리를 낼지. 피해·타이밍·입력은 바꾸지 않는다.
// 2026-12-15 다시 씀: 출력은 sfx-engine33.js. 소리를 바꾸려면 아래 SOUNDS / WEAPON 표만 고친다.
(() => {
  'use strict';
  const X = window.Sfx33, S = 'assets/sounds/', W = 'assets/weapon-feedback/';
  const sweep = (a, b) => { let ph = 0, t0 = 0; return (t, f) => { ph += 2 * Math.PI * (a + (b - a) * f) * Math.max(0, t - t0); t0 = t; return Math.sin(ph); }; };   // a→b Hz 로 미끄러지는 사인파
  const whoosh = (len, vol = 1) => { let lo = 0; return { len, vol, synth: (t, f, n) => { lo += .16 * (n - lo); return (n - lo) * Math.sin(Math.PI * f) ** 2; } }; };
  const thump = (a, b, len, vol = 1, at = 0) => { const s = sweep(a, b); return { len, vol, at, synth: (t, f) => s(t, f) * Math.exp(-5 * f) }; };
  const crack = (len, vol = 1, at = 0) => ({ len, vol, at, synth: (t, f, n) => n * Math.exp(-9 * f) });
  // from = 원본 앞쪽 무음/예비음을 건너뛸 위치(초). sword.flac 은 0.28초, hammer.flac 은 0.34초에 정점이 있다.
  const SOUNDS = {
    swing_punch: [[whoosh(.11)], .34],
    swing_blade: [[{ file: W + 'sword.flac', from: .13, len: .42 }, whoosh(.12, .25)], .55],
    swing_heavy: [[whoosh(.2), thump(120, 60, .2, .4)], .5],
    swing_magic: [[{ len: .14, synth: ((s) => (t, f, n) => (s(t, f) * .7 + n * .15) * Math.exp(-4 * f))(sweep(490, 1040)) }], .4],
    hit_punch: [[{ file: S + 'punch-001.flac', len: .16 }, { file: S + 'hit-001.flac', len: .12, vol: .55 }, thump(170, 70, .13, .5)], .92],
    hit_glove: [[{ file: S + 'boxer-custom.mp3', from: .085, len: .2, vol: 1.7 }, { file: S + 'hit-001.flac', len: .12, vol: .45 }, thump(150, 60, .14, .5)], .95],
    hit_blade: [[{ file: S + 'sword-001.flac', len: .2 }, { file: S + 'hit-001.flac', len: .12, vol: .7 }, thump(200, 80, .1, .35)], .85],
    hit_heavy: [[{ file: W + 'hammer.flac', from: .3, len: .5 }, { file: S + 'hit-001.flac', len: .12, vol: .5 }, thump(110, 45, .22, .6)], .97],
    hit_magic: [[{ file: S + 'impact-001.flac', len: .3, rate: 1.35 }, { file: S + 'hit-001.flac', len: .12, vol: .4, rate: 1.3 }], .75],
    finisher: [[{ file: S + 'impact-001.flac', len: .45, vol: 1.2 }, { file: S + 'hit-001.flac', len: .13, vol: .7, rate: .8 }, thump(120, 42, .26, .8)], .97],
    skill_hit: [[{ file: S + 'impact-001.flac', len: .32, vol: 1.2 }, { file: S + 'hit-001.flac', len: .12, vol: .6 }], .78],
    auto_hit: [[{ file: S + 'hit-001.flac', len: .11, rate: 1.12 }], .56],
    kill_pop: [[{ file: S + 'hit-001.flac', len: .10, rate: 1.38, vol: .85 }, crack(.045, .65), thump(210, 72, .11, .75)], .88],
    kill_elite: [[{ file: S + 'impact-001.flac', len: .34, rate: .95, vol: 1.15 }, crack(.08, .7), thump(140, 44, .22, .95)], .96],
    hurt: [[{ file: S + 'hit-001.flac', len: .13, rate: .72 }, thump(160, 62, .2, .9), crack(.05, .5)], .9],
    cast: [[{ len: .16, synth: ((s) => (t, f, n) => (s(t, f) * .6 + n * .18) * Math.exp(-4 * f))(sweep(490, 1040)) }], .42],
    shot: [[{ file: W + 'pistol.flac', len: .3 }], .7],
    shot_sniper: [[{ file: W + 'sniper.flac', len: .9 }], .85],
    // 지원 공격 (wave-strikes33.js)
    thunder: [[crack(.09, 1), { len: .6, at: .02, vol: .9, synth: ((lo) => (t, f, n) => { lo += .05 * (n - lo); return lo * 5 * Math.exp(-4 * f); })(0) }], .8],
    ice: [[{ len: .34, synth: ((a, b) => (t, f, n) => (a(t, f) * .5 + b(t, f) * .35 + n * .3 * Math.exp(-14 * f)) * Math.exp(-6 * f))(sweep(2100, 1500), sweep(3150, 2500)) }], .5],
    gust: [[{ len: .7, synth: ((lo) => (t, f, n) => { lo += (.04 + .1 * Math.sin(Math.PI * f)) * (n - lo); return lo * Math.sin(Math.PI * f); })(0) }], .55],
    boom: [[{ file: S + 'impact-001.flac', len: .6, rate: .75, vol: 1.3 }, thump(95, 35, .45, 1), crack(.16, .5)], .9],
  };
  for (const [name, [layers, peak]] of Object.entries(SOUNDS)) X.define(name, layers, peak).catch(e => console.warn('[sfx]', name, e));

  const base = w => typeof wbase30 === 'function' ? wbase30(w) : w;
  const KIND = { fist: 'punch', glove: 'glove', hammer: 'heavy', lionhammer: 'heavy', staff: 'magic', book: 'magic', tentacle: 'magic' };
  const kindOf = w => KIND[base(w)] || 'blade';
  const vary = (n = .07) => 1 - n + Math.random() * n * 2;   // 같은 소리가 기계처럼 반복되지 않게
  const swing = w => { const k = kindOf(w); return X.play('swing_' + (k === 'glove' ? 'punch' : k), { channel: 'swing', gap: 35, rate: vary() }); };
  function contact(w, heavy) {
    const ok = X.play('hit_' + kindOf(w), { channel: 'basic-hit', gap: 42, rate: vary() });
    if (heavy) X.play('finisher', { channel: 'finisher', gap: 90, vol: .8 });
    return ok;
  }

  const prevStrike = strike; strike = function () { if (!gun()) swing(weapon); return prevStrike.apply(this, arguments); };
  const prevGun = playGun15; playGun15 = function (w) {
    if (typeof sound15 !== 'undefined' && !sound15) return; const k = base(w);
    if ((k === 'rifle' || w === 'waterGun') && X.healthy()) return prevGun.apply(this, arguments);
    X.play(k === 'sniper' ? 'shot_sniper' : 'shot', { channel: 'gun', gap: 25, rate: vary(.03) });
  };
  const prevBasic = hitBasic; hitBasic = function (d, e, a, dx, dy, index, profile, heavy, finisher) {
    const n = e?.amounts?.length || 0, ok = prevBasic.apply(this, arguments);
    if (ok && e?.amounts?.length > n && e.amounts.at(-1) > 0) contact(e.weapon || weapon, heavy || finisher);
    return ok;
  };
  let skillChainT = 0, skillChainN = 0, killChainT = 0, killChainN = 0;
  const prevSkill = skillHit; skillHit = function (d, num) {
    const before = d?.hp, ok = prevSkill.apply(this, arguments);
    if (num > 0 && d?.hp < before) {
      const now = performance.now(); skillChainN = (now - skillChainT < 240) ? Math.min(6, skillChainN + 1) : 0; skillChainT = now;
      X.play('skill_hit', { channel: 'skill-hit', gap: 32, rate: vary(.04) * (1 + skillChainN * .045) });
    }
    return ok;
  };
  const prevAuto = autoHit14; autoHit14 = function (d, num) { const before = d?.hp, r = prevAuto.apply(this, arguments); if (num > 0 && d?.hp < before) X.play('auto_hit', { channel: 'auto-hit', gap: 55, rate: vary(.12) }); return r; };
  if (typeof enemyDeath === 'function') {
    const prevDeath = enemyDeath;
    enemyDeath = function (d) {
      const was = d?.counted, r = prevDeath.apply(this, arguments);
      if (!was && d?.counted) {
        const now = performance.now(); killChainN = (now - killChainT < 360) ? Math.min(6, killChainN + 1) : 0; killChainT = now;
        const heavyKill = !!(d.boss18 || d.kind?.endsWith('_elite'));
        X.play(heavyKill ? 'kill_elite' : 'kill_pop', { channel: heavyKill ? 'kill-elite' : 'kill-pop', gap: heavyKill ? 80 : 38, rate: (heavyKill ? vary(.04) : vary(.05) * (1 + killChainN * .05)) });
      }
      return r;
    };
  }
  const prevDamage = skillDamageToPlayer; skillDamageToPlayer = function () { const n = prevDamage.apply(this, arguments); if (n > 0) X.play('hurt', { channel: 'hurt', gap: 85, rate: vary(.05) }); return n; };
  const prevCast = castSkill; castSkill = function () { const ok = prevCast.apply(this, arguments); if (ok) X.play('cast', { gap: 90 }); return ok; };

  window.CombatAudio31 = { test() { if (!sound15) return false; X.wake(); return contact('fist', true); }, status: X.status };
})();
