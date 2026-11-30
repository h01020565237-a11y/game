"""스트릿 쭈꾸미 대기 시트(받은 그림, 투명 배경 8×8) → 게임 시트 assets/skins/octo/street/idle.webp
사용: python3 tools/street_idle_import.py <받은 png> <출력 webp> [미리보기 png]
- 받은 그림: 2026-11-29 ChatGPT "street_idle_8x8.png" (1254×1254, 칸 156.75px, 배경 이미 투명)
- 번짐 제거: 캐릭터 주변 옅은 분홍 번짐(알파 2~40)이 넓게 깔려 있음 → 알파 40 넘는 큰 덩어리만 남기고,
  그 테두리 2px 안의 옅은 알파만 부드러운 가장자리로 유지
- 배치: 걷기 시트(tools/street_sheet_import.py)와 같은 기준 → 걷기↔대기 전환 때 크기·위치가 튀지 않음
  방향(행)마다 한 번 계산한 크기·위치를 8프레임에 똑같이 적용 (숨쉬기 상하 움직임 보존)
  발바닥(8프레임 중 가장 낮은 발) y=89, 중심 x=48
  크기: 받은 대기 그림은 걷기 그림보다 탈이 커서(면적 +15~25%) 키만 맞추면 멈출 때 부푸는 것처럼 보임
  → 보이는 면적(알파>100, 프레임 중앙값)을 걷기 시트(move.webp)와 같게 맞추는 배율을 방향마다 구하고,
    그 평균 하나를 8방향 모두에 씀 (멈춘 채 방향을 바꿔도 크기가 안 변함)
- 행 순서(받은 그림 = 게임): 0 북 1 북동 2 동 3 남동 4 남 5 남서 6 서 7 북서"""
import sys
import numpy as np, cv2
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None
img = np.array(Image.open(SRC).convert("RGBA")).astype(np.float32)
N = 8
P = img.shape[0] / N


def clean(cell):
    a = cell[..., 3]
    fg = (a > 40).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg, 8)
    keep = np.zeros_like(fg)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        for i in range(1, n):  # 몸통 + 떨어진 큰 조각(촉수 끝 등)만
            if i == big or st[i, cv2.CC_STAT_AREA] > 80:
                keep[lab == i] = 1
    near = cv2.dilate(keep, np.ones((5, 5), np.uint8)).astype(bool)
    out = cell.copy()
    out[..., 3] = np.where(near, a, 0)
    out[..., 3][out[..., 3] < 12] = 0
    out[out[..., 3] == 0] = 0
    return out


REF = np.array(Image.open("assets/skins/octo/street/move.webp").convert("RGBA"))[..., 3] > 100
ref_area = [np.median([REF[r * 96:(r + 1) * 96, c * 96:(c + 1) * 96].sum() for c in range(N)]) for r in range(N)]

cells = [[None] * N for _ in range(N)]
for r in range(N):
    for c in range(N):
        y0, y1, x0, x1 = round(r * P), round((r + 1) * P), round(c * P), round((c + 1) * P)
        cells[r][c] = clean(img[y0:y1, x0:x1])

def area_of(r):
    return np.median([(cells[r][c][..., 3] > 100).sum() for c in range(N)])
S_ALL = float(np.mean([np.sqrt(ref_area[r] / area_of(r)) for r in range(N)]))
print("scale (all directions)", round(S_ALL, 4))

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
    area = area_of(r)
    s = S_ALL
    for c in range(N):
        pm = cells[r][c].copy()
        pm[..., :3] *= pm[..., 3:4] / 255  # 미리 곱한 알파로 축소 (가장자리 색 번짐 방지)
        h, w = pm.shape[:2]
        small = cv2.resize(pm, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
        M = np.float32([[1, 0, 48 - cx * s], [0, 1, 89 - bot * s]])
        out = cv2.warpAffine(small, M, (96, 96), flags=cv2.INTER_LINEAR)
        al = out[..., 3:4]
        rgb = np.clip(out[..., :3] * 255 / np.maximum(al, 1e-3), 0, 255)
        o = np.concatenate([rgb, np.clip(al, 0, 255)], -1)
        o[out[..., 3] < 2] = 0
        sheet[r * 96:(r + 1) * 96, c * 96:(c + 1) * 96] = o.astype(np.uint8)
    print("row", r, "scale", round(s, 4), "height", round(hgt * s, 1), "area", int(area * s * s), "walk area", int(ref_area[r]))
Image.fromarray(sheet).save(OUT, "WEBP", lossless=True, method=6)
if PREVIEW:
    bg = Image.new("RGBA", (768, 768), (40, 120, 70, 255))
    im = Image.fromarray(sheet); bg.paste(im, (0, 0), im)
    bg.resize((1536, 1536), Image.LANCZOS).save(PREVIEW)
print("ok")
