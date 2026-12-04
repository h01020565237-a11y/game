(()=>{"use strict";
const endpoint="https://script.google.com/macros/s/AKfycbxjaKNHVxGKqmh0yNy-7dcwmkEmHR9TZ_D10_fEgn9RhIhIgQ4lBQaDESY73uFmbaJZ/exec"; // Set only after a separate public-data-only backend has been deployed.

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
  if(!faqPromise)faqPromise=fetch(new URL("qa/ai-help/public-faq.json",document.baseURI),{credentials:"omit",cache:"no-cache"}).then(r=>{if(!r.ok)throw Error();return r.json();}).catch(e=>{faqPromise=null;throw e;});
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
dialog.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><strong>주엽공고 AI 문의 · QA</strong><button type="button" data-close>닫기</button></div><p>공개된 게임 정보만 문의할 수 있습니다. 개인정보는 입력하지 마세요. Gemini 연결 테스트 중입니다.</p><div role="log" aria-live="polite" style="min-height:60px;max-height:35dvh;overflow:auto;text-align:left"></div><form style="display:flex;gap:6px;align-items:flex-end"><textarea aria-label="질문" maxlength="300" required rows="3" enterkeyhint="enter" placeholder="게임에 대해 질문하세요" style="min-width:0;flex:1;padding:8px;font:inherit;font-size:16px;resize:vertical;box-sizing:border-box;border-radius:8px"></textarea><button type="submit">전송</button></form>';
document.body.append(dialog);
const log=dialog.querySelector('[role=log]'),form=dialog.querySelector("form"),input=form.querySelector("textarea"),send=form.querySelector("button");
function add(who,msg){const p=document.createElement("p");p.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;margin:12px 0;padding:10px 12px;border-radius:8px;background:"+(who==="나"?"#1a3b58":"#0b1f32");const label=document.createElement("strong");label.style.cssText="display:block;margin-bottom:6px;color:"+(who==="나"?"#9fcfff":"#b5e4d1");label.textContent=who;const body=document.createElement("div");body.textContent=who==="나"?msg:formatAnswer(msg);p.append(label,body);log.append(p);log.scrollTop=log.scrollHeight;}
dialog.querySelector("[data-close]").onclick=()=>dialog.close();
for(const id of ["titleSettingsPanel","modeSet","pauseOpt"]){const panel=document.getElementById(id);if(!panel)continue;const b=document.createElement("button");b.type="button";b.className=id==="pauseOpt"?"pbtn blue small":"btn btn-blue";b.textContent="AI 문의";b.onclick=()=>{if(!dialog.open)dialog.showModal();};panel.append(b);}
form.onsubmit=async e=>{e.preventDefault();const q=input.value.trim();if(!q||q.length>300||send.disabled)return;input.value="";add("나",q);if(denied.test(q.normalize("NFKC"))){add("게임 안내","공개된 게임 정보만 안내할 수 있습니다.");return;}if(!endpoint){send.disabled=true;try{add("게임 안내",await publicAnswer(q));}finally{send.disabled=false;}return;}send.disabled=true;const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify({question:q}),signal:c.signal,credentials:"omit"});if(!r.ok)throw Error();const j=await r.json();if(typeof j.answer!=="string")throw Error();add("AI",j.answer.slice(0,3000));}catch{add("게임 안내",await publicAnswer(q));}finally{clearTimeout(t);send.disabled=false;}};
}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();