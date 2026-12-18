// 리뉴얼 4차 (2026-12-14, Juyeop_Renewal_Claude_v4.zip) — v29 QA 전용. 라이브·서버 코드 없음.
// 사용자 결정 2026-12-14: 라이브는 건드리지 않음(리뉴얼이 라이브를 통째로 교체 예정), 랭킹은 로컬 대역(나중에 새 서버 어댑터로 교체),
// 윤곤은 어달밤 단골 30회로 영입(잠금), 설정 버튼 3번 연속 터치 = QA 모드(전체 해제·테스트 버튼), 상자·어달밤 장비 = 무기+비무기.
// 이 파일이 맡는 것: QA 모드, 확인창, 공통 슬롯 연출+팡파르, 일일 보물상자, 어달밤 주문·단골, 격일 레이드 일정, 랭킹(로컬), 도감 발견 기록.
// 화면 배치·버튼은 menu21.js 가 그리고, 여기 함수를 부른다. 저장은 menu21 의 save26 (Save26.tx 로 한 번에 저장, 실패 시 원복).
(() => {
  'use strict';
  const GRADES = ['일반', '고급', '희귀', '영웅', '전설', '레이드'];
  const COLORS = ['#c0c8d5', '#68d18b', '#68b2ff', '#bd91ff', '#ffcf69', '#ff797c'];   // 라이브 등급 색
  const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
  const kstHM = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
  const S = () => window.Save26.get();
  const tx = fn => window.Save26.tx(fn);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const roll = ([lo, hi], rnd = Math.random) => lo + Math.floor(rnd() * (hi - lo + 1));
  function pick(weights, rnd = Math.random) {       // weights 합계 아무거나, 인덱스 반환
    const sum = weights.reduce((a, b) => a + b, 0); if (!(sum > 0)) throw Error('확률 설정 오류');
    let q = rnd() * sum; for (let i = 0; i < weights.length; i++) if ((q -= weights[i]) < 0) return i; return weights.length - 1;
  }
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  // ── QA 모드 ─────────────────────────────────────────────────────────
  // 설정 버튼을 1.5초 안에 3번 누르면 켜고/끈다. 켜면: 윤곤 잠금 해제, 웨이브 보조무기 장착 제한 해제, 테스트 버튼, 레이드 보스 직접 선택·횟수 무제한.
  const QA_KEY = 'juyeop.renewal.qaMode';
  // 라이브 빌드(build-live.ps1 이 버전 메타를 v29-dev 가 아닌 값으로 바꿈)에서는 QA 모드를 켤 수 없다 (2026-12-15 사용자 결정)
  const LIVE30 = (document.querySelector('meta[name="juyeop-live-version"]')?.content || 'v29-dev') !== 'v29-dev';
  let qaOn = !LIVE30 && !!window.localQA36; try { qaOn = !LIVE30 && (window.localQA36 ? localStorage.getItem(QA_KEY) !== '0' : localStorage.getItem(QA_KEY) === '1'); } catch (_) { }
  const QAMode = {
    get on() { return qaOn; },
    live: LIVE30,
    set(v) { if (LIVE30) v = false; qaOn = !!v; try { localStorage.setItem(QA_KEY, qaOn ? '1' : '0'); } catch (_) { } document.documentElement.classList.toggle('qa30', qaOn); window.dispatchEvent(new Event('qa30')); },
  };
  window.QAMode = QAMode; document.documentElement.classList.toggle('qa30', qaOn);
  let taps = [];
  document.addEventListener('click', e => {
    if (LIVE30 || !e.target.closest('[data-act21="screen:settings"],#titleSetting22')) return;
    const now = performance.now(); taps = taps.filter(t => now - t < 1500); taps.push(now);
    if (taps.length >= 3) { taps = []; QAMode.set(!qaOn); toast(qaOn ? 'QA 모드 켜짐 · 전체 콘텐츠와 테스트 버튼 사용 가능' : 'QA 모드 꺼짐'); }
  }, true);

  // ── 토스트·확인창 ────────────────────────────────────────────────────
  const layer = el('div'); layer.id = 'layer30'; document.body.append(layer);
  const toastEl = el('div'); toastEl.id = 'toast30'; toastEl.hidden = true; toastEl.setAttribute('role', 'status'); layer.append(toastEl);
  let toastT = 0;
  function toast(t) { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => toastEl.hidden = true, 2600); }
  // 확인창: 취소=false, 확인=true. Esc·바깥 터치 = 취소.
  function confirm30({ title, body, ok = '확인', cancel = '취소', danger = false }) {
    return new Promise(res => {
      const box = el('div', 'modal30'), card = el('article', 'card30');
      card.setAttribute('role', 'alertdialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', title);
      card.innerHTML = `<h3>${esc(title)}</h3><div class="body30">${body}</div><footer><button type="button" class="b30" data-v="0">${esc(cancel)}</button><button type="button" class="b30 ${danger ? 'danger30' : 'main30'}" data-v="1">${esc(ok)}</button></footer>`;
      box.append(card); layer.append(box);
      const done = v => { box.remove(); window.removeEventListener('keydown', key, true); res(v); };
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); } };
      window.addEventListener('keydown', key, true);
      box.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) done(b.dataset.v === '1'); else if (e.target === box) done(false); });
      card.querySelector('[data-v="0"]').focus();
    });
  }

  // ── 공통 슬롯 연출 (상자·어달밤) ─────────────────────────────────────
  // 결과는 이미 저장된 뒤에만 부른다. 연출은 지급하지 않는다. 재접속하면 저장된 결과(보관함)만 남는다.
  const sfxOn = () => typeof sound15 === 'undefined' || !!sound15;
  let actx = null;
  function unlockAudio() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !sfxOn()) return; actx ??= new AC(); actx.resume?.().catch(() => { }); } catch (_) { } }
  function tone(freq, at, len, vol = .2, type = 'triangle') {
    const g = actx.createGain(), o = actx.createOscillator(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(.001, at); g.gain.exponentialRampToValueAtTime(vol, at + .02); g.gain.exponentialRampToValueAtTime(.001, at + len);
    o.connect(g).connect(actx.destination); o.start(at); o.stop(at + len + .05);
  }
  function fanfare() { if (!sfxOn() || actx?.state !== 'running') return; [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, actx.currentTime + i * .115, i === 3 ? .62 : .19, .22)); }
  function tick() { if (!sfxOn() || actx?.state !== 'running') return; tone(1250, actx.currentTime, .04, .05, 'square'); }
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 슬롯 그림 후보: 무기 + 비무기 아이콘
  function poolIcons() {
    const w = (typeof weapons !== 'undefined' ? weapons : []).filter(k => k !== 'fist').map(k => window.WeaponRenew36?.icon(k)||`assets/menu21/weapon_${k}.png`);
    const g = (window.Wear27?.ITEMS || []).map(i => i.icon);
    return [...w, ...g, ICON.gold, ICON.stone];
  }
  const ICON = {
    gold: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="#f4c84b" stroke="#15120f" stroke-width="4"/><text x="32" y="42" text-anchor="middle" font-size="28" font-weight="900" fill="#15120f" font-family="sans-serif">G</text></svg>'),
    stone: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 6 52 24 40 58H24L12 24z" fill="#8fd0ff" stroke="#15120f" stroke-width="4" stroke-linejoin="round"/><path d="M12 24h40M32 6l8 18-8 34-8-34z" fill="none" stroke="#15120f" stroke-width="3"/></svg>'),
  };
  // Display only awarded instances. Never roll or grant from the UI.
  function gear25(i) {
    const d=Wear27.def(i);
    return {name:d.name,grade:i.grade,icon:d.icon,sub:Wear27.SLOT_NAMES[d.slot]+' · '+(i.owner?Wear27.actorName(i.owner)+' 전용':'공용')};
  }
  function showBoxes25(origin,boxes){
    const items=[],amounts={};
    for(const b of boxes){
      if(b.weapon)items.push(b.weapon);
      if(b.item)items.push(gear25(b.item));
      for(const [k,n] of Object.entries({'골드':b.gold,'제련 조각':b.stones,...b.mats}))
        if(n>0)amounts[k]=(amounts[k]||0)+n;
    }
    return receipt25(origin,items,Object.entries(amounts).map(([k,n])=>k+' +'+n.toLocaleString()).join(' · '));
  }
  function receipt25(origin,items,summary=''){
    const box=el('div','modal30 receipt25'), card=el('article','card30');
    box.style.zIndex='100';
    card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label',origin);
    card.style.cssText='box-sizing:border-box;width:min(450px,94vw);max-height:92vh;display:flex;flex-direction:column;overflow:hidden';
    const title=el('h3');title.textContent=origin;
    const list=el('div');list.style.cssText='overflow:auto;overscroll-behavior:contain;min-height:0;touch-action:pan-y';
    for(const it of items){
      const color=COLORS[it.grade]||'#e7bc55';
      const row=el('div'), img=el('img'), desc=el('div');
      row.style.cssText='display:flex;align-items:center;gap:14px;padding:8px 0;text-align:left';
      img.style.cssText='width:clamp(60px,22vh,96px);aspect-ratio:1;object-fit:contain;box-sizing:border-box;border:3px solid '+color+';background:'+color+'33;padding:5px';
      img.alt=it.name;img.src=it.icon;
      if(GRADES[it.grade]){
        const tag=el('b');tag.style.cssText='display:inline-block;background:'+color+';color:#211e19;padding:2px 9px;border-radius:4px;font-size:13px';
        tag.textContent=GRADES[it.grade];desc.append(tag);
      }
      const label=el('strong');label.style.cssText='display:block;font-size:18px;line-height:1.3;margin:5px 0;word-break:keep-all';
      label.textContent=it.name;desc.append(label);
      if(it.sub){const sub=el('small');sub.textContent=it.sub;desc.append(sub)}
      row.append(img,desc);list.append(row);
    }
    if(summary){const p=el('p');p.style.cssText='border-top:1px solid #988867;padding-top:9px;font-size:14px;word-break:keep-all';p.textContent=summary;list.append(p)}
    const footer=el('footer'),ok=el('button','b30 main30','확인');ok.type='button';
    footer.append(ok);card.append(title,list,footer);box.append(card);layer.append(box);
    const prev=document.activeElement;ok.focus({preventScroll:true});
    return new Promise(resolve=>{ok.onclick=()=>{box.remove();if(prev?.isConnected)prev.focus({preventScroll:true});resolve()}});
  }
  let revealBusy = false;
  // item: { grade (-1 = 재화), name, icon, sub }
  function reveal(item, origin) {
    if (revealBusy) return Promise.resolve();
    revealBusy = true;
    return new Promise(res => {
     try {
      const rare = item.grade >= 3, glow = item.grade >= 0 ? COLORS[item.grade] : '#f4c84b';
      const box = el('div', 'modal30 reveal30' + (rare ? ' rare30' : '')); box.style.setProperty('--glow', glow);
      const card = el('article', 'card30 slotCard30'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', origin);
      card.innerHTML = `<div class="tag30">${esc(origin)}</div><h3>보상을 확인하는 중…</h3><div class="slot30"><div class="track30"></div><i class="mark30"></i></div>`;
      box.append(card); layer.append(box);
      const track = card.querySelector('.track30'), pool = poolIcons(), N = 30, T = 3, CW = 76;
      for (let i = 0; i < N; i++) { const im = new Image(), cell = el('span', 'cell30'); im.alt = ''; im.src = i === T ? item.icon : pool[(i * 7 + 3) % pool.length]; cell.append(im); track.append(cell); }
      const W = card.querySelector('.slot30').clientWidth || 320, end = W / 2 - (T * CW + CW / 2), start = end - CW * 21;
      const dur = reduced() ? 220 : rare ? 2400 : 1780;
      track.style.transform = `translateX(${end}px)`;
      let ticks = 0, t0 = performance.now(), tk = 0;
      const ticker = () => { const u = (performance.now() - t0) / dur; if (u >= 1 || box.isConnected === false) return; const pos = 21 * (1 - Math.pow(1 - u, 3)); if (Math.floor(pos) > ticks) { ticks = Math.floor(pos); tick(); } tk = requestAnimationFrame(ticker); };
      if (!reduced()) tk = requestAnimationFrame(ticker);
      const anim = track.animate([{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }], { duration: dur, easing: 'cubic-bezier(.14,.66,.18,1)', fill: 'forwards' });
      const finish = () => {
        cancelAnimationFrame(tk); if (rare) fanfare();
        box.remove();
        receipt25(origin+' · 획득',[item]).then(()=>{revealBusy=false;res()});
      };
      anim.finished.then(finish, finish);
     } catch (e) { console.error('[renew30] reveal', e); layer.querySelector('.reveal30')?.remove(); receipt25(origin+' · 획득',[item]).then(()=>{revealBusy=false;res()}); }   // 연출이 실패해도 지급은 이미 저장됨
    });
  }

  // ── 장비 지급 (무기+비무기 섞어서, 사용자 결정 2026-12-14) ─────────────
  const GEAR_MIX = { weapon: 0.5 };   // 무기 확률. 나머지는 비무기(방어구·신발·장신구)
  const wpName = k => (typeof names !== 'undefined' && names[k]) || k;
  // Save26.tx 안에서만 부른다 (Wear27.grant 의 저장은 tx 가 한 번으로 모음)
  function grantGear(grade, rnd = Math.random, slot = null) {
    const s = S();
    if (slot ? slot === "weapon" : (rnd() < GEAR_MIX.weapon || !window.Wear27)) {
      const pool = weapons.filter(k => k !== 'fist'), type = pool[Math.floor(rnd() * pool.length)];
      const it = { id: 'q' + (++s.seq), type, grade, lv: 0, isNew: true }; s.bag.push(it);
      return { kind: 'weapon', grade, name: window.WeaponRenew36?.name(type,grade)||wpName(type), icon: window.WeaponRenew36?.icon(type)||`assets/menu21/weapon_${type}.png`, sub: '무기 · 보관함에 넣었습니다', ref: it.id };
    }
    const it = Wear27.grantRandom(slot, grade, rnd); it.isNew = true; const d = Wear27.def(it);
    return { kind: 'wear', grade, name: d.name, icon: d.icon, sub: `${Wear27.SLOT_NAMES[d.slot]} · ${it.owner ? Wear27.actorName(it.owner) + ' 전용' : '공용'}`, ref: it.id };
  }

  // ── 일일 미션 모두 받기 + 보물상자 ───────────────────────────────────
  // 5개 모두 완료해야 노출. 개별로 받은 보상은 빼고 남은 보상 + 상자 1개를 한 번에 저장. 상자는 st.daily.all (라이브 claimed.all 과 같은 뜻) 로 하루 한 번.
  const CHEST = { weights: [80, 10, 7, 3] };     // 일반/고급/희귀/영웅 %. 전설 없음 (seasonGrade(15) 미사용)
  const chestGrade = (rnd = Math.random) => pick(CHEST.weights, rnd);
  function dailyAllState() {
    const M = window.Mission28, st = M?.state(); if (!st) return null;
    const done = M.DAILY.every(d => st.daily[d.id].n >= d.goal);
    return { done, count: M.DAILY.filter(d => st.daily[d.id].n >= d.goal).length, claimed: !!st.daily.all?.claimed, left: M.DAILY.filter(d => !st.daily[d.id].claimed).length };
  }
  let dailyBusy = false;
  async function claimDailyAll() {
    if (dailyBusy || revealBusy) return { ok: false, msg: '' };
    const a = dailyAllState(); if (!a || !a.done) return { ok: false, msg: '5개를 모두 완료해야 받을 수 있습니다.' };
    if (a.claimed) return { ok: false, msg: '오늘 보물상자는 이미 받았습니다.' };
    dailyBusy = true; unlockAudio();
    let got = [], item = null;
    const r = tx(() => {
      const M = Mission28, st = M.state(); if (st.daily.all?.claimed) throw Error('dup');
      for (const d of M.DAILY) if (!st.daily[d.id].claimed) { const c = M.claimDaily(d.id); if (c.ok) got.push(c.msg); }
      item = grantGear(chestGrade()); st.daily.all = { claimed: true, item: item.ref };
    });
    dailyBusy = false;
    if (!r.ok) return { ok: false, msg: '저장 실패 · 아무것도 지급되지 않았습니다. 다시 시도하세요.' };
    await reveal(item, '일일미션 보물상자');
    return { ok: true, msg: (got.length ? got.join(' · ') + ' · ' : '') + '보물상자 ' + GRADES[item.grade] + ' ' + item.name };
  }
  function qaCompleteDaily() { if (!qaOn) return; const M = Mission28, st = M.state(); tx(() => { for (const d of M.DAILY) st.daily[d.id].n = Math.max(st.daily[d.id].n, d.goal); }); }

  // ── 어달밤 ──────────────────────────────────────────────────────────
  // 경제 조정 근거: v4_경제조정.md. 결과 하나 = 골드 | 제련 조각 | 장비(등급 2..). weights = [골드, 조각, 일반, 고급, 희귀, 영웅] (합 1000)
  // 전설 0: v29 규칙 '전설·레이드는 레이드 보상 전용' (사용자 결정 2026-12-13)
  const SHOP = [
    { name: '간단한 안주', food: 0, price: 300, weights: [250, 450, 220, 65, 15, 0], gold: [80, 220], stone: [2, 4] },
    { name: '모둠 안주', food: 1, price: 800, weights: [200, 420, 0, 260, 100, 20], gold: [200, 600], stone: [6, 10] },
    { name: '사장님 특선', food: 2, price: 2000, weights: [150, 370, 0, 100, 300, 80], gold: [500, 1300], stone: [16, 24] },
    { name: '윤곤이 특제 오마카세', food: 2, gems: true, price: 50, weights: [50,150,0,0,350,300], gold: [500,1300], stone: [16,24] },
  ];
  for (const m of SHOP) if (m.weights.reduce((a, b) => a + b, 0) !== (m.gems ? 850 : 1000)) console.warn('[renew30] 어달밤 확률 합계 오류', m.name);
  const STAMPS = 30;
  const shop = () => { const s = S(); if (!s.shop30 || !Number.isInteger(s.shop30.orders)) s.shop30 = { orders: 0, recruited: false }; return s.shop30; };
  // 영입 판정은 story30.js(스토리 영입 저장)가 맡는다. 없을 때만 예전 규칙(윤곤만 잠금).
  const recruited = id => window.Story30 ? window.Story30.has(id) : (id !== 'yungon' || qaOn || shop().recruited);
  function shopRoll(m, rnd = Math.random) {
    const pr = window.Pet30?.shopRoll(SHOP.indexOf(m), rnd); if (pr) return pr;   // 현곤 소환수 (pet30.js)
    const j = pick(m.weights, rnd), s = S();
    if (j === 0) { const n = roll(m.gold, rnd); s.gold += n; return { grade: -1, name: '골드 +' + n.toLocaleString(), icon: ICON.gold, sub: '골드 환급' }; }
    if (j === 1) { const n = roll(m.stone, rnd); s.shards += n; return { grade: -1, name: '제련 조각 +' + n, icon: ICON.stone, sub: '강화 재료' }; }
    return grantGear(j - 2, rnd);
  }
  function special32(rnd = Math.random) {
    const j = pick([60,30,8,2], rnd), grade = 4 + j % 2;
    if (j >= 2) return grantGear(grade, rnd, ['weapon','armor','shoes','accessory'][Math.floor(rnd()*4)]);
    const parts = S().gearParts32 ||= {}, n = roll(grade === 4 ? [3,5] : [2,4], rnd);
    parts[grade] = (parts[grade] || 0) + n;
    return {grade, name: GRADES[grade]+' 장비 조각 +'+n, icon: ICON.stone,
      sub: '공방 · 전 부위 공용 조각 '+parts[grade]+' / '+Wear27.CFG.recipes[grade].parts};
  }
  function buy32(m) {
    const key = m.gems ? 'gems' : 'gold';
    return tx(() => {
      const s = S();
      if (!(s[key] >= m.price)) throw Error(key);
      if (m.gems && (!window.Pet30?.shopPoolSize() || !window.Wear27)) throw Error('loading');
      s[key] -= m.price;
      const base = shopRoll(m), bonus = m.gems ? special32() : null;
      shop().orders++;
      return {base,bonus};
    });
  }
  let shopBusy = false;
  async function order(i) {
    const m = SHOP[i]; if (!m || shopBusy || revealBusy) return null;
    if (!((m.gems ? S().gems : S().gold) >= m.price)) { toast(m.gems?'보석이 부족합니다.':'골드가 부족합니다.'); return null; }
    shopBusy = true;
    unlockAudio();
    const yes = await confirm30({ title: '주문 확인', body: m.gems ? '<p><b>윤곤이 특제 오마카세 · 보석 50개</b></p><p>기본 보상 1개 + 전설·레이드 장비 조각 또는 완제품 1종</p><p>조각은 네 부위 공용입니다. 단골 도장 1개가 적립됩니다.</p>' : `<p><b>${m.name}</b> · ${m.price.toLocaleString()} 골드</p><p class="muted30">골드·제련 조각·장비 중 하나가 나옵니다. 낮은 확률로 현곤 소환수. 주문 1회 = 단골 도장 1개.</p>`, ok: '주문하기' });
    if (!yes) { shopBusy=false; return null; }                                   // 취소: 차감 없음
    const r = buy32(m), res = r.value?.base;
    shopBusy = false;
    if (!r.ok) { toast(r.error === 'gold' ? '골드가 부족합니다.' : r.error==='gems'?'보석이 부족합니다.':'주문 취소 · 재화 차감 없음'); return null; }
    window.Pet30?.sync(); // 저장 성공 후에만 전투 편성에 새 보유 상태 반영
    await reveal(res, m.gems ? '오마카세 · 기본 보상 1/2' : '어달밤 · ' + m.name);
    if (r.value.bonus) await reveal(r.value.bonus, '오마카세 · 특별 보상 2/2');
    return res;
  }
  // 단골 30회 → 윤곤 영입 (컷신 6장, 라이브 그림)
  async function claimRegular() {
    const sh = shop(); if (sh.recruited) return false; if (sh.orders < STAMPS) { toast(`단골 도장 ${STAMPS}개를 모으면 받을 수 있어요.`); return false; }
    const r = tx(() => { shop().recruited = true; const t = window.Story30?.state(); if (t && !t.recruited.includes('yungon')) t.recruited.push('yungon'); }); if (!r.ok) { toast('저장 실패 · 다시 시도하세요.'); return false; }
    await recruitScene(); return true;
  }
  const SCENE = ['어달밤에 찾아온 현곤', '현곤: 아!! 점수가 안 올라!!', '윤곤: 아휴, 답답해…', '윤곤: 답답해서 내가 뛴다!!', '현곤: 어?!', '신규 캐릭터 윤곤 영입 완료'];
  function recruitScene() {
    return new Promise(res => {
      const box = el('div', 'modal30 scene30'); let i = 0;
      box.innerHTML = `<div class="sceneFrame30"><img alt=""><button type="button" class="b30 skip30">SKIP</button></div><div class="sceneBar30"><span></span><button type="button" class="b30 main30 next30">다음 ▶</button></div>`;
      layer.append(box);
      const img = box.querySelector('img'), pr = box.querySelector('span'), next = box.querySelector('.next30'), skip = box.querySelector('.skip30');
      const show = k => { i = k; img.src = `assets/yungon/recruit-${k + 1}.webp`; img.alt = SCENE[k]; pr.textContent = `${k + 1} / 6 · ${SCENE[k]}`; next.textContent = k === 5 ? '확인' : '다음 ▶'; skip.hidden = k === 5; if (k === 5) fanfare(); };
      next.onclick = () => { if (i < 5) show(i + 1); else { box.remove(); res(); } };
      skip.onclick = () => show(5);
      show(0);
    });
  }

  // ── 격일 레이드 (로컬 일정) ──────────────────────────────────────────
  // 2026-12-13 = 지찬 기준, 하루씩 교대. 한국 시간 00시 교대, 1일 3회, 23:57 이후 새 도전 막음.
  // 서버가 생기면 today() 만 서버 응답(day, boss, raidId, remainingHP, attempts)으로 바꾸면 된다.
  const RAID = { anchor: '2026-12-13', attempts: 3, hp: 4000000, cutoff: '23:57', names: { jichan: '지찬', jiyoung: '지영' } };
  const raidBossOf = day => [2,4,6].includes(new Date(day+'T00:00:00Z').getUTCDay())?'jiyoung':'jichan';
  function raidRec(day = kstDay()) { const s = S(); let r = s.raid30; if (!r || r.day !== day) { r = s.raid30 = { day, boss: raidBossOf(day), dealt: 0, attempts: 0 }; } return r; }
  function raidToday() { const day = kstDay(), r = raidRec(day); return { day, boss: r.boss, raidId: r.boss + '-1', name: RAID.names[r.boss], remainingHP: Math.max(0, (r.maxHP||RAID.hp) - r.dealt), maxHP: r.maxHP||RAID.hp, attempts: r.attempts, max: RAID.attempts }; }
  function raidGate(t = raidToday()) {
    if (t.remainingHP <= 0) return '오늘 토벌 완료';
    if (!qaOn && t.attempts >= RAID.attempts) return '오늘 도전 완료';
    if (!qaOn && kstHM() >= RAID.cutoff) return '자정 이후 도전 가능';
    return '';
  }
  // 입장 확정: 배너의 날짜·보스와 다시 비교. 성공해야 횟수 1회 차감 (QA 모드는 차감 없음, 보스 직접 선택 가능).
  function raidEnter(boss, bannerDay) {
    const t = raidToday();
    if (!qaOn && (t.day !== bannerDay || t.boss !== boss)) return { ok: false, msg: '자정이 지나 오늘의 레이드가 바뀌었습니다. 다시 확인하세요.', changed: true };
    const g = raidGate(t); if (g) return { ok: false, msg: g };
    if (qaOn) return { ok: true };
    const r = tx(() => { raidRec().attempts++; });
    return r.ok ? { ok: true } : { ok: false, msg: '저장 실패 · 다시 시도하세요.' };
  }

  // ── 랭킹 (로컬 대역) ─────────────────────────────────────────────────
  // 서버 연결 전: 이 기기 기록만. 기간 = 주간(월요일 00시 KST 시작). 버튼을 눌러도 점수 제출·도전 횟수 소모 없음.
  // 결과 기록은 정상 종료 판에서만 (recordWave / settleRaid 훅). 보상 수령: claim(예약) → 지급(tx) → ack. 실패 시 원래 상태로.
  const weekOf = day => { const d = new Date(day + 'T00:00:00Z'), w = (d.getUTCDay() + 6) % 7; return new Date(d - w * 864e5).toISOString().slice(0, 10); };
  const rk = () => { const s = S(); if (!s.rank30 || typeof s.rank30 !== 'object') s.rank30 = { wave: {}, raid: {}, rewards: {} }; return s.rank30; };
  function waveKit32(n){return Classic35.kit(n)}
  function waveRow32(r){
    let k=r.loadout;
    if(typeof k==='string'){try{k=JSON.parse(k)}catch{k=null}}
    const list=v=>Array.isArray(v)?v.join(' · ')||'선택 없음':'미기록';
    const modern=k?.v===35, lv=modern?'Lv.'+k.level:'레벨 미기록';
    const span=modern?Classic35.fmt(k.ms):Number.isFinite(r.time)?'구버전 누적 '+Classic35.fmt(r.time*1000):'시간 미기록';
    const parts=Array.isArray(k?.gear)?k.gear.filter(Boolean).map(g=>'<div><small>'+esc(g.slot)+'</small>'+esc(Classic35.label(g))+'</div>').join(''):'<div><small>무기</small>'+esc(k?.weapon||'미기록')+'</div>';
    const others=Array.isArray(k?.cards)?k.cards.filter(v=>!k.aux?.includes(v)):[];
    return `<div class="row30 waveRow32 ${r.me?'me30':''}"><b>${esc(r.rank)}</b><strong>${esc(r.name)}</strong><em>W${esc(r.wave)} · ${esc(span)}</em><div>${esc(lv)}</div><div><small>보조 무기</small>${esc(list(k?.aux))}</div>${others.length?'<div><small>기타 카드</small>'+esc(list(others))+'</div>':''}${parts}</div>`;
  }
  function recordWave(cleared) {
    if (!(cleared > 0)) return; const R = rk(), wk = weekOf(kstDay()), r = R.wave[wk] ||= { best: 0, runs: 0 };
    r.runs++; if (cleared > r.best) { r.best = cleared; r.loadout=waveKit32(cleared); r.at = Date.now(); }
  }
  function recordRaid(boss, dealt) {
    const day = kstDay(), R = rk(), r = R.raid[day] ||= { boss, dealt: 0, best: 0, runs: 0 };
    r.runs++; r.dealt += Math.floor(dealt); r.best = Math.max(r.best, Math.floor(dealt));
    const t = raidRec(day); if (t.boss === boss) t.dealt += Math.floor(dealt);
  }
  // 정산: 끝난 기간·날짜의 기록마다 보상 1건 (로컬은 순위 = 1위 고정이라 기본 상자로만 시험. 실제 순위표는 서버 몫)
  function settle() {
    const R = rk(), today = kstDay(), wk = weekOf(today);
    for (const [k, r] of Object.entries(R.wave)) if (k < wk && r.best > 0 && !R.rewards['wave:' + k]) R.rewards['wave:' + k] = { mode: 'wave', key: k, box: 'basic', state: 'available', label: `${k} 주간 · 최고 ${r.best}웨이브` };
    for (const [k, r] of Object.entries(R.raid)) if (k < today && r.dealt > 0 && !R.rewards['raid:' + k]) R.rewards['raid:' + k] = { mode: 'raid', key: k, box: 'basic', state: 'available', label: `${k} ${RAID.names[r.boss] || ''} 레이드 · 피해 ${r.dealt.toLocaleString()}` };
  }
  let failNext = false;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const RankApi = {   // 서버 어댑터 자리. 같은 모양으로 fetch 구현만 바꾸면 된다.
    async board(mode, tab) {
      await wait(250); if (failNext) { failNext = false; throw Error('network'); }
      const R = rk(), today = kstDay();
      if (mode === 'wave') {
        const wk = weekOf(today), cur = R.wave[wk], all = Object.values(R.wave).reduce((a, r) => Math.max(a, r.best), 0);
        if (tab === 'now') return cur ? [{ rank: 1, name: '나', wave:cur.best, loadout:cur.loadout, value: cur.best + '웨이브', me: true }] : [];
        if (tab === 'all') return all ? [{ rank: 1, name: '나', wave:all, loadout:Object.values(R.wave).find(r=>r.best===all)?.loadout, value: all + '웨이브', me: true }] : [];
        if (tab === 'me') return cur ? [{ rank: 1, name: '이번 주 최고', wave:cur.best, loadout:cur.loadout, value: cur.best + '웨이브 · ' + cur.runs + '판', me: true }] : [];
      } else {
        const yd = kstDay(Date.now() - 864e5), r = tab === 'prev' ? R.raid[yd] : R.raid[today];
        if (tab === 'now' || tab === 'prev') return r ? [{ rank: 1, name: '나', value: r.dealt.toLocaleString() + ' 피해', me: true }] : [];
        if (tab === 'me') return r ? [{ rank: 1, name: '오늘 내 피해', value: `합계 ${r.dealt.toLocaleString()} · 최고 ${r.best.toLocaleString()} · ${r.runs}판`, me: true }] : [];
      }
      return [];
    },
    async rewards(mode) { await wait(200); if (failNext) { failNext = false; throw Error('network'); } settle(); return Object.entries(rk().rewards).filter(([, v]) => v.mode === mode).map(([id, v]) => ({ id, ...v })); },
    async claim(id) { await wait(200); const v = rk().rewards[id]; if (!v || !['available', 'reserved'].includes(v.state)) throw Error('state'); v.state = 'reserved'; window.Save26.persist(); return { id, box: v.box }; },
    async ack(id) { await wait(120); const v = rk().rewards[id]; if (v) { v.state = 'claimed'; window.Save26.persist(); } return true; },
  };
  const unclaimed = mode => {
    if (mode === 'raid' && window.RankServer30?.CFG.enabled) return window.RankServer30.raidRewardCount();
    try { settle(); return Object.values(rk().rewards).filter(v => v.mode === mode && v.state !== 'claimed').length; } catch (_) { return 0; } };
  let rankToken = 0;
  function openRanking(mode) {
    const token = ++rankToken, tabs = mode === 'wave' ? [['now', '현재 기간'], ['all', '종합'], ['me', '내 순위'], ['reward', '보상']] : [['now', '오늘'], ['prev', '전날'], ['me', '내 피해'], ['reward', '보상']];
    let tab = 'now', claiming = false;
    const box = el('div', 'modal30 rank30'), card = el('article', 'card30'); box.append(card); layer.append(box);
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', '랭킹 및 보상');
    const close = () => { rankToken++; box.remove(); window.removeEventListener('keydown', key, true); window.dispatchEvent(new Event('rank30')); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    window.addEventListener('keydown', key, true);
    let raidCount;
    const frame = inner => {
      const count = mode === 'raid' && raidCount !== undefined ? raidCount : unclaimed(mode);
      card.innerHTML = `<h3>🏆 ${mode === 'wave' ? '웨이브' : '월드 레이드'} 랭킹 · 보상</h3><nav class="tabs30">${tabs.map(([k, n]) => `<button type="button" class="b30 ${k === tab ? 'on30' : ''}" data-tab="${k}">${n}${k === 'reward' && count ? ` <i class="dot30">${count}</i>` : ''}</button>`).join('')}</nav><div class="rankBody30">${inner}</div><p class="muted30">${window.RankServer30?.CFG.enabled ? '서버 순위 ·' : '서버 연결 전 · 이 기기 기록만 표시합니다.'} 정상 종료한 판만 기록됩니다.</p><footer>${qaOn ? '<button type="button" class="b30 qaOnly30" data-fail>다음 조회 실패 시험</button>' : ''}<button type="button" class="b30 main30" data-close>닫기</button></footer>`; };
    async function load() {
      const my = ++rankToken;
      if (mode === 'raid' && tab === 'reward') raidCount = 0;
      frame('<p class="state30">조회 중…</p>');
      try {
        if (tab === 'reward') {
          const list = await RankApi.rewards(mode); if (my !== rankToken) return;   // 닫았거나 다른 탭: 늦은 응답 버림
          if (mode === 'raid') {
            list.sort((a, b) => b.key.localeCompare(a.key));
            raidCount = (qaOn || window.RankServer30?.CFG.enabled)
              ? list.filter(v => v.state === 'available' || v.state === 'reserved' || v.state === 'notice').length : 0;
          }
          frame(list.length ? list.map(v => v.kind==='clear' ? `<div class="row30"><span>${esc(v.label)}</span>${v.state==='notice'? `<button type="button" class="b30 main30" data-clear-seen="${esc(v.id)}">자동 지급 완료 · 확인</button>`:'<em>자동 지급 완료</em>'}</div>` : `<div class="row30"><span>${esc(v.label)}</span>${v.state === 'claimed' ? '<em>수령 완료</em>' : (qaOn || window.RankServer30?.CFG.enabled) ? `<button type="button" class="b30 main30" data-claim="${esc(v.id)}">${v.state === 'reserved' ? '수령 재개' : '받기'}</button>` : '<em>서버 연결 후 지급</em>'}</div>`).join('') : '<p class="state30">정산된 보상이 없습니다. 기간이 끝나면 여기에 표시됩니다.</p>');
        } else {
          const rows = await RankApi.board(mode, tab); if (my !== rankToken) return;
          frame(rows.length ? rows.map(r => mode==='wave'?waveRow32(r):`<div class="row30 ${r.me ? 'me30' : ''}"><b>${r.rank}</b><span>${esc(r.name)}</span><em>${esc(r.value)}</em></div>`).join('') : '<p class="state30">기록 없음 · 정상 종료한 판이 있어야 표시됩니다.</p>');
        }
      } catch (e) { if (my !== rankToken) return; frame('<p class="state30">불러오지 못했습니다.</p><button type="button" class="b30 main30" data-retry>다시 시도</button>'); }
    }
    card.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.close != null) { close(); return; }
      if (t.dataset.tab) { tab = t.dataset.tab; load(); return; }
      if (t.dataset.retry != null) { load(); return; }
      if (t.dataset.fail != null) { failNext = true; toast('다음 조회를 실패로 시험합니다.'); return; }
      if(t.dataset.clearSeen && mode==='raid' && !claiming) {
        if(!window.RankServer30?.ackRaidClear(t.dataset.clearSeen))toast('확인 상태 저장 실패 · 다시 시도해 주세요.');
        raidCount=undefined;
        if(box.isConnected)load();
        return;
      }
      if (t.dataset.claim && !claiming) {
        claiming = true; t.disabled = true; const id = t.dataset.claim;
        try {
          const c = await RankApi.claim(id);
          let res=null;
          const r=tx(()=>{
            const entry=rk().rewards[id]??={mode,state:'reserved'};
            if(entry.ledger)return;
            res=Wear27.openBox(c.box);
            if(!res)throw Error('save');
            entry.ledger=Date.now();
          });
          if (!r.ok) { if(rk().rewards[id])rk().rewards[id].state = 'available'; window.Save26.persist(); throw Error('save'); }
          await RankApi.ack(id).catch(() => { });          // ack 실패는 다음 조회 때 'reserved' 로 남아 '수령 재개'
          if(res)await showBoxes25((mode==='raid'?'레이드':'웨이브')+' 랭킹 · '+res.name,[res]);
          else toast('이미 지급된 보상을 확인했습니다.');
        } catch (err) { toast(err.message === 'save' ? '저장 실패 · 보상은 그대로 남아 있습니다.' : '수령하지 못했습니다. 다시 시도하세요.'); }
        if (mode === 'raid') raidCount = undefined;
        claiming = false; if (box.isConnected) load();
      }
    });
    box.addEventListener('click', e => { if (e.target === box) close(); });
    load();
  }

  // ── 도감 발견 기록 ───────────────────────────────────────────────────
  // 획득(카드 선택·소환수 보유)이나 사용(소환수 등장)이 확인될 때만 공개. 선택지에 보인 것만으로는 발견 아님. 진화 단계마다 따로.
  const book = () => { const s = S(); if (!s.book30 || !Array.isArray(s.book30.cards) || !Array.isArray(s.book30.pets)) { s.book30 = { cards: [], pets: [], migrated: false }; } return s.book30; };
  let bookDirty = false, bookT = 0;
  function found(kind, id) {
    if (!id || !window.Save26) return; const b = book(); if (b[kind].includes(id)) return;
    b[kind].push(id); bookDirty = true; clearTimeout(bookT); bookT = setTimeout(() => { if (bookDirty) { bookDirty = false; window.Save26.persist(); } }, 800);
  }
  function hookBook() {
    const b = book();
    if (!b.migrated) {    // 기존 이용자: 기본 5계열 외에 웨이브로 얻어 둔 계열의 첫 단계만 이전 (과거 카드 기록은 없어서 이전 안 함)
      try { const s = JSON.parse(localStorage.getItem('juyeop.qa16.team') || 'null'); for (const f of s?.owned || []) if (families16[f] && !defaultTeam16.includes(f)) found('pets', families16[f].names[0]); } catch (_) { }
      b.migrated = true; window.Save26.persist();
    }
    const sel = select14; select14 = function (id) { const ok = sel.apply(this, arguments); if (ok) found('cards', id); return ok; };
    const ds = drawSummon; drawSummon = function (m) { try { if (QAActor.active === 'hyeongon') { const f = teamRole16(m.role); if (f) found('pets', form16(f)); } } catch (_) { } return ds.apply(this, arguments); };
  }
  const PET_FAMILY = ['전기', '화염', '물', '식물', '회복', '고스트', '냉기 지원', '초능력', '방어'];
  function bookRows(kind) {
    if (kind === 'cards') return cards14.map(a => ({ id: a.id, name: a.name, icon: a.icon, desc: (typeof effect14 !== 'undefined' && effect14[a.id] || a.description || '').replace(' (QA)', ''), tip: '웨이브에서 확인해주세요' }));
    return Object.entries(summonNames15).map(([key, name]) => {
      const f = familyKeys16.find(v => families16[v].names.includes(name)), n = families16[f].names.indexOf(name);
      return { id: name, name, icon: `assets/summon_icons/summon_${key}.png`, desc: PET_FAMILY[familyKeys16.indexOf(f)] + ' 계열 · ' + ['기본형', '1차 진화', '최종 진화'][n],
        tip: n === 2 ? '획득 경로: 소환수 도감에서 진화 조각 60개(추가)로 최종 해금 → 웨이브 계열 카드 Lv.5 (레이드는 바로 출전)' : n === 1 ? '획득 경로: 소환수 도감에서 진화 조각 20개로 1차 해금 → 웨이브 계열 카드 Lv.3 (레이드는 바로 출전)' : defaultTeam16.includes(f) ? '획득 경로: 현곤 영입 시 기본 지급' : '획득 경로: 어달밤 주문에서 낮은 확률로 획득' };
    });
  }
  let petBookTab31='catalog';
  function renderBook(host, kind) {
    const b = book(), rows = bookRows(kind), list = kind==='pets'?[...new Set([...b.pets,...(window.Pet30?.discoveredForms()||[])])]:b[kind], n = rows.filter(r => list.includes(r.id)).length;
    const evolution=kind==='pets'&&petBookTab31==='evolution';
    host.innerHTML = `<div class="book30"><nav class="tabs30">${[['cards', '웨이브 카드 도감'], ['pets', '소환수 도감']].map(([k, t]) => `<button type="button" class="b30 ${k === kind ? 'on30' : ''}" data-act21="book30:${k}">${t}</button>`).join('')}<span class="count30">발견 ${n} / ${rows.length}</span>${qaOn ? `<button type="button" class="b30 qaOnly30" data-act21="bookQA30:${kind}">다음 항목 발견 테스트</button>` : ''}</nav><p class="hint30" role="status">${kind === 'cards' ? '획득한 카드만 공개됩니다.' : '소환하거나 보유한 소환수만 공개됩니다. 진화 단계마다 따로 기록됩니다.'}</p>${kind==='pets'?`<div class="petBookTabs31"><button type="button" class="b30 ${!evolution?'on30':''}" data-petview31="catalog">도감 목록</button><button type="button" class="b30 ${evolution?'on30':''}" data-petview31="evolution">진화 해금 · 조각 ${window.Pet30?.st().shards||0}</button></div>`:''}${evolution?`<div class="petBookScroll31">${window.Pet30?.unlockHtml()||''}</div>`:`<div class="bookGrid30">${rows.map((r, i) => list.includes(r.id)
      ? `<button type="button" class="cell30 on30" data-book="${i}" title="${esc(r.tip)}"><img src="${esc(r.icon)}" alt=""><b>${esc(r.name)}</b><small>${esc(r.desc)}</small></button>`
      : `<button type="button" class="cell30 off30" data-book="${i}" aria-label="미발견 · 획득 조건 보기"></button>`).join('')}</div>`}</div>`;
    host.querySelectorAll('[data-petview31]').forEach(btn=>btn.onclick=()=>{petBookTab31=btn.dataset.petview31;renderBook(host,kind);});
    host.querySelectorAll('[data-book]').forEach(btn => btn.onclick = () => { const r = rows[+btn.dataset.book]; host.querySelector('.hint30').textContent = !list.includes(r.id) ? '미발견 · ' + r.tip : kind === 'cards' ? r.tip : r.name + ' · ' + r.tip; });
  }
  function bookQA(kind) { if (!qaOn) return; const rows = bookRows(kind), next = rows.find(r => !book()[kind].includes(r.id)); if (next) { book()[kind].push(next.id); window.Save26.persist(); } }

  // ── 전투 설정의 전체 공개 도감 숨김 (현곤 편성은 남김) ──────────────
  function hookSettings() {
    const prev = showSettings15; showSettings15 = function () {
      prev.apply(this, arguments);
      const c = ui('cardDex15'), s = ui('summonDex15'); if (c) c.hidden = true;
      if (s) { s.textContent = '현곤 소환수 편성'; const row = s.closest('.settingsRow15'); if (row?.firstElementChild) row.firstElementChild.textContent = '소환수 편성'; }
    };
    const od = openDex15; openDex15 = function (kind) {
      od.apply(this, arguments);
      if (kind !== 'summon') { ui('codex15').classList.remove('open'); return; }
      const g = ui('codexGrid15'); ui('codexTitle15').textContent = '현곤 소환수 편성';
      g.querySelectorAll('article').forEach(a => a.remove());               // 전체 공개 목록 제거 → 도감은 로비에서
      g.querySelectorAll('#team16 button').forEach(btn => { if (/QA/.test(btn.textContent)) btn.classList.add('qaOnly30'); });
    };
  }

  // ── 전투 판 기록 훅 ─────────────────────────────────────────────────
  function hookRaid() {
    if (!window.Wear27) return;
    const sr = Wear27.settleRaid; Wear27.settleRaid = function (o = {}) { try { recordRaid(o.boss, o.dealt || 0); } catch (_) { } return sr.apply(this, arguments); };
  }

  function init() {
    if (!window.Save26) { console.warn('[renew30] Save26 없음'); return; }
    hookBook(); hookSettings(); hookRaid();
  }
  window.Renew30 = {
    GRADES, COLORS, ICON, SHOP, STAMPS, CHEST, GEAR_MIX, grantGear, RAID, kstDay, kstHM,
    showBoxes25, toast, confirm: confirm30, reveal, unlockAudio, fanfare, get revealBusy() { return revealBusy; },
    dailyAllState, claimDailyAll, qaCompleteDaily,
    shop, order, claimRegular, recruited, recruitScene,
    raidToday, raidGate, raidEnter, raidBossOf,
    waveKit32, recordWave, openRanking, unclaimed, RankApi,
    renderBook, bookQA, found, book,
    _test: { pick, chestGrade, shopRoll, weekOf, settle },
  };
  init();
})();
