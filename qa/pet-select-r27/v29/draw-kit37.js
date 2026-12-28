// draw-kit37.js — 매 프레임 여러 번 쓰는 그리기를 가볍게 (2026-12-15, 웨이브 렉 해소). 보이는 모양은 그대로, 판정과 무관.
//   label: 적 이름처럼 안 바뀌는 글자를 한 번만 그려 두고 그림으로 찍는다 (글꼴 지정·외곽선 글자가 폰에서 비쌈)
//   flash: 피격 번쩍임. ctx.filter 대신 같은 그림을 '더하기'로 겹친다 (밝기 gain 배와 같은 결과, 필터용 임시 화면이 필요 없음)
(() => {
  'use strict';
  const RES = 2, PAD = 4, LIMIT = 120, labels = new Map();
  function make(text, { font, fill, stroke, width }) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    g.font = font; const size = parseFloat(font.match(/([\d.]+)px/)[1]), w = Math.ceil(g.measureText(text).width) + PAD * 2, up = Math.ceil(size * 1.15) + PAD, down = Math.ceil(size * .4) + PAD;
    cv.width = w * RES; cv.height = (up + down) * RES;
    g.scale(RES, RES); g.font = font; g.textAlign = 'center'; g.strokeStyle = stroke; g.lineWidth = width; g.fillStyle = fill;
    g.strokeText(text, w / 2, up); g.fillText(text, w / 2, up);
    return { cv, w, h: up + down, up };
  }
  // (x, y) = 가운데 정렬 글자의 기준선 (fillText 와 같은 자리)
  function label(c, text, x, y, style) {
    const key = text + '|' + style.font + style.fill + style.stroke + style.width; let s = labels.get(key);
    if (!s) { s = make(text, style); labels.set(key, s); if (labels.size > LIMIT) labels.delete(labels.keys().next().value); }
    const smooth = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true;
    c.drawImage(s.cv, x - s.w / 2, y - s.up, s.w, s.h); c.imageSmoothingEnabled = smooth;
  }
  function flash(c, gain, paint) {
    paint(); c.save(); c.globalCompositeOperation = 'lighter'; const base = c.globalAlpha;
    for (let left = gain - 1; left > .01; left--) { c.globalAlpha = base * Math.min(1, left); paint(); }
    c.restore();
  }
  window.DrawKit37 = { label, flash, NAME: { font: 'bold 11px system-ui', fill: '#fff4d9', stroke: '#302b26', width: 3 } };
})();
