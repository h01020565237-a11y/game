// 스토리 영입 (2026-12-14) — v29 QA 전용. 라이브(D:\game) 코드는 읽기만 했고 고치지 않음.
// 사용자 결정 2026-12-14:
//  · 스토리 모드도 리뉴얼해서 한꺼번에 교체. 미션 9개(현곤~대건) + 은숙 미션의 숨은 보스(타락한 은숙). 미션 타입(보호전·미로 추격 등)은 라이브 그대로 유지.
//  · 신규 유저 = 동기만 보유하고 1번 미션부터. 기존 라이브 유저 = 영입한 캐릭터 그대로 보유. 장비는 전부 초기화(라이브 장비 저장은 읽지 않음).
// 이 파일이 맡는 것: 영입 상태(save26.story30), 라이브 영입 기록 1회 이전, 잠금 판정, 스토리 진행 목록 화면.
// 미션 전투 자체는 아직 없음(다음 단계에서 미션 1~2개씩 붙임). 지금은 목록·잠금·출전 조건·QA 영입 테스트까지.
(() => {
  'use strict';
  // 라이브 캐릭터 id → v29 id
  const LIVE_ID = { suit: 'donggi', summoner: 'hyeongon', support: 'eunsuk', runner: 'giseop', octo: 'sanghun', stripe: 'gyeongsu', bear: 'jeongyong', soccer: 'jaehan', fallen_support: 'fallen', jiyoung: 'jiyoung', yungon: 'yungon', gyeongchan: 'gyeongchan', daegeon: 'daegeon' };
  // 라이브 미션 id → v29 미션 id (= 영입 캐릭터 id)
  const LIVE_MISSION = { hyeongon: 'hyeongon', eunsuk: 'eunsuk', giseop: 'giseop', sanghun: 'sanghun', gyeongsu: 'gyeongsu', jeongyong: 'jeongyong', jaehan: 'jaehan', gyeongchan_escape: 'gyeongchan', daegeon_trial: 'daegeon' };
  const NAME = { donggi: '동기', hyeongon: '현곤', eunsuk: '은숙', giseop: '기섭', sanghun: '상훈', gyeongsu: '경수', jeongyong: '정용', jaehan: '재한', gyeongchan: '경찬', daegeon: '대건', fallen: '타락한 은숙', jiyoung: '지영', yungon: '윤곤' };
  const ALL = Object.keys(NAME);
  // 라이브 미션 목록 그대로 (requires = 선행 영입, players = 출전 가능, any = 그중 한 명). type = 라이브 미션 방식(다음 단계에서 그대로 옮김)
  const MISSIONS = [
    { id: 'hyeongon', story: '대화역 사건', title: '현곤 영입 미션', sub: '웨이브 생존전', type: 'wave', requires: ['donggi'], players: ['donggi'] },
    { id: 'eunsuk', story: '새벽별교회 사건', title: '새벽별교회를 지켜라', sub: '보호 방어전', type: 'guard', requires: ['hyeongon'], players: ['hyeongon'] },
    { id: 'giseop', story: '매트리스 사건', title: '자기애의 화신을 잡아라', sub: '추격·돌진 회피 + 보스', type: 'stage', requires: ['eunsuk'], players: ['donggi', 'hyeongon'], any: true },
    { id: 'sanghun', story: '섬 사건', title: '삐진 쭈꾸미의 먹물 지대', sub: '먹물·촉수 함정 + 다수 적 + 보스', type: 'stage', requires: ['giseop'], players: ['giseop'] },
    { id: 'gyeongsu', story: '커플룩 사건', title: '그림자 속의 경수', sub: '은신·기습 대응 + 분신 구별 보스', type: 'stage', requires: ['sanghun'], players: ['sanghun'] },
    { id: 'jeongyong', story: '안 나오면 너 죽어!', title: '분노의 거대 백곰', sub: '다단계 전투 + 최종 보스', type: 'stage', requires: ['gyeongsu'], players: ['hyeongon'] },
    { id: 'jaehan', story: '빗길의 분노', title: '빗길의 분노', sub: '폭우 속 도로 · 재한이를 응징하라!', type: 'stage', requires: ['jeongyong'], players: ['hyeongon'] },
    { id: 'gyeongchan', story: '그날의 로우킥', title: '경찬이를 잡아라!', sub: '복도 전투 → 교실 보스전', type: 'stage', requires: ['donggi', 'hyeongon', 'eunsuk', 'giseop', 'sanghun', 'gyeongsu', 'jaehan', 'jeongyong'], players: ['giseop'] },
    { id: 'daegeon', story: '특공무술 시범', title: '특공무술의 달인', sub: '대련 → 생존력 시험 → 최종 보스', type: 'maze', requires: ['gyeongchan'], players: ['jeongyong'] },
  ];
  const SECRET = { id: 'fallen', in: 'eunsuk', title: '숨겨진 이야기', hint: '은숙 미션 어딘가에 다른 결말이 있어요.' };
  const HOW = { jiyoung: '지영 레이드 토벌에 참여하면 영입됩니다.', yungon: '어달밤 단골 도장 30개를 모으면 영입됩니다.', fallen: '숨겨진 캐릭터입니다.' };

  const S = () => window.Save26.get();
  const tx = fn => window.Save26.tx(fn);
  const qa = () => !!window.QAMode?.on;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const valid = o => o && Array.isArray(o.recruited) && o.cleared && typeof o.cleared === 'object';

  // 라이브 저장(battlelab.single, 같은 사이트에서 교체되면 그대로 남아 있음)에서 영입 기록만 가져온다. 장비·골드는 가져오지 않음.
  function readLive() {
    try {
      const s = JSON.parse(localStorage.getItem('battlelab.single'));
      if (!s || s.v !== 1 || !Array.isArray(s.recruited)) return null;
      const rec = s.recruited.map(k => LIVE_ID[k]).filter(Boolean);
      if (s.jyRecruitDay) rec.push('jiyoung');                 // 라이브에서 지영 토벌 자격만 얻고 컷신을 아직 안 본 경우 = 획득한 것으로 처리
      const cleared = {};
      for (const [k, n] of Object.entries(s.cleared || {})) if (LIVE_MISSION[k]) cleared[LIVE_MISSION[k]] = Math.max(1, n | 0);
      return { recruited: rec, cleared, secret: !!(s.secretEunsuk || s.achievements?.friendBetrayal) };
    } catch (_) { return null; }
  }
  // 저장 상태. 처음 한 번만 만든다: 라이브 기록이 있으면 이전, 없으면 신규(동기만).
  function st() {
    const s = S();
    if (valid(s.story30)) return s.story30;
    const live = readLive();
    const rec = new Set(['donggi', ...(live?.recruited || [])]);
    s.story30 = { v: 1, recruited: ALL.filter(k => rec.has(k)), cleared: live?.cleared || {}, secret: !!live?.secret, from: live ? 'live' : 'new', at: Date.now() };
    if (rec.has('yungon')) { s.shop30 ||= { orders: 0, recruited: false }; s.shop30.recruited = true; }   // 어달밤 단골 화면이 다시 영입을 띄우지 않게
    window.Save26.persist();
    return s.story30;
  }
  const owned = k => st().recruited.includes(k);
  const has = k => qa() || owned(k);
  function grant(k, missionId) {
    if (!NAME[k]) return { ok: false };
    const isNew = !owned(k);
    const r = tx(() => { const t = st(); if (!t.recruited.includes(k)) t.recruited.push(k); if (missionId) t.cleared[missionId] = (t.cleared[missionId] || 0) + 1; if (k === 'fallen') t.secret = true; });
    return { ok: r.ok, isNew };
  }
  // 미션 상태: done(영입 완료) / open(도전 가능) / locked(선행 미션 필요)
  function missionState(m) {
    if (owned(m.id)) return 'done';
    return m.requires.every(owned) ? 'open' : 'locked';
  }
  const progress = () => { const n = MISSIONS.filter(m => owned(m.id)).length; return { n, max: MISSIONS.length }; };
  const josa = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '은' : '는'; };
  const lockMsg = k => `${NAME[k] || k}${josa(NAME[k] || k)} 아직 영입하지 않았어요. ` + (HOW[k] || `스토리 「${MISSIONS.find(m => m.id === k)?.title || ''}」 미션을 깨면 영입됩니다.`);
  const face = k => `<img src="assets/portraits/${k}.webp" alt="" loading="lazy" onerror="this.onerror=null;this.style.visibility='hidden'">`;

  function render(host) {
    const p = progress(), t = st();
    const cards = MISSIONS.map((m, i) => {
      const s = missionState(m), need = m.requires.filter(k => !owned(k));
      const who = m.players.map(k => NAME[k]).join(m.any ? ' 또는 ' : ', ');
      const lockTxt = need.length > 2 ? `앞의 미션을 모두 깨면 열림 (남은 영입 ${need.length}명)` : need.length ? `${need.map(k => NAME[k]).join(', ')} 영입 후 열림` : '';
      const ready = !!window.StoryRun30?.RUN[m.id];
      const go = m.players.map(a => `<button type="button" class="b30 ${s === 'open' ? 'main30' : ''}" data-act21="story30:play.${m.id}.${a}">${m.players.length > 1 ? NAME[a] + '(으)로 ' : ''}${s === 'done' ? '다시 도전' : '도전'}${ready ? '' : ' · 준비 중'}</button>`).join('');
      const btn = s === 'locked' ? `<button type="button" class="b30" disabled>🔒 잠김</button>`
        : go + (s === 'done' && ready ? `<button type="button" class="b30" data-act21="story30:scene.${m.id}">컷신 보기</button>` : '');
      const qaBtn = qa() && s !== 'done' ? `<button type="button" class="b30 qaOnly30" data-act21="story30:grant.${m.id}">영입 처리 테스트</button>` : '';
      return `<article class="mission30 ${s}30"><div class="mFace30">${s === 'locked' ? '<span class="mq30">?</span>' : face(m.id)}<b class="mNo30">${i + 1}</b></div>
        <div class="mBody30"><small>${esc(m.story)}${s === 'done' ? ' · <span class="ok30">영입 완료</span>' : ''}</small><h3>${s === 'locked' ? '???' : esc(m.title)}</h3>
        <p>${s === 'locked' ? esc(lockTxt) : esc(m.sub) + ' · 출전: ' + esc(who)}</p></div><div class="mAct30">${btn}${qaBtn}</div></article>`;
    }).join('');
    const sec = owned('fallen')
      ? `<article class="mission30 done30 secret30"><div class="mFace30">${face('fallen')}<b class="mNo30">★</b></div><div class="mBody30"><small>${SECRET.title} · <span class="ok30">영입 완료</span></small><h3>타락한 은숙</h3><p>은숙 미션의 숨겨진 결말</p></div><div class="mAct30"></div></article>`
      : `<article class="mission30 secret30 locked30"><div class="mFace30"><span class="mq30">★</span></div><div class="mBody30"><small>${SECRET.title}</small><h3>???</h3><p>${esc(SECRET.hint)}</p></div><div class="mAct30">${qa() ? `<button type="button" class="b30 qaOnly30" data-act21="story30:grant.fallen">영입 처리 테스트</button>` : ''}</div></article>`;
    host.innerHTML = `<div class="story30"><header class="storyHead30"><div><small>STORY</small><h2>주엽공고 사건 일지</h2></div><span class="count30">영입 ${p.n} / ${p.max}</span>${qa() ? `<button type="button" class="b30 qaOnly30" data-act21="story30:reset">스토리 처음으로(QA)</button>` : ''}</header>
      ${t.from === 'live' && !t.seenNote ? `<p class="hint30" role="status">기존 기록에서 영입한 캐릭터를 그대로 가져왔어요. 장비는 새로 시작합니다.</p>` : ''}
      <div class="missionList30">${cards}${sec}</div></div>`;
    if (t.from === 'live' && !t.seenNote) { t.seenNote = true; window.Save26.persist(); }
  }
  // 버튼 처리. true = 화면 다시 그리기
  function act(arg) {
    const [what, id, actor] = String(arg).split('.');   // menu21 이 ':' 로 한 번만 나누므로 '.' 사용
    if (what === 'play') {
      const m = MISSIONS.find(x => x.id === id); if (!m || missionState(m) === 'locked') return false;
      if (!window.StoryRun30?.RUN[id]) { window.Renew30?.toast('이 미션 전투는 다음 단계에서 붙입니다. (준비 중)'); return false; }
      void window.StoryRun30.start(id, actor || m.players[0]); return false;
    }
    if (what === 'scene') { if (window.StoryScenes30?.[id]) void window.StoryRun30.play(id, false); return false; }
    if (what === 'grant' && qa()) {
      const r = grant(id, MISSIONS.some(m => m.id === id) ? id : null);
      window.Renew30?.toast(r.ok ? `${NAME[id]} 영입 완료 (QA 테스트)` : '저장 실패 · 다시 시도하세요.'); return true;
    }
    if (what === 'reset' && qa()) {
      const r = tx(() => { const t = st(); t.recruited = ['donggi']; t.cleared = {}; t.secret = false; const sh = S().shop30; if (sh) sh.recruited = false; });
      window.Renew30?.toast(r.ok ? '스토리 영입을 처음 상태로 돌렸어요 (QA 모드라 캐릭터는 계속 선택 가능).' : '저장 실패'); return true;
    }
    return false;
  }
  // 지영: 라이브는 서버 토벌 판정(남은 HP 0 + 내 피해 1000 이상). 서버 연결 전 로컬 대역 = 지영 날 로컬 HP 0 + 이 판 피해 1000 이상.
  function hookRaid() {
    if (!window.Wear27) return;
    const sr = Wear27.settleRaid;
    Wear27.settleRaid = function (o = {}) {
      const out = sr.apply(this, arguments);
      try {
        const t = window.Renew30?.raidToday();
        if (o.boss === 'jiyoung' && t?.boss === 'jiyoung' && t.remainingHP <= 0 && (o.dealt || 0) >= 1000 && !owned('jiyoung')) { const r = grant('jiyoung'); if (r.ok && r.isNew) window.Renew30?.toast('지영 토벌 성공 · 신규 캐릭터 지영 영입!'); }
      } catch (_) { }
      return out;
    };
  }
  window.Story30 = { MISSIONS, SECRET, NAME, LIVE_ID, has, owned, grant, missionState, progress, lockMsg, render, act, state: st, _test: { readLive } };
  if (window.Save26) { st(); hookRaid(); } else console.warn('[story30] Save26 없음');
})();
