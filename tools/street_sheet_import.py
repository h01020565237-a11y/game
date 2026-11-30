"""스트릿 쭈꾸미 걷기 시트(받은 그림, 회색 배경 8×8) → 게임 시트 assets/skins/octo/street/move.webp
사용: python3 tools/street_sheet_import.py <받은 png> <출력 webp> [미리보기 png]
- 배경 제거: 칸 테두리에서 시작하는 색 연속 채우기 (배경·바닥 그림자는 색이 천천히 변함, 캐릭터 경계는 급격히 변함)
- 배치: 방향(행)마다 한 번 계산한 크기·위치를 8프레임에 똑같이 적용 → 걷기 중 상하 움직임 보존
  발바닥(8프레임 중 가장 낮은 발) y=89, 키(프레임 중앙값) 77, 중심 x=48 (기존 시트·기본 스킨과 같은 기준)
- 정지 = 0번 프레임 (게임 규칙) → 방향마다 두 발이 가장 모인 프레임(통과 자세)이 0번이 되도록 순서를 돌림 (걷기 순환은 그대로)
- 행 순서(받은 그림 = 게임): 0 북 1 북동 2 동 3 남동 4 남 5 남서 6 서 7 북서"""
import sys
from collections import deque
import numpy as np, cv2
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None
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
        for i in range(1, n):  # 큰 덩어리 + 그 근처 큰 조각(떨어진 손·발)만
            if i == big or st[i, cv2.CC_STAT_AREA] > 60:
                keep[lab == i] = 1
        fg = keep
    # 발밑 그림자 제거: 맨 아래 띠의 어둡고 채도 낮은 픽셀 (밑창은 밝고, 바지는 더 위)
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
    # 가장자리 1px: 배경색과 섞인 정도로 반투명
    alpha = fg.astype(np.float32)
    edge = cv2.dilate(fg, np.ones((3, 3), np.uint8)) - cv2.erode(fg, np.ones((3, 3), np.uint8))
    e = edge.astype(bool) & fg.astype(bool)
    alpha[e] = np.clip(far[e] / 90, 0.35, 1)
    # 가장자리 색에서 배경색 빼기 (회색 테두리 방지)
    rgb = cell.astype(np.float32)
    a3 = alpha[..., None]
    rgb = np.where(a3 > 0, np.clip((rgb - (1 - a3) * bgc) / np.maximum(a3, 1e-3), 0, 255), 0)
    return np.concatenate([rgb, alpha[..., None] * 255], -1)


cells = [[None] * N for _ in range(N)]
for r in range(N):
    for c in range(N):
        y0, y1, x0, x1 = round(r * P), round((r + 1) * P), round(c * P), round((c + 1) * P)
        cells[r][c] = matte(img[y0:y1, x0:x1])

sheet = np.zeros((768, 768, 4), np.uint8)
for r in range(N):
    boxes = []
    for c in range(N):
        a = cells[r][c][..., 3] > 100
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        boxes.append((ys.min(), ys.max(), xs.min(), xs.max()))
    bot = max(b[1] for b in boxes)
    hgt = float(np.median([b[1] - b[0] for b in boxes]))
    cx = float(np.mean([(b[2] + b[3]) / 2 for b in boxes]))
    s = 77 / hgt
    for c in range(N):
        cell = cells[r][c].copy()
        pm = cell.copy(); pm[..., :3] *= pm[..., 3:4] / 255
        h, w = pm.shape[:2]
        small = cv2.resize(pm, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
        M = np.float32([[1, 0, 48 - cx * s], [0, 1, 89 - bot * s]])
        out = cv2.warpAffine(small, M, (96, 96), flags=cv2.INTER_LINEAR)
        al = out[..., 3:4]
        rgb = np.clip(out[..., :3] * 255 / np.maximum(al, 1e-3), 0, 255)
        o = np.concatenate([rgb, np.clip(al, 0, 255)], -1)
        o[out[..., 3] < 2] = 0
        sheet[r * 96:(r + 1) * 96, c * 96:(c + 1) * 96] = o.astype(np.uint8)
# 대기 자세: 두 발이 모여 있고(아래 15px 폭 작음) 바닥을 디딘(맨 아래 5px 면적 큼) 프레임을 0번으로 (순환 순서 유지)
for r in range(N):
    row = sheet[r * 96:(r + 1) * 96].copy()
    widths = []
    for c in range(N):
        a = row[75:90, c * 96:(c + 1) * 96, 3] > 100
        xs = np.where(a.any(0))[0]
        planted = (row[85:90, c * 96:(c + 1) * 96, 3] > 100).sum()  # 바닥에 닿은 발 면적 (두 발 다 디디면 큼)
        widths.append((xs.max() - xs.min() if len(xs) else 99) - planted * 0.25)
    k = int(np.argmin(widths))
    order = [(k + i) % N for i in range(N)]
    for i, c in enumerate(order):
        sheet[r * 96:(r + 1) * 96, i * 96:(i + 1) * 96] = row[:, c * 96:(c + 1) * 96]
    print("row", r, "idle frame <- source", k, widths)
Image.fromarray(sheet).save(OUT, "WEBP", lossless=True, method=6)
if PREVIEW:
    bg = Image.new("RGBA", (768, 768), (40, 120, 70, 255))
    im = Image.fromarray(sheet); bg.paste(im, (0, 0), im)
    bg.resize((1536, 1536), Image.LANCZOS).save(PREVIEW)
print("ok")
