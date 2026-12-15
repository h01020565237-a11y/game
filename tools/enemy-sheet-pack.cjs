// 운동장 적(불리·검·배트) 큰 시트를 화면에 실제로 그려지는 크기로 줄여 작은 장으로 다시 묶는다.
// 원본: v29/assets/hd2d/enemies + tools/enemy-sheet-source.json (원본 칸 정보) → 결과: v29/assets/hd2d/enemies75 + v29/cartoon-sheets-data.js 의 enemies
// 이유: 원본은 한 장 8MB(펼친 크기)라 적 24마리면 한 프레임에 100MB 를 넘겨 41웨이브에서 렉이 걸렸다.
// 실행: node tools/enemy-sheet-pack.cjs <sharp 모듈 경로>
'use strict';
const fs = require('fs'), path = require('path');
const sharp = require(process.argv[2] || 'sharp');
const ROOT = path.join(__dirname, '..', 'v29'), SRC = path.join(ROOT, 'assets/hd2d/enemies'), OUT = path.join(ROOT, 'assets/hd2d/enemies75');
const DATA = path.join(ROOT, 'cartoon-sheets-data.js'), SOURCE = path.join(__dirname, 'enemy-sheet-source.json');
const PX = 0.75, EDGE = 4, GAP = 2, PAGE_W = 1024, PAGE_H = 768;

(async () => {
  const win = {}; new Function('window', fs.readFileSync(DATA, 'utf8'))(win);
  const data = win.CartoonSheetData;
  if (!fs.existsSync(SOURCE)) fs.writeFileSync(SOURCE, JSON.stringify(data.enemies));   // 처음 한 번: 원본 칸 정보를 보관
  const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8')), enemies = {};
  for (const [kind, states] of Object.entries(source)) {
    fs.mkdirSync(path.join(OUT, kind), { recursive: true }); enemies[kind] = {};
    for (const [state, meta] of Object.entries(states)) {
      const raw = [];
      for (const f of meta.files) raw.push(await sharp(path.join(SRC, kind, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
      const pages = [[]]; let x = 0, y = 0, row = 0; const frames = [];
      for (const dir of meta.frames) {
        const line = [];
        for (const [page, sx, sy, w, h, bx, by] of dir) {
          const { data: buf, info } = raw[page], W = Math.ceil((w + EDGE * 2) / 4) * 4, H = Math.ceil((h + EDGE * 2) / 4) * 4;   // 4의 배수 → ×0.75 가 정수
          const cell = await sharp(buf, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left: sx, top: sy, width: w, height: h })
            .extend({ left: EDGE, top: EDGE, right: W - w - EDGE, bottom: H - h - EDGE, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
          const cw = W * PX, ch = H * PX, input = await sharp(cell).resize(cw, ch, { kernel: 'lanczos3', fit: 'fill' }).png().toBuffer();
          if (x + cw > PAGE_W) { x = 0; y += row + GAP; row = 0; }
          if (y + ch > PAGE_H) { pages.push([]); x = y = row = 0; }
          pages.at(-1).push({ input, left: x, top: y, right: x + cw, bottom: y + ch });
          line.push([pages.length - 1, x, y, cw, ch, bx - EDGE, by - EDGE]); x += cw + GAP; row = Math.max(row, ch);
        }
        frames.push(line);
      }
      const files = [];
      for (const [i, cells] of pages.entries()) {
        const name = `${state}-${i}.webp`; files.push(name);
        await sharp({ create: { width: Math.max(...cells.map(c => c.right)), height: Math.max(...cells.map(c => c.bottom)), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
          .composite(cells.map(({ input, left, top }) => ({ input, left, top }))).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(path.join(OUT, kind, name));
      }
      enemies[kind][state] = { ...meta, files, frames, px: PX }; console.log(kind, state, files.length + '장');
    }
  }
  fs.writeFileSync(DATA, '// v1.3 카툰 그림의 칸 정보: frames[16방향][프레임]=[파일번호,x,y,w,h,기준x,기준y]. px = 원본 대비 저장 크기(기준값은 원본 단위). enemies 는 tools/enemy-sheet-pack.cjs 가 만든다\nwindow.CartoonSheetData=' + JSON.stringify({ ...data, enemies }) + ';\n');
})();
