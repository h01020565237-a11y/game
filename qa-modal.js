/* QA 애드온: 팝업 공통 안전장치
   - 오른쪽 위 닫기(X) 버튼: 제목과 같은 줄에 고정 (내용이 길어도 항상 보임)
   - X가 있으면 아래쪽 '닫기' 버튼은 숨김 (같은 일을 하는 버튼이 두 줄로 나오지 않게). '확인'·'받기' 등 다른 글자면 그대로 둠
   - 팝업 바깥(어두운 배경) 누르면 닫기
   - V22가 '닫기'를 잠그는 동안(룰렛 회전 중 등) X·바깥 누르기도 같이 잠금 → 중간에 닫혀서 보상 처리 꼬이는 것 방지 */
(function(){
  const m=document.getElementById('modal'),close=document.getElementById('close');if(!m||!close)return;
  const locked=()=>close.disabled||close.hidden;
  const x=document.createElement('button');x.type='button';x.id='qaModalX';x.setAttribute('aria-label','닫기');x.textContent='✕';
  x.onclick=()=>{if(!locked())m.close()};m.prepend(x);
  const sync=()=>{x.hidden=locked();m.classList.toggle('qaPlainClose',!locked()&&close.textContent.trim()==='닫기')};
  new MutationObserver(sync).observe(close,{attributes:true,attributeFilter:['disabled','hidden'],childList:true,characterData:true,subtree:true});sync();
  m.addEventListener('click',e=>{if(e.target!==m||locked())return;const r=m.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)m.close()});
  m.addEventListener('cancel',e=>{if(locked())e.preventDefault()}); // Esc도 잠금 중엔 막음
  m.addEventListener('close',()=>{m.classList.remove('qaWide');const b=document.getElementById('mb');if(b)b.scrollTop=0});
})();
