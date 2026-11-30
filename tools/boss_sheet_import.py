"""레이드 보스(지찬 등) 8방향 걷기 시트(받은 그림, 회색 배경 8×8) → 게임 시트 (칸 192px, 1536×1536 webp)
사용: python tools/boss_sheet_import.py <받은 png> <출력 webp> [미리보기 png]
- 배경 제거·배치 방식은 tools/street_sheet_import.py 와 같음 (칸 크기만 보스용으로 2배)
  발바닥 y=180, 키(프레임 중앙값) 160, 중심 x=96
- 정지 = 0번 프레임 → 방향마다 두 발이 가장 모인 프레임이 0번이 되도록 순서를 돌림 (걷기 순환은 그대로)
- 행 순서(받은 그림 = 게임): 0 북 1 북동 2 동 3 남동 4 남 5 남서 6 서 7 북서"""
import sys
from collections import deque
import numpy as np, cv2
from PIL import Image

SKILLS = "--skills" in sys.argv  # 기술 시트: 앉기·눕기 프레임이 있어 시트 전체에 한 배율(각 행 0번 = 선 자세 기준), 칸 256 (발 y=230, 선 키 160)
COLS = next((int(a.split("=")[1]) for a in sys.argv if a.startswith("--cols=")), 8)  # 받은 그림의 한 행 프레임 수 (출력 시트는 항상 8칸, 남는 칸은 마지막 프레임 반복)
args = [a for a in sys.argv[1:] if a != "--skills" and not a.startswith("--cols=")]
SRC, OUT = args[0], args[1]
PREVIEW = args[2] if len(args) > 2 else None
CELL, FOOT, HEIGHT, CX = (256, 230, 160, 128) if SKILLS else (192, 180, 160, 96)
img = np.array(Image.open(SRC).convert("RGB")).astype(np.int32)
N = 8
P = img.shape[0] / N


def matte(cell):
    h, w = cell.shape[:2]
    border = np.concatenate([cell[0], cell[-1], cell[:, 0], cell[:, -1]])
    bgc = np.median(border, 0)
    far = np.abs(cell - bgc).sum(-1)
    bg = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not bg[y, x]: bg[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not bg[y, x]: bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        c = cell[y, x]
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx]:
                if np.abs(cell[ny, nx] - c).sum() < 11 and far[ny, nx] < 70:
                    bg[ny, nx] = True; q.append((ny, nx))
    fg = (~bg).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg, 8)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = np.zeros_like(fg)
        for i in range(1, n):
            if i == big or st[i, cv2.CC_STAT_AREA] > 60:
                keep[lab == i] = 1
        fg = keep
    ys = np.where(fg.any(1))[0]
    if len(ys):
        b = ys.max()
        band = slice(max(0, b - 9), b + 1)
        cc = cell[band]
        dark = (cc.max(-1) < 80) & ((cc.max(-1) - cc.min(-1)) < 22)
        fg[band][dark] = 0
        n, lab, st, _ = cv2.connectedComponentsWithStats(fg, 8)
        if n > 2:
            big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
            for i in range(1, n):
                if i != big and st[i, cv2.CC_STAT_AREA] < 60: fg[lab == i] = 0
    alpha = fg.astype(np.float32)
    edge = cv2.dilate(fg, np.ones((3, 3), np.uint8)) - cv2.erode(fg, np.ones((3, 3), np.uint8))
    e = edge.astype(bool) & fg.astype(bool)
    alpha[e] = np.clip(far[e] / 90, 0.35, 1)
    rgb = cell.astype(np.float32)
    a3 = alpha[..., None]
    rgb = np.where(a3 > 0, np.clip((rgb - (1 - a3) * bgc) / np.maximum(a3, 1e-3), 0, 255), 0)
    return np.concatenate([rgb, alpha[..., None] * 255], -1)


def bands(prof, n, gap_min=3):
    """1차원 투영에서 캐릭터가 있는 구간 n개 찾기 (받은 그림은 칸 간격이 고르지 않아 발이 옆 칸을 넘어감)"""
    on = prof > 0
    runs, s = [], None
    for i, v in enumerate(list(on) + [False]):
        if v and s is None: s = i
        if not v and s is not None: runs.append([s, i]); s = None
    while len(runs) > n:  # 가장 가까운 두 구간 합치기 (손·발 조각)
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps)); runs[i][1] = runs[i + 1][1]; del runs[i + 1]
    if len(runs) != n: raise SystemExit(f"구간 {len(runs)}개 (기대 {n})")
    return runs


bgc0 = np.median(np.concatenate([img[0], img[-1], img[:, 0], img[:, -1]]), 0)
fg0 = (np.abs(img - bgc0).sum(-1) > 45).astype(np.uint8)
fg0 = cv2.morphologyEx(fg0, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
PAD = 10
# 캐릭터 덩어리 64개 찾기: 살짝 부풀려 한 캐릭터의 떨어진 손·발을 하나로 묶고, 큰 덩어리 64개를 y→x 순으로 정렬
for k in (7, 5, 3, 1):  # 붙어 있는 캐릭터(누운 자세 등)가 하나로 묶이면 덜 부풀려 다시
    fat = cv2.dilate(fg0, np.ones((k, k), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(fat, 8)
    order = sorted(range(1, n), key=lambda i: -st[i, cv2.CC_STAT_AREA])
    big, small = order[:N * COLS], order[N * COLS:]
    if len(big) == N * COLS and st[big[-1], cv2.CC_STAT_AREA] > 0.15 * st[big[0], cv2.CC_STAT_AREA]: break
else:
    raise SystemExit(f"캐릭터 덩어리를 {N * COLS}개로 나누지 못함")
box = {i: [st[i, 0], st[i, 1], st[i, 0] + st[i, 2], st[i, 1] + st[i, 3]] for i in big}
for j in small:  # 작은 조각은 가장 가까운 캐릭터에 붙임 (너무 멀면 버림)
    if st[j, cv2.CC_STAT_AREA] < 40: continue
    i = min(big, key=lambda i: np.hypot(*(cen[i] - cen[j])))
    if np.hypot(*(cen[i] - cen[j])) < P * 0.6:
        b = box[i]; b[0] = min(b[0], st[j, 0]); b[1] = min(b[1], st[j, 1])
        b[2] = max(b[2], st[j, 0] + st[j, 2]); b[3] = max(b[3], st[j, 1] + st[j, 3])
ys_sorted = sorted(big, key=lambda i: cen[i][1])
cells = [[None] * COLS for _ in range(N)]
for r in range(N):
    row = sorted(ys_sorted[r * COLS:(r + 1) * COLS], key=lambda i: cen[i][0])
    for c, i in enumerate(row):
        x0, y0, x1, y1 = box[i]
        keep = np.isin(lab, [i]).astype(np.uint8)
        ya, yb, xa, xb = max(0, y0 - PAD), min(img.shape[0], y1 + PAD), max(0, x0 - PAD), min(img.shape[1], x1 + PAD)
        crop = np.full((yb - ya + 2 * PAD, xb - xa + 2 * PAD, 3), bgc0, np.int32)
        part = img[ya:yb, xa:xb].copy()
        # 다른 캐릭터 덩어리에 속한 픽셀은 배경색으로 지움
        other = (lab[ya:yb, xa:xb] > 0) & ~np.isin(lab[ya:yb, xa:xb], [i] + [j for j in small])
        part[other] = bgc0
        crop[PAD:PAD + yb - ya, PAD:PAD + xb - xa] = part
        cells[r][c] = matte(crop)

S = CELL * N
sheet = np.zeros((S, S, 4), np.uint8)
ALLBOX = [[None] * COLS for _ in range(N)]
for r in range(N):
    for c in range(COLS):
        a = cells[r][c][..., 3] > 100
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        ALLBOX[r][c] = (ys.min(), ys.max(), xs.min(), xs.max())
S_ALL = HEIGHT / float(np.median([ALLBOX[r][0][1] - ALLBOX[r][0][0] for r in range(N)]))
for r in range(N):
    boxes = ALLBOX[r]
    if SKILLS:  # 셀마다 발(맨 아래)을 같은 바닥선에, 가로는 셀 중앙 (점프는 위로 뜬 만큼 유지되도록 행의 바닥선 기준)
        s = S_ALL
        bot = max(b[1] for b in boxes)
        cx = None
    else:
        bot = max(b[1] for b in boxes)
        hgt = float(np.median([b[1] - b[0] for b in boxes]))
        cx = float(np.mean([(b[2] + b[3]) / 2 for b in boxes]))
        s = HEIGHT / hgt
    for c in range(N):
        sc = min(c, COLS - 1)
        cell = cells[r][sc].copy()
        pm = cell.copy(); pm[..., :3] *= pm[..., 3:4] / 255
        h, w = pm.shape[:2]
        small = cv2.resize(pm, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
        ccx = cx if cx is not None else (boxes[sc][2] + boxes[sc][3]) / 2
        # 칸마다 잘라낸 위치가 달라 행 공통 바닥선은 의미 없음 → 프레임마다 발 맨 아래를 바닥선에
        M = np.float32([[1, 0, CX - ccx * s], [0, 1, FOOT - boxes[sc][1] * s]])
        out = cv2.warpAffine(small, M, (CELL, CELL), flags=cv2.INTER_LINEAR)
        al = out[..., 3:4]
        rgb = np.clip(out[..., :3] * 255 / np.maximum(al, 1e-3), 0, 255)
        o = np.concatenate([rgb, np.clip(al, 0, 255)], -1)
        o[out[..., 3] < 2] = 0
        sheet[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL] = o.astype(np.uint8)
lo, hi, band = int(FOOT * 75 / 96), int(FOOT * 90 / 96), int(FOOT * 85 / 96)
for r in (range(0) if SKILLS else range(N)):  # 기술 시트는 프레임 순서 그대로
    row = sheet[r * CELL:(r + 1) * CELL].copy()
    widths = []
    for c in range(N):
        a = row[lo:hi, c * CELL:(c + 1) * CELL, 3] > 100
        xs = np.where(a.any(0))[0]
        planted = (row[band:hi, c * CELL:(c + 1) * CELL, 3] > 100).sum()
        widths.append((xs.max() - xs.min() if len(xs) else 999) - planted * 0.0625)
    k = int(np.argmin(widths))
    for i in range(N):
        c = (k + i) % N
        sheet[r * CELL:(r + 1) * CELL, i * CELL:(i + 1) * CELL] = row[:, c * CELL:(c + 1) * CELL]
    print("row", r, "idle frame <- source", k)
Image.fromarray(sheet).save(OUT, "WEBP", quality=90, method=6)
if PREVIEW:
    bg = Image.new("RGBA", (S, S), (40, 120, 70, 255))
    im = Image.fromarray(sheet); bg.paste(im, (0, 0), im)
    bg.save(PREVIEW)
print("ok")
