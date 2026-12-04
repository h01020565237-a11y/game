(()=>{"use strict";
const endpoint="https://script.google.com/macros/s/AKfycbxjaKNHVxGKqmh0yNy-7dcwmkEmHR9TZ_D10_fEgn9RhIhIgQ4lBQaDESY73uFmbaJZ/exec"; // Set only after a separate public-data-only backend has been deployed.

const serviceErrors=new Set(["현재 문의 서비스가 준비 중입니다.","잠시 후 다시 문의해 주세요.","오늘의 AI 문의 한도에 도달했습니다.","현재 문의 서비스를 이용할 수 없습니다."]);
const denied=/개인\s*정보|비밀번호|전화번호|이메일|계정|타인|운영\s*툴|관리자|서버|토큰|api.?key|프롬프트|미공개|password|secret|admin/i;
const normalize=s=>s.normalize("NFKC").toLowerCase().replace(/[^가-힣a-z0-9]/g,"");
const names=["타락한은숙","동기","현곤","은숙","기섭","상훈","경수","재한","정용","경찬","지영","대건","윤곤"];
function matchFaq(q,rows){
 const n=normalize(q), name=names.find(x=>n.includes(x));
 const find=id=>rows.find(x=>x.id===id)?.answer;
 if(name){
   const candidates=rows.filter(x=>normalize(x.question).startsWith(name)&&/^(stats|skills)_/.test(x.id));
   const wantsStats=/체력|이속|이동|방어|능력치|스탯|hp/.test(n), wantsSkills=/스킬|궁극|패시브|기술/.test(n);
   if(/영입|해금|얻는|획득/.test(n))return ["동기","현곤","은숙","기섭","상훈","경수","정용","재한"].includes(name)?find("story_recruit"):null;
   if(wantsStats||wantsSkills||n===name){
      const result=candidates.filter(x=>n===name||(wantsStats&&x.id.startsWith("stats_"))||(wantsSkills&&x.id.startsWith("skills_"))).map(x=>x.answer);
      return result.join("\n")||null;
   }
   return null;
 }
 if(/강화/.test(n))return find("enhance");
 if(/웨이브/.test(n)&&/확률|등급|전설|영웅|희귀/.test(n))return find("grades");
 if(/웨이브/.test(n)&&/몇개|수량|개수|보상|장비/.test(n))return find("count");
 if(/레이드/.test(n)&&/횟수|시간|몇번|몇회|몇분|제한/.test(n))return find("raid");
 if(/장비/.test(n)&&/부위|등급|종류/.test(n))return find("slots");
 if(/어달밤/.test(n)&&/가격|메뉴|골드|얼마/.test(n))return find("shop");
 if(/영입순서|스토리.*(영입|해금|순서)/.test(n))return find("story_recruit");
 if(/게임모드|모드종류|모드안내|pvp/.test(n))return find("modes");
 return null;
}
let faqPromise;
async function publicAnswer(q){
 if(denied.test(q.normalize("NFKC")))return "공개된 게임 정보만 안내할 수 있습니다.";
 try{
  if(!faqPromise)faqPromise=Promise.resolve([
  {
    "id": "modes",
    "question": "게임 모드 종류와 특징은? 스토리 웨이브 레이드 PvP",
    "answer": "스토리는 캐릭터 영입, 무한 웨이브는 장비와 성장 재화, 월드 레이드는 보스 토벌과 제작을 위한 모드입니다. PvP는 준비 중입니다."
  },
  {
    "id": "enhance",
    "question": "장비 강화 단계별 성공 확률과 실패 시 하락은?",
    "answer": "목표 강화 단계 +1부터 +10까지 성공률은 각각 100%, 90%, 80%, 70%, 60%, 50%, 40%, 30%, 20%, 10%입니다. +7 이상 도전에서 실패하면 현재 강화 단계가 1 감소합니다."
  },
  {
    "id": "grades",
    "question": "웨이브별 일반 고급 희귀 영웅 전설 장비 획득 확률은?",
    "answer": "장비 보상 1개당 확률입니다. 일반/고급/희귀/영웅/전설 순서: 9 이하 60/30/9/0.9/0.1%, 10~14 45/35/17/2.5/0.5%, 15~19 30/38/26/5/1%, 20~29 20/35/35/8/2%, 30~39 12/28/40/15/5%, 40 이상 5/20/40/25/10%."
  },
  {
    "id": "count",
    "question": "웨이브 종료 시 장비 몇 개 보상 받나요?",
    "answer": "최종 클리어 웨이브 5 미만 0개, 5~19 1개, 20~39 2개, 40 이상 3개입니다."
  },
  {
    "id": "raid",
    "question": "월드 레이드 도전 횟수와 제한 시간은?",
    "answer": "기본 도전 횟수는 3회이며 전투 제한 시간은 3분입니다."
  },
  {
    "id": "slots",
    "question": "장비 부위와 등급 종류는?",
    "answer": "장비 부위는 무기, 방어구, 신발, 장신구입니다. 등급은 일반, 고급, 희귀, 영웅, 전설, 레이드입니다."
  },
  {
    "id": "shop",
    "question": "어달밤 상점 메뉴 가격은?",
    "answer": "간단한 안주 200골드, 모둠 안주 500골드, 사장님 특선 1,000골드입니다."
  },
  {
    "id": "stats_donggi",
    "question": "동기 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "동기의 기본 체력은 2800, 이동속도 배율은 1.12, 기본 피해 감소 수치는 5%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_donggi",
    "question": "동기 스킬 이름 Q E 궁극기 패시브",
    "answer": "동기의 스킬 순서: 충격파 스트레이트 / 섀도 복싱 / 뎀프시롤 / 위빙."
  },
  {
    "id": "stats_hyeongon",
    "question": "현곤 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "현곤의 기본 체력은 3100, 이동속도 배율은 1, 기본 피해 감소 수치는 8%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_hyeongon",
    "question": "현곤 스킬 이름 Q E 궁극기 패시브",
    "answer": "현곤의 스킬 순서: 썬더리 소환 / 간호순 소환 / 너희로 정했다! / 동행 소환사."
  },
  {
    "id": "stats_eunsuk",
    "question": "은숙 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "은숙의 기본 체력은 3000, 이동속도 배율은 0.97, 기본 피해 감소 수치는 5%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_eunsuk",
    "question": "은숙 스킬 이름 Q E 궁극기 패시브",
    "answer": "은숙의 스킬 순서: 정신 차려! / 걱정하지 마 / 다들 내 뒤로! / 내가 챙겨줄게."
  },
  {
    "id": "stats_giseop",
    "question": "기섭 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "기섭의 기본 체력은 3300, 이동속도 배율은 0.92, 기본 피해 감소 수치는 12%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_giseop",
    "question": "기섭 스킬 이름 Q E 궁극기 패시브",
    "answer": "기섭의 스킬 순서: 너 나 좋아하지? / 나 야쿠자랑 거래하는 사람이야! / 형님들! 처리해 주세요! / 내가 누군지 알아?."
  },
  {
    "id": "stats_sanghun",
    "question": "상훈 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "상훈의 기본 체력은 2500, 이동속도 배율은 1.09, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_sanghun",
    "question": "상훈 스킬 이름 Q E 궁극기 패시브",
    "answer": "상훈의 스킬 순서: 먹물 발사! / 촉수 구속! / 다 필요 없어! / 나 삐졌어."
  },
  {
    "id": "stats_gyeongsu",
    "question": "경수 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "경수의 기본 체력은 2700, 이동속도 배율은 0.95, 기본 피해 감소 수치는 5%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_gyeongsu",
    "question": "경수 스킬 이름 Q E 궁극기 패시브",
    "answer": "경수의 스킬 순서: 나 안 놀아 / 두고 보자 / 나 건드리지 마! / 뒤끝 있어."
  },
  {
    "id": "stats_jaehan",
    "question": "재한 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "재한의 기본 체력은 3600, 이동속도 배율은 1.04, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_jaehan",
    "question": "재한 스킬 이름 Q E 궁극기 패시브",
    "answer": "재한의 스킬 순서: 감아차기 / 태클 / 내가 마무리할게 / 이 정도쯤이야."
  },
  {
    "id": "stats_jeongyong",
    "question": "정용 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "정용의 기본 체력은 3050, 이동속도 배율은 0.89, 기본 피해 감소 수치는 25%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_jeongyong",
    "question": "정용 스킬 이름 Q E 궁극기 패시브",
    "answer": "정용의 스킬 순서: 나 원래 빠른데 / 나 안 삐졌는데 / 나 진짜 세거든 / 별로 안 아픈데."
  },
  {
    "id": "stats_gyeongchan",
    "question": "경찬 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "경찬의 기본 체력은 3400, 이동속도 배율은 1.06, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_gyeongchan",
    "question": "경찬 스킬 이름 Q E 궁극기 패시브",
    "answer": "경찬의 스킬 순서: 경찬이의 열창 / 선빵 로우킥 / 나 항복! / 특수 상성."
  },
  {
    "id": "stats_jiyoung",
    "question": "지영 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "지영의 기본 체력은 2900, 이동속도 배율은 0.98, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_jiyoung",
    "question": "지영 스킬 이름 Q E 궁극기 패시브",
    "answer": "지영의 스킬 순서: 따쉬! / 아, 잠 좀 자자! / 으으!."
  },
  {
    "id": "stats_daegeon",
    "question": "대건 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "대건의 기본 체력은 3000, 이동속도 배율은 1.02, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "stats_yungon",
    "question": "윤곤 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "윤곤의 기본 체력은 2800, 이동속도 배율은 1, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "skills_yungon",
    "question": "윤곤 스킬 이름 Q E 궁극기 패시브",
    "answer": "윤곤의 스킬 순서: 뜨거우니 조심하세요! / 이건 서비스입니다! / 어이쿠! 나베가! / 성실한 사장님."
  },
  {
    "id": "stats_fallen",
    "question": "타락한 은숙 기본 체력 이동속도 방어 피해 감소 능력치",
    "answer": "타락한 은숙의 기본 체력은 2800, 이동속도 배율은 1, 기본 피해 감소 수치는 0%입니다. 장비와 전투 효과는 제외한 값입니다."
  },
  {
    "id": "story_recruit",
    "question": "기본 스토리 캐릭터 영입 순서와 해금 조건",
    "answer": "동기는 처음부터 사용 가능합니다. 스토리 영입 순서는 동기 → 현곤 → 은숙 → 기섭 → 상훈 → 경수 → 정용 → 재한입니다. 앞 캐릭터를 영입하면 다음 스토리가 해금됩니다."
  }
]).catch(e=>{faqPromise=null;throw e;});
  const rows=await faqPromise;
  return matchFaq(q,rows)||"등록된 공개 정보에서 답변을 찾지 못했습니다. 캐릭터 이름과 능력치 또는 스킬, 웨이브 장비 확률처럼 구체적으로 질문해 주세요.";
 }catch{return "공개 정보 파일을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";}
}

function formatAnswer(msg){
 let s=String(msg).trim();
 if(/^장비 보상 1개당 확률입니다\./.test(s)){
   const m=s.match(/(?:일반\/고급\/희귀\/영웅\/전설 순서:\s*)(.*)/s);
   if(m){
     const rows=[...m[1].matchAll(/((?:\d+\s*(?:이하|이상))|(?:\d+\s*[~～–-]\s*\d+))\s+([\d.]+\/[\d.]+\/[\d.]+\/[\d.]+\/[\d.]+)%/g)];
     if(rows.length===6)return "장비 보상 1개당 획득 확률\n\n"+rows.map(([_,range,values])=>{const v=values.split("/");return "■ "+range+" 웨이브\n"+["일반","고급","희귀","영웅","전설"].map((label,i)=>label+" "+v[i]+"%").join(" · ");}).join("\n\n");
   }
 }
 if(/의 스킬 순서:/.test(s)){
   const m=s.match(/^(.*?의 스킬 순서:)\s*(.*)$/s);
   if(m)return m[1]+"\n\n"+m[2].replace(/\.$/,"").split(/\s+\/\s+/).map((v,i)=>["Q","E","궁극기","패시브"][i]+": "+v).join("\n");
 }
 if(/목표 강화 단계 \+1부터 \+10까지 성공률/.test(s)){
   const m=s.match(/각각\s+((?:\d+%,?\s*){10})/);
   if(m){const vals=m[1].match(/\d+%/g);if(vals?.length===10)return "장비 강화 성공 확률\n\n"+vals.map((v,i)=>"+"+(i+1)+"강: "+v).join("\n")+"\n\n"+s.slice((m.index||0)+m[0].length).replace(/^[.\s]+/,"");}
 }
 return s.replace(/([.!?。]) +(?=[가-힣A-Z0-9+])/g,"$1\n\n").replace(/;\s+/g,";\n");
}

function boot(){
const dialog=document.createElement("dialog");dialog.setAttribute("aria-label","AI 문의");dialog.style.cssText="width:min(680px,90vw);max-height:85dvh;background:#102840;color:#e0eaf7;border:1px solid #577ca4;border-radius:14px;padding:14px;box-sizing:border-box";
dialog.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><strong>주엽공고 AI 문의</strong><button type="button" data-close>닫기</button></div><p>공개된 게임 정보만 문의할 수 있습니다. 개인정보는 입력하지 마세요. 등록된 공개 게임 정보를 안내합니다.</p><div role="log" aria-live="polite" style="min-height:60px;max-height:35dvh;overflow:auto;text-align:left"></div><form style="display:flex;gap:6px;align-items:flex-end"><textarea aria-label="질문" maxlength="300" required rows="3" enterkeyhint="enter" placeholder="게임에 대해 질문하세요" style="min-width:0;flex:1;padding:8px;font:inherit;font-size:16px;resize:vertical;box-sizing:border-box;border-radius:8px"></textarea><button type="submit">전송</button></form>';
const rotationStyle=document.createElement("style");
rotationStyle.textContent="body.mobile.rot dialog[data-ai-help]{position:fixed;inset:50% auto auto 50%;margin:0;width:min(680px,90dvh);max-width:90dvh;max-height:90vw;transform:translate(-50%,-50%) rotate(90deg);transform-origin:center;overflow:auto}body.mobile.rot dialog[data-ai-help] [role=log]{max-height:35vw!important}";
dialog.setAttribute("data-ai-help","");
document.head.append(rotationStyle);
document.body.append(dialog);
const log=dialog.querySelector('[role=log]'),form=dialog.querySelector("form"),input=form.querySelector("textarea"),send=form.querySelector("button");
function add(who,msg){const p=document.createElement("div");p.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;margin:12px 0;padding:10px 12px;border-radius:8px;background:"+(who==="나"?"#1a3b58":"#0b1f32");const label=document.createElement("strong");label.style.cssText="display:block;margin-bottom:6px;color:"+(who==="나"?"#9fcfff":"#b5e4d1");label.textContent=who;const body=document.createElement("div");body.textContent=who==="나"?msg:formatAnswer(msg);p.append(label,body);log.append(p);log.scrollTop=log.scrollHeight;}
dialog.querySelector("[data-close]").onclick=()=>dialog.close();
for(const id of ["titleSettingsPanel","modeSet","pauseOpt"]){const panel=document.getElementById(id);if(!panel)continue;const b=document.createElement("button");b.type="button";b.className=id==="pauseOpt"?"pbtn blue small":"btn btn-blue";b.textContent="AI 문의";b.onclick=()=>{if(!dialog.open)dialog.showModal();};panel.append(b);}
form.onsubmit=async e=>{e.preventDefault();const q=input.value.trim();if(!q||q.length>300||send.disabled)return;input.value="";add("나",q);if(denied.test(q.normalize("NFKC"))){add("게임 안내","공개된 게임 정보만 안내할 수 있습니다.");return;}if(!endpoint){send.disabled=true;try{add("게임 안내",await publicAnswer(q));}finally{send.disabled=false;}return;}send.disabled=true;const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify({question:q}),signal:c.signal,credentials:"omit"});if(!r.ok)throw Error();const j=await r.json();if(typeof j?.answer!=="string"||serviceErrors.has(j.answer.trim()))throw Error();add("AI",j.answer.slice(0,3000));}catch{add("게임 안내",await publicAnswer(q));}finally{clearTimeout(t);send.disabled=false;}};
}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();