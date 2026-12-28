// rank-server30.js — 랭킹·월드 레이드 서버 어댑터 (2026-12-14). renew30.js 의 로컬 대역(Renew30.RankApi)을 같은 모양으로 바꿔 끼운다.
// 서버 = 라이브와 같은 Apps Script (D:\game\server\Code.gs · WaveRankingRewards.gs) 의 API 그대로:
//   GET  ?action=health | ranking&character= | raid_board
//   POST register · submit · wave_period_status · reward_claim · reward_ack · raid_status · raid_start · raid_submit
// 사용자 결정 2026-12-14: "연결 가능한 코드만 넣어 둔다. 라이브로 올릴 때 랭킹 서버만 초기화하고 그대로 사용".
//   → 기본은 꺼짐(로컬 대역 그대로). QA 빌드 점수가 라이브 순위표에 섞이지 않게.
//   켜기: localStorage 'juyeop.renewal.rankServer' = 'on' (주소를 바꾸려면 'juyeop.renewal.rankServerUrl' 에 /exec 주소)
//         또는 라이브 교체 때 CFG.enabled = true 로.
// 라이브 교체 체크리스트: ① 서버에서 resetWaveRanking 등으로 기록 초기화 ② 새 RANKING_EPOCH 를 스크립트 속성에 넣고 CFG.epoch 를 같은 값으로
//   ③ v29 레이드 요일표(Renew30.raidBossOf, 격일)와 서버 raidIdFor_(월수금일 지찬 / 화목토 지영)를 하나로 맞출 것 — 지금은 다르다.
// 계정: 라이브와 같은 기기 저장소(battlelab.profile, battlelab.reward.device.v2)를 그대로 읽어 같은 playerId·닉네임을 이어 쓴다.
(() => {
  'use strict';
  const CFG = {
    enabled: document.querySelector('meta[name="juyeop-live-version"]')?.content!=="v29-dev",
    url: 'https://script.google.com/macros/s/AKfycbwNbdh8exke0WeZPmRokyOWLeZhg9jBtISFDJ9gDVbwHnHMTUvP9KuZmVOeT8tkPwluOA/exec',
    epoch: 'season3-1201',   // 서버 스크립트 속성 RANKING_EPOCH 와 같아야 submit 이 받아들여진다
    timeout: 12000,
  };
  // v29 캐릭터 id → 서버(라이브) id
  const CHAR = { donggi: 'suit', hyeongon: 'summoner', eunsuk: 'support', giseop: 'runner', sanghun: 'octo', gyeongsu: 'stripe', jaehan: 'soccer', jeongyong: 'bear', fallen: 'fallen_support', gyeongchan: 'gyeongchan', yungon: 'yungon', jiyoung: 'jiyoung', daegeon: 'daegeon' };
  const ERR = { NICKNAME_TAKEN: '이미 쓰는 닉네임입니다.', INVALID_NICKNAME: '닉네임은 한글·영문·숫자 2~12자입니다.', NOT_REGISTERED: '닉네임 등록이 필요합니다.', RANKING_VERSION_EXPIRED: '랭킹 시즌이 바뀌었습니다 (epoch 확인).', RAID_DAILY_LIMIT: '오늘 레이드 참여 횟수를 다 썼습니다.', RAID_DEFEATED: '오늘 보스는 이미 토벌되었습니다.', RAID_RESET_SOON: '자정 직전이라 입장할 수 없습니다.', CLIENT_UPDATE_REQUIRED: '게임을 새로고침해 주세요.', REWARD_OTHER_DEVICE: '다른 기기에서 수령 중인 보상입니다.', AUTH_FAILED: '계정 확인 실패' };

  // ── 계정 (라이브 저장 키 공유) ──
  const PROFILE_KEY = 'battlelab.profile', DEVICE_KEY = 'battlelab.reward.device.v2', QUEUE_KEY = () => 'juyeop.renewal.rankQueue.' + CFG.epoch;
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = crypto.getRandomValues(new Uint8Array(1))[0] & 15; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
  function profile() {
    let p = null; try { p = JSON.parse(localStorage.getItem(PROFILE_KEY)); } catch (_) { }
    if (!p || !p.playerId || !p.token) { p = { playerId: uuid(), token: uuid() + uuid(), nickname: '', registered: false }; localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); }
    return p;
  }
  const saveProfile = p => localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  function deviceId() { let id = localStorage.getItem(DEVICE_KEY); if (!id) { id = uuid(); localStorage.setItem(DEVICE_KEY, id); } return id; }

  // ── 요청 ──
  async function call(opts, query = '') {
    if(window.localQA36 || window.Save26?.transferQA || !CFG.enabled) throw Error('QA: 서버 요청 차단');
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), CFG.timeout);
    try {
      const res = await fetch(CFG.url + query, { ...opts, signal: ctl.signal, redirect: 'follow' });
      const data = await res.json();
      if (!data || data.ok === false) { const e = Error(ERR[data?.error] || data?.error || 'server'); e.code = data?.error; throw e; }
      return data;
    } catch (e) { if (e.name === 'AbortError') throw Error('서버 응답 시간 초과'); throw e; } finally { clearTimeout(t); }
  }
  const get = q => call({ method: 'GET' }, '?' + new URLSearchParams({ ...q, _t: Date.now() }).toString());
  function legacyIds(){
    try{
      const old=JSON.parse(localStorage.getItem('battlelab.season2.gear.v1')||'{}');
      return [...new Set([...Object.keys(old.waveRewardReceipts||{}),...Object.keys(old.raidDailyReceipts||{})])].slice(0,2000);
    }catch{return []}
  }
  // Only authenticated raid snapshots count. Keep receipts with the local inventory.
  function creditGems32(state, me) {
    if (!state?.day || !CFG.enabled || !window.Save26 || Save26.transferQA || me!==profile().playerId) return;
    const s=Save26.get(), paid=s.raidGem32||{}, grants=[];
    function check(day,n,dead) {
      if(!day || day<'2026-12-15' || !Number.isSafeInteger(n) || n<0) return;
      const old=paid[day]||{}, count=Math.max(n,old.count||0);
      if(!count)return;
      const clear=!!(old.clear||dead), amount=count-(old.count||0)+(clear&&!old.clear?10:0);
      if(amount)grants.push({day,count,clear,amount});
    }
    check(state.day,state.attempts,state.remainingHP===0);
    const list=state.previousContributors;
    if(Array.isArray(list)&&state.previousDay<state.day&&state.previousMaxHP>0) {
      const mine=list.find(q=>q.id===me);
      check(state.previousDay,mine?Math.max(1,Number.isSafeInteger(mine.attempts)?mine.attempts:1):0,
        list.reduce((a,q)=>a+Number(q.damage||0),0)>=state.previousMaxHP);
    }
    if(!grants.length)return;
    const amount=grants.reduce((a,g)=>a+g.amount,0);
    const result=Save26.tx(()=>{
      s.gems=(s.gems||0)+amount;
      const log=s.raidGem32||={};
      for(const {day,count,clear} of grants)log[day]={count,clear};
    });
    if(result.ok){
      window.Renew30?.toast('월드 레이드 · 보석 +'+amount);
      if(['shop','raidIntro','character','equipment'].includes(window.menuQA21?.screen()))Save26.refresh();
    }else window.Renew30?.toast('보석 저장 실패 · 다시 접속해 주세요.');
  }
  let syncing32=false, lastSync32=0;
  async function syncGems(force=false){
    if(!CFG.enabled||syncing32||document.hidden||(!force&&Date.now()-lastSync32<30000))return;
    if(!profile().registered)return;
    syncing32=true;lastSync32=Date.now();
    try{await post({action:'raid_status'});}catch(e){console.warn('레이드 보석 동기화',e.message);}
    finally{syncing32=false;}
  }
  let raidBadge, waveBadge, waveSync=null, waveSyncAt=0;
  function waveRewardCount(){return waveBadge?.player===profile().playerId?waveBadge.count:0;}
  function setWaveBadge(data,player){
    if(player!==profile().playerId||!Array.isArray(data.rewards))return;
    const count=data.rewards.filter(r=>r.claimState==='available'||r.claimState==='reserved').length;
    waveBadge={player,count};waveSyncAt=Date.now();
    for(const btn of document.querySelectorAll('[data-act21="rank30:wave"]')){
      let badge=btn.querySelector('.dot28');if(!count){badge?.remove();continue;}
      if(!badge){badge=document.createElement('i');badge.className='dot28';btn.append(badge);}badge.textContent=String(count);
    }
  }
  async function syncWaveRewards(force=false){
    if(!CFG.enabled||document.hidden||!profile().registered||(!force&&Date.now()-waveSyncAt<120000))return;
    if(waveSync)return waveSync;
    waveSync=post({action:'wave_period_status'}).catch(e=>console.warn('웨이브 보상 동기화',e.message)).finally(()=>{waveSync=null;});return waveSync;
  }
  function raidRewardCount() {
    return raidBadge?.player === profile().playerId ? raidBadge.count : 0;
  }
  const post = body => {
    const p = profile(); body = { playerId: p.playerId, token: p.token, ...body };
    if (['wave_period_status', 'reward_claim', 'reward_ack', 'raid_status', 'raid_start', 'raid_submit'].includes(body.action)) body = { ...body, rewardVersion: 2, deviceId: deviceId(), legacyReceipts: legacyIds() };
    return call({ method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(data=>{
      if(body.action==='wave_period_status')setWaveBadge(data,p.playerId);
      if(['raid_status','raid_start','raid_submit'].includes(body.action)){
        if (Array.isArray(data.state?.rewards)) {
          raidBadge = { player: p.playerId, count: data.state.rewards.filter(r =>
            r.claimState === 'available' || r.claimState === 'reserved').length };
        }
        // Server is authoritative, including administrator resets (attempts may decrease).
        if(body.action==='raid_status' && data.state && p.playerId===profile().playerId && window.Save26 && window.Renew30){
          const st=data.state, today=Renew30.raidToday();
          if(st.day===today.day && st.boss===today.boss && Number.isSafeInteger(st.attempts) && st.attempts>=0 && Number.isFinite(st.maxHP) && st.maxHP>0 && Number.isFinite(st.remainingHP)){
            const r=Save26.get().raid30, dealt=Math.max(0,st.maxHP-st.remainingHP);
            if(r && (r.attempts!==st.attempts || r.dealt!==dealt || r.maxHP!==st.maxHP)){
              const saved=Save26.tx(()=>{r.attempts=st.attempts;r.dealt=dealt;r.maxHP=st.maxHP;});
              if(saved.ok && ['raidIntro','prepare'].includes(window.menuQA21?.screen())) Save26.refresh();
            }
          }
        }
        try{creditGems32(data.state,p.playerId);}catch(e){console.warn('레이드 보석 지급',e.message);}
        if(body.action==='raid_submit'&&!data.state)setTimeout(()=>syncGems(true),500);
      }
      return data;
    });
  };
  async function register(nickname) { const p = profile(); const r = await post({ action: p.registered ? 'rename' : 'register', nickname }); p.nickname = r.nickname || nickname; p.registered = true; saveProfile(p); flush(); return p.nickname; }
  async function ensureRegistered() {
    const p = profile(); if (p.registered) {flush();return true;}
    const n = (p.nickname || prompt('랭킹에 쓸 닉네임 (한글·영문·숫자 2~12자)', '') || '').trim(); if (!n) throw Error('닉네임 등록이 필요합니다.');
    await register(n); flush(); return true;
  }

  // ── 웨이브 기록 제출 (대기열: 실패해도 다음에 다시) ──
  const queue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY())) || []; } catch (_) { return []; } };
  const setQueue = q => localStorage.setItem(QUEUE_KEY(), JSON.stringify(q.slice(-30)));
  let flushing = false, waveStatus31='랭킹 기록 전송 대기';
  function reportWave31(t){waveStatus31=t;window.dispatchEvent(new Event('waveRankStatus31'));}
  async function flush() {
    if (!CFG.enabled || flushing || !queue().length) return;
    const p=profile();if(!p.registered&&!p.nickname){reportWave31('닉네임 등록 후 기록 전송');return;}flushing=true;reportWave31('랭킹 기록 전송 중');
    try { if(!p.registered)await register(p.nickname); for (const rec of queue()) { await post({ action: 'submit', rankingEpoch: CFG.epoch, ...rec }); setQueue(queue().filter(x => x.at !== rec.at)); } reportWave31('랭킹 기록 서버 접수 완료'); }
    catch (e) { reportWave31('랭킹 기록 전송 대기 · 자동 재시도');console.warn('[rank-server30] submit', e.message); } finally { flushing = false; }
  }
  function queueWave(cleared) {
    if (!CFG.enabled || !(cleared > 0) || window.QAMode?.on) return;   // QA 모드 판은 서버에 올리지 않음
    const actor = window.QAActor?.active, character = CHAR[actor]; if (!character) return;
    const loadout=Renew30.waveKit32(cleared), time=Math.floor(loadout.ms/1000), kills=runKills; runKills = 0;
    setQueue([...queue(), { at: Date.now(), character, loadout, kit35:loadout, wave: Math.floor(cleared), time: Math.min(time, 864000), level: loadout.level, kills: Math.min(kills, 1e7) }]); flush();
  }
  // 판 처치 수 (서버 기록용). 웨이브 모드 처치만 센다.
  let runKills = 0;
  if (typeof enemyDeath === 'function') { const prevDeath = enemyDeath; enemyDeath = function () { if (enemyMode === 'wave' && !window.StoryRun30?.active?.()) runKills++; return prevDeath.apply(this, arguments); }; }
  if (typeof reset14 === 'function') { const prevReset = reset14; reset14 = function () { runKills = 0; return prevReset.apply(this, arguments); }; }
  if (window.Renew30?.recordWave) { const prev = Renew30.recordWave; Renew30.recordWave = function (cleared) { const r = prev.apply(this, arguments); try { queueWave(cleared); } catch (e) { console.warn(e); } return r; }; }

  // ── 월드 레이드: 입장 시 raid_start, 끝나면 raid_submit (비동기 — 서버가 거절하면 그 판은 서버 기록에 안 들어감) ──
  let attempt = null;
  if (window.Renew30?.raidEnter) {
    const prev = Renew30.raidEnter;
    Renew30.raidEnter = async function (boss,day) {
      if(!CFG.enabled)return prev.apply(this,arguments);
      await ensureRegistered();
      const t=Renew30.raidToday(),block=Renew30.raidGate(t);
      if(t.day!==day||t.boss!==boss||block)return {ok:false,changed:true,msg:block||'레이드 날짜를 다시 확인하세요.'};
      const a={attemptId:uuid(),boss,character:CHAR[window.menuQA21.get().actor]};
      const d=await post({action:'raid_start',attemptId:a.attemptId,character:a.character});
      if(!d.state||d.state.day!==day||d.state.boss!==boss)return {ok:false,changed:true,msg:'오늘 보스를 다시 확인하세요.'};
      if(!Number.isSafeInteger(d.state.maxHP)||d.state.maxHP<=0||!Number.isSafeInteger(d.startedHP)||d.startedHP<=0||d.startedHP>d.state.maxHP)throw Error('서버 보스 체력 정보 오류');
      a.startedHP=d.startedHP;attempt=a;
      Save26.tx(()=>{const r=Save26.get().raid30;r.attempts=d.state.attempts;r.dealt=Math.max(0,d.state.maxHP-d.startedHP);r.maxHP=d.state.maxHP;});
      return {ok:true,maxHP:d.state.maxHP,startedHP:d.startedHP};
    };
  }
  if (window.Wear27?.settleRaid) {
    const prev = Wear27.settleRaid;
    Wear27.settleRaid = function (o = {}) {
      const r = prev.apply(this, arguments), a = attempt; attempt = null;
      if (a && !a.failed && CFG.enabled) {
        const send = () => post({ action: 'raid_submit', attemptId: a.attemptId, damage: Math.max(0, Math.min(Math.floor(o.dealt || 0), a.startedHP ?? 1e9)) }).catch(e => console.warn('[rank-server30] raid_submit', e.message));
        a.startedHP != null ? send() : setTimeout(send, 2500);   // 시작 응답이 늦게 오면 잠깐 기다림
      }
      return r;
    };
  }

  // ── 순위표·보상 (renew30 openRanking 이 쓰는 RankApi 를 그대로 바꿔 끼움) ──
  const local = window.Renew30?.RankApi ? { ...Renew30.RankApi } : null;
  const nf = n => Number(n || 0).toLocaleString();
  const NAME = new Proxy({}, { get: (_, v) => { const k = Object.keys(CHAR).find(k => CHAR[k] === v); return k ? (window.Story30?.NAME?.[k] || k) : undefined; } });   // Story30 은 이 파일보다 늦게 로드
  const server = {
    async board(mode, tab) {
      const me = profile().playerId;
      if (mode === 'wave') {
        await flush();
        if (tab === 'now') { await ensureRegistered(); const v = await post({ action: 'wave_period_status' }); return (v.ranking || []).map((r, i) => ({ rank: r.rank || i + 1, name: (r.nickname || r.name || 'Player')+' · '+(NAME[r.character]||r.character||''), wave:r.wave, time:r.time, loadout:r.kit35||r.loadout, value: r.wave + '웨이브', me: r.playerId === me })); }
        const d = await get({ action: 'ranking', character: 'all' }), rows = (d.ranking || []).map(r => ({ rank: r.rank, name: `${r.nickname} · ${NAME[r.character] || r.character}`, wave:r.wave, time:r.time, loadout:r.kit35||r.loadout, value: `${r.wave}웨이브 · ${nf(r.kills)}처치`, me: r.playerId === me }));
        return tab === 'me' ? rows.filter(r => r.me) : rows;
      }
      if (tab === 'me') { await ensureRegistered(); const s = (await post({ action: 'raid_status' })).state; return [{ rank: s.contributors.find(q => q.id === me)?.rank || '-', name: '오늘 내 피해', value: `${nf(s.myDamage)} 피해 · ${s.attempts}회 참여`, me: true }]; }
      const s = (await get({ action: 'raid_board' })).state, list = tab === 'prev' ? s.previousContributors : s.contributors;
      return (list || []).slice(0, 100).map(q => ({ rank: q.rank, name: `${q.name} · ${NAME[q.character] || q.character}`, value: nf(q.damage) + ' 피해', me: q.id === me }));
    },
    async rewards(mode) {
      await ensureRegistered();
      const list = mode === 'wave' ? (await post({ action: 'wave_period_status' })).rewards : (await post({ action: 'raid_status' })).state.rewards;
      if(mode==='wave'&&!Array.isArray(list))throw Error('웨이브 보상 응답 오류');
      const ST = { available: 'available', reserved: 'reserved', claimed: 'claimed', other_device: 'claimed', legacy_hold: 'claimed' };
      return (list || []).map(r => ({ id: r.id, mode, key: String(mode==='wave'?r.period||'':r.day||''), state: mode==='wave'?(['available','reserved','claimed','other_device','legacy_hold'].includes(r.claimState)?r.claimState:'unknown'):ST[r.claimState]||'claimed', label: mode === 'wave' ? `${r.period} 시작 기간 · ${r.rank}위` : `${r.day} 레이드 ${r.rank}위 · 피해 ${nf(r.damage)}` }));
    },
    // 서버 보상 = 순위 → v29 상자 (사용자 결정 2026-12-13: 1~3위 각자 상자, 4위부터 기본 상자). 서버가 준 live 형식 장비 내용은 쓰지 않는다.
    async claim(id) {
      const isWave=id.startsWith('wave:');
      const waveRank=isWave?Number(await this._rank(id)):null;
      if(isWave&&(!Number.isSafeInteger(waveRank)||waveRank<1))throw Error('웨이브 보상 순위 확인 실패');
      const d = await post({ action: 'reward_claim', rewardId: id }); if (d.claimState === 'claimed') throw Error('state');
      const rank = isWave?waveRank:Number(await this._rank(id))||99;if(!['reserved','available'].includes(d.claimState))throw Error('state');
      return { id, box: rank <= 3 ? 'rank' + rank : 'basic' };
    },
    async ack(id) { await post({ action: 'reward_ack', rewardId: id }); if(id.startsWith('wave:'))await syncWaveRewards(true);return true; },
    async _rank(id) {
      const mode = id.startsWith('wave:') ? 'wave' : 'raid';
      const list = mode === 'wave' ? (await post({ action: 'wave_period_status' })).rewards : (await post({ action: 'raid_status' })).state.rewards;
      return list.find(r => r.id === id)?.rank;
    },
  };
  if (CFG.enabled && window.Renew30?.RankApi) { Object.assign(Renew30.RankApi, server); flush();window.addEventListener('online',flush);document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});setInterval(flush,20000); }

  if(CFG.enabled){
    setTimeout(()=>syncGems(),1200);
    setTimeout(()=>syncWaveRewards(true),2500);
    window.addEventListener('online',()=>syncWaveRewards(true));
    document.addEventListener('visibilitychange',()=>syncWaveRewards());
    setInterval(()=>syncWaveRewards(),120000);
    window.addEventListener('online',()=>syncGems(true));
    document.addEventListener('visibilitychange',()=>syncGems());
    setInterval(()=>{
      const day=Renew30.kstDay(), rec=Save26.get().raidGem32?.[day];
      const prev=Save26.get().raidGem32?.[Renew30.kstDay(Date.now()-86400000)];
      if((rec&&!rec.clear)||(prev&&!prev.clear&&lastSync32<Date.parse(day+'T00:00:00+09:00')))syncGems();
    },120000);
  }
  // Separate runner endpoints. Existing wave/raid actions are unchanged.
  async function runnerBoard41(){
    const p=profile(),r=await get({action:'runner_board',playerId:p.playerId});
    if(r.version!==1||!Array.isArray(r.ranking))throw Error('미니게임 랭킹 서버 연결 대기');
    return {version:1,ranking:r.ranking.slice(0,100)};
  }
  async function runnerStart41(character){
    await ensureRegistered();
    const r=await post({action:'runner_start',character});
    if(r.version!==1||typeof r.attemptId!=='string')throw Error('랭킹 시작 실패');
    return {attemptId:r.attemptId};
  }
  async function runnerSubmit41(r){
    const result=await post({action:'runner_submit',attemptId:r.attemptId,character:r.character,score:r.score,distance:r.distance,pills:r.pills,kills:r.kills,durationMs:r.durationMs});
    if(result.version!==1)throw Error('랭킹 기록 실패');
    return {ok:true};
  }
  // Separate defense endpoints (Pokemon Defense R42).
  async function defenseBoard42(){
    const p=profile(),r=await get({action:'defense_board',playerId:p.playerId});
    if(r.version!==1||!Array.isArray(r.ranking))throw Error('디펜스 랭킹 서버 연결 대기');
    return {version:1,ranking:r.ranking.slice(0,100)};
  }
  async function defenseStart42(mode){
    await ensureRegistered();
    const r=await post({action:'defense_start',mode:mode||'path'});
    if(r.version!==1||typeof r.attemptId!=='string')throw Error('디펜스 랭킹 시작 실패');
    return {attemptId:r.attemptId};
  }
  async function defenseSubmit42(r){
    const result=await post({action:'defense_submit',attemptId:r.attemptId,mode:r.mode||'path',wave:r.wave,kills:r.kills,durationMs:r.durationMs});
    if(result.version!==1)throw Error('디펜스 랭킹 기록 실패');
    return {ok:true,score:result.score};
  }
  window.RankServer30 = {
    runnerBoard41, runnerStart41, runnerSubmit41,
    defenseBoard42, defenseStart42, defenseSubmit42,
    CFG, CHAR, raidRewardCount, waveRewardCount, syncWaveRewards, profile, register, flush, queue, syncGems, waveStatus:()=>waveStatus31, health: () => get({ action: 'health' }),
    // QA: 켜고 끄기 (새로고침 후 적용)
    enable(url) { localStorage.setItem('juyeop.renewal.rankServer', 'on'); if (url) localStorage.setItem('juyeop.renewal.rankServerUrl', url); return '새로고침하면 서버 연결'; },
    disable() { localStorage.removeItem('juyeop.renewal.rankServer'); return '새로고침하면 로컬 대역'; },
    local,
  };
})();

