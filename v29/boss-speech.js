// 보스 공격 대사 말풍선. 전투 상태를 읽어서 그리기만 하고 값은 바꾸지 않는다.
// 대사는 타격 순서대로 적는다. 각 대사는 그 타격이 오기 전부터 떠서 피할 신호가 된다.
(() => {
  'use strict';
  const LINES = {
    teacherUlt: [{ text: '야!', size: 20 }, { text: '너!', size: 22 }, { text: '똑바로 안 해?!', size: 25 }],
  };
  const HEAD = 118, SIDE = 62, POP = 0.12, PAD = 14, EDGE = 8;
  const shown = new WeakMap();   // 공격 하나마다 지금 몇 번째 대사인지, 언제 떴는지

  function lineOf(action) {
    const lines = LINES[action?.type]; if (!lines) return null;
    const index = Math.min(lines.length - 1, action.hits || 0);
    let s = shown.get(action);
    if (!s || s.index !== index) shown.set(action, s = { index, since: action.t });
    return { ...lines[index], pop: Math.min(1, (action.t - s.since) / POP) };
  }
  // 플레이어 반대쪽에 띄우고, 화면 밖으로 나가면 다른 쪽에 띄운다.
  function sideOf(d, player, width, view) {
    const want = player.x > d.x ? -1 : 1, fits = s => s > 0 ? d.x + SIDE + width + EDGE < view.right : d.x - SIDE - width - EDGE > view.left;
    return fits(want) || !fits(-want) ? want : -want;
  }
  function bubble(c, d, line, player, view) {
    c.save();
    c.font = `900 ${line.size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(line.text).width + PAD * 2, h = line.size + PAD * 1.4, side = sideOf(d, player, w, view);
    c.translate(d.x + side * SIDE, Math.max(d.y - HEAD, view.top + h / 2 + EDGE)); c.scale(0.6 + 0.4 * line.pop, 0.6 + 0.4 * line.pop);
    const left = side > 0 ? 0 : -w, root = side * 4;
    const shape = () => { c.beginPath(); c.roundRect(left, -h / 2, w, h, 10); c.moveTo(root, -7); c.lineTo(-side * 14, 2); c.lineTo(root, 9); c.closePath(); };
    c.lineJoin = 'round'; c.strokeStyle = '#2a1f25'; c.lineWidth = 6; shape(); c.stroke();
    c.fillStyle = '#fffaf0'; shape(); c.fill('nonzero');
    c.fillStyle = '#c62f27'; c.fillText(line.text, left + w / 2, 1);
    c.restore();
  }
  // getView: 대사가 있을 때만 화면 영역을 계산하려고 함수로 받는다.
  function draw(c, enemies, player, getView) {
    for (const d of enemies) {
      if (d.dead || d.hp <= 0) continue;
      const line = lineOf(d.action19); if (line) bubble(c, d, line, player, getView());
    }
  }
  window.BossSpeech = { draw };
})();
