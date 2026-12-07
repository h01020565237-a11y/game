/* QA 애드온: 팝업 공통 안전장치
   - 오른쪽 위 ✕ 닫기 버튼을 항상 보이게 고정(내용이 길어 아래 '닫기'가 화면 밖으로 밀려도 닫을 수 있게)
   - 팝업 바깥(어두운 배경) 누르면 닫기
   - V22가 '닫기'를 잠그는 동안(룰렛 회전 중 등)은 ✕·바깥 누르기도 같이 잠금 → 중간에 닫혀서 보상 처리 꼬이는 것 방지 */
(function(){
  const m=document.getElementById('modal'),close=document.getElementById('close');if(!m||!close)return;
  const locked=()=>close.disabled||close.hidden;
  const x=document.createElement('button');x.type='button';x.id='qaModalX';x.setAttribute('aria-label','닫기');x.textContent='✕';
  x.onclick=()=>{if(!locked())m.close()};m.prepend(x);
  const sync=()=>{x.hidden=locked()};
  new MutationObserver(sync).observe(close,{attributes:true,attributeFilter:['disabled','hidden']});sync();
  m.addEventListener('click',e=>{if(e.target!==m||locked())return;const r=m.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)m.close()});
  m.addEventListener('cancel',e=>{if(locked())e.preventDefault()}); // Esc도 잠금 중엔 막음
})();
