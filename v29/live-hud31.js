// Live battle HUD and accessible result presentation; no combat changes.
(()=>{
'use strict';
if(window.QAMode?.live===false)return;
const hud=ui('hud14'),inv=ui('inventory14'),modal=ui('modal14'),choices=ui('choices14'),actions=ui('pauseActions14'),title=ui('title14');
hud.append(inv);
ui('settings14').hidden=true;ui('openMenu21').hidden=true;
const style=document.createElement('style');
style.textContent=`
.stage #settings14,.stage #openMenu21,.stage #restart14{display:none!important}
.stage #hud14{grid-template-areas:"hp . pause" "wave . pause" "cards . pause";grid-template-rows:auto auto auto;align-items:start;row-gap:5px}
.stage #hud14 #inventory14{grid-area:cards;position:static!important;top:auto!important;left:auto!important;max-width:none!important;width:100%;display:flex;flex-wrap:wrap;gap:3px;align-items:flex-start;min-width:0;pointer-events:none;margin:0}
.stage #hud14 #inventory14:empty{display:none}
.stage #inventory14 span{min-width:0;white-space:nowrap;font-size:11px!important;line-height:1.15;padding:2px 4px;gap:2px}
.stage #inventory14 img{width:20px;height:20px;object-fit:contain}
#modal14 .panel14:has(.resultSummary31){width:min(560px,88%);max-height:88%;padding:12px 18px;box-sizing:border-box;text-align:left;overflow:auto}
#modal14 .panel14:has(.resultSummary31) h2{text-align:center;font-size:clamp(18px,3.5vh,25px);margin:0 0 9px}
#modal14 #choices14.resultSummary31{display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;text-align:left;justify-content:stretch;line-height:1.4;font-size:clamp(12px,2.9vh,15px);color:#eef3fa}
#choices14 .resultLine31{padding:4px 6px;border-bottom:1px solid #a9bbd22e;min-width:0;overflow-wrap:anywhere}
#choices14 .resultLine31.full{grid-column:1/-1}
#choices14 .resultLine31 strong{color:#f7d699;font-weight:800}
#modal14 .panel14:has(.resultSummary31) #pauseActions14{display:flex;justify-content:center;gap:8px;margin-top:10px}
#choices14 .rankStatus31{grid-column:1/-1;font-size:12px;color:#d1deef;padding:4px 6px}
`;
document.head.append(style);
ui('pause14btn').onclick=()=>{if(enemyPause||enemyFailed||pause14)return;pause14=true;clearInput();title.textContent='일시정지';choices.replaceChildren();choices.classList.remove('resultSummary31');ui('resume14').hidden=false;actions.hidden=false;modal.hidden=false;};
const clean=s=>s.replace(/QA 전용,?\s*서버 저장 없음|서버 저장 없음|서버 미연동|\s*\(QA\)|\s*·\s*QA\b|\bQA\b/g,'').replace(/\s*·\s*·\s*/g,' · ').replace(/\s*·\s*$/,'').trim();
let lastRaw='',rendering=false;
function format(){if(rendering)return;
 const isResult=!modal.hidden&&!actions.hidden&&ui('resume14').hidden&&!choices.querySelector('button')&&!choices.querySelector('.card14');
 if(!isResult){choices.classList.remove('resultSummary31');lastRaw='';return}
 if(choices.querySelector('.resultLine31'))return;
 const raw=clean(choices.textContent);if(!raw)return;lastRaw=raw;rendering=true;
 const parts=raw.split(/\s*·\s*/).filter(Boolean);const rows=parts.map(t=>{const e=document.createElement('div');e.className='resultLine31'+(/^(획득 경험치|레벨업)/.test(t)?' growthResult35 full':t.length>25?' full':'');const m=t.match(/^(획득 경험치|레벨업|획득 골드|클리어|준 피해|보급 수령|재료|장비 획득:|진화 조각 추첨:)\s*(.*)$/);if(m){const b=document.createElement('strong');b.textContent=m[1];e.append(b,document.createTextNode(' '+m[2]))}else e.textContent=t;return e});
 choices.classList.add('resultSummary31');choices.replaceChildren(...rows);
 if(enemyMode==='wave'&&!window.StoryRun30?.active?.()){
   const k=Classic35.kit(),details=document.createElement('details'),summary=document.createElement('summary');
   details.style.cssText='grid-column:1/-1;padding:4px 6px;font-size:13px;line-height:1.55';
   summary.textContent='출전 Lv.'+k.level+' · 장비와 카드 보기';summary.style.cursor='pointer';details.append(summary);
   for(const text of [...k.gear.map(x=>x.slot+'　'+Classic35.label(x)),'보조 무기　'+(k.aux.join(' · ')||'선택 없음')]){
     const line=document.createElement('div');line.textContent=text;details.append(line);
   }
   choices.append(details);
 }
 if(enemyMode==='wave'&&/클리어 [1-9]/.test(raw)&&window.RankServer30){const s=document.createElement('div');s.className='rankStatus31';s.textContent=RankServer30.waveStatus?.()||'랭킹 기록 확인 중';choices.append(s)}
 rendering=false;
}
const observer=new MutationObserver(format);observer.observe(modal,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
window.addEventListener('waveRankStatus31',()=>{const e=choices.querySelector('.rankStatus31');if(e)e.textContent=window.RankServer30?.waveStatus()||''});
})();

// Wave time uses the same simulation clock as score submission.
(()=>{
 const timer=document.createElement('time');
 timer.id='waveClock32';timer.hidden=true;timer.setAttribute('aria-label','웨이브 경과 시간');
 stage14.append(timer);
 const css=document.createElement('style');
 css.textContent=`
 .stage #waveClock32{position:absolute;top:2%;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;background:#17151ed9;color:#fff;font:800 clamp(14px,2vw,20px)/24px system-ui;font-variant-numeric:tabular-nums;border-radius:6px;padding:0 12px;text-shadow:0 1px 2px #000}
 .stage #boss18,.stage #raid16{top:calc(2% + 32px);width:38%;max-width:440px;box-sizing:border-box;padding:4px 8px;background:#15120fe0}
 .stage #boss18>div:first-child{font-size:clamp(10px,1.35vw,13px);gap:4px}
 .stage #bossHp18{font-size:inherit;white-space:nowrap}
 .stage #boss18 .bossTrack18{height:6px;margin:2px 0}
 .stage #bossRule18{font-size:11px;line-height:14px}
 .rankBody30 .waveRow32{grid-template-columns:28px minmax(0,1fr) auto;gap:3px 8px;text-align:left;overflow-wrap:anywhere}
 .waveRow32>div{grid-column:2/-1;font-size:13px;line-height:1.4}
 .waveRow32 small{display:inline-block;margin-right:8px;font-size:12px;font-weight:800;color:#605348}
 .rankBody30 .waveRow32{height:auto;min-height:max-content;padding:9px 10px;white-space:normal}.waveRow32 em{white-space:nowrap;font-size:14px}
 `;
 document.head.append(css);
 let last=-1;
 const prev=updateEnemyHUD;
 updateEnemyHUD=function(){
   const result=prev.apply(this,arguments);
   const hide=enemyMode!=='wave'||!!window.StoryRun30?.active?.()||ended14;
   if(timer.hidden!==hide)timer.hidden=hide;
   const sec=Math.floor(Classic35.clock());
   if(!hide&&(last!==sec||timer.dataset.hot!==String(Classic35.rage()))){timer.dataset.hot=String(Classic35.rage());
     last=sec;timer.style.background=Classic35.rage()?'#a22119ee':'';timer.textContent=(Classic35.rage()?'광폭화 ':'')+String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
   }
   return result;
 };
})();
