// 카툰 그림 시트 공통 부품: 불러오기, 16방향 계산, 한 칸 그리기.
// 무엇을 언제 그릴지는 cartoon-enemies.js / cartoon-donggi.js 가 정한다.
(() => {
  'use strict';
  const TAU = Math.PI * 2, TURN_SPEED = Math.PI * 6, CAMERA = Math.sin(25 * Math.PI / 180);
  const wrap = a => ((a % TAU) + TAU) % TAU;
  const fraction = x => ((x % 1) + 1) % 1;
  const enabled = new URLSearchParams(location.search).get('cartoon') !== 'off';

  // 화면에서 보이는 방향. 카메라가 기울어져 있어 세로 이동이 눌려 보이는 만큼 보정한다.
  const yawOf = (dx, dy) => wrap(Math.atan2(dx * CAMERA, dy));
  function turn(from, to, dt) {
    const d = ((to - from + Math.PI + TAU) % TAU) - Math.PI, max = dt * TURN_SPEED;
    return wrap(from + Math.max(-max, Math.min(max, d)));
  }

  // 한 장씩 차례로 불러와 폰의 순간 메모리 사용을 줄인다. 실패하면 기존 그림이 계속 쓰인다.
  let queue = Promise.resolve();
  function image(path) {
    const job = queue.then(async () => { const im = new Image(); im.src = path; await im.decode(); return im; });
    queue = job.catch(() => {}); return job;
  }
  async function load(states, folderOf) {
    const sheets = {};
    for (const [name, meta] of Object.entries(states)) {
      const pages = []; for (const file of meta.files) pages.push(await image(folderOf(name) + file));
      sheets[name] = { ...meta, pages };
    }
    return sheets;
  }

  // anchor: 원본 320칸 안에서 발이 닿는 점
  function draw(c, sheet, yaw, phase, x, y, scale, anchor) {
    const dir = Math.round(wrap(yaw) / TAU * 16) % 16, frames = sheet.frames[dir];
    const [page, sx, sy, w, h, bx, by] = frames[Math.max(0, Math.min(frames.length - 1, Math.floor(phase * frames.length)))];
    const smooth = c.imageSmoothingEnabled, quality = c.imageSmoothingQuality;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(sheet.pages[page], sx, sy, w, h, x + (bx - 160) * scale, y + (by - anchor) * scale, w * scale / (sheet.px || 1), h * scale / (sheet.px || 1));
    c.imageSmoothingEnabled = smooth; c.imageSmoothingQuality = quality;
  }
  window.CartoonSheets = { enabled, yawOf, turn, fraction, load, draw };
})();
