// 왼쪽 체력·웨이브 패널의 실제 크기를 재서, 그 아래 로비 버튼과 카드 목록이 겹치지 않게 한다.
(() => {
  'use strict';
  const stage = document.querySelector('.stage'), hud = document.getElementById('hud14');
  const wave = hud.children[1], lobby = document.getElementById('openMenu21');
  function measure() {
    if (!wave.offsetHeight) return;   // 화면이 숨겨져 있을 때는 이전 값을 유지
    stage.style.setProperty('--hud-left-end', hud.offsetTop + wave.offsetTop + wave.offsetHeight + 'px');
    if (lobby?.offsetWidth) stage.style.setProperty('--lobby-width', lobby.offsetWidth + 'px');
  }
  const watch = new ResizeObserver(measure);
  for (const el of [stage, hud, wave, lobby]) if (el) watch.observe(el);
  measure();

  // 화면 밖 적 화살표(캔버스 좌표 960×600)가 패널 밑에 숨지 않게 왼쪽 줄은 오른쪽으로, 위쪽 체력바는 아래로 비킨다.
  const GAP = 34, leftColumn = [hud.children[0], wave, lobby, document.getElementById('inventory14')], topBars = ['boss18', 'raid16'].map(id => document.getElementById(id));
  const canvas = stage.querySelector('canvas');
  function edges(els) {
    const o = canvas.getBoundingClientRect(), k = 600 / o.height, r = els.filter(e => e?.offsetWidth).map(e => e.getBoundingClientRect());
    return r.length && { left: (Math.min(...r.map(v => v.left)) - o.left) * k, right: (Math.max(...r.map(v => v.right)) - o.left) * k, bottom: (Math.max(...r.map(v => v.bottom)) - o.top) * k };
  }
  function avoid(x, y) {
    const side = edges(leftColumn), top = edges(topBars);
    if (side && x < side.right + GAP && y < side.bottom + GAP) x = side.right + GAP;
    if (top && x > top.left - GAP && x < top.right + GAP && y < top.bottom + GAP) y = top.bottom + GAP;
    return { x, y };
  }
  window.HudLayout = { avoid };
})();
