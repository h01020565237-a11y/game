"""스트릿 쭈꾸미 이동 시트 (8방향 × 8프레임, 96 셀) — 승인 턴어라운드 컷아웃을 부위별로 나눠 실제 걷기 모션 생성
사용: python3 tools/street_walk.py <컷아웃 폴더(st_00.png …)> <출력 move.webp> [미리보기.png]
- 다리: 정면·후면·3/4 = 좌우 다리 번갈아 들기 / 측면 = 앞·뒷다리 엉덩이 축 회전 (뒷다리는 어둡게)
- 팔: 어깨 축 회전 (다리와 반대 위상), 팔이 빠진 몸통 자리는 인페인트
- 몸: 걸음에 맞춰 위아래 (측면은 다리 회전만큼 내려와 발이 바닥에 붙음)
- 프레임 0 = 기본 서 있는 자세 (게임은 정지 시 0번 프레임 = 대기 자세)
- 셀 배치: 방향마다 0번 프레임 기준 한 번만 크기·위치 계산 → 높이 78, 발바닥 y=89, 중심 x=48 (기존 시트·촉수 링 좌표와 동일)
행 순서: 0 북(뒤) 1 북동 2 동 3 남동 4 남(앞) 5 남서 6 서 7 북서"""
import math, sys
import numpy as np, cv2
from PIL import Image

SRC = sys.argv[1]
OUT = sys.argv[2]
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# 원본 컷아웃(bbox 로 자른 좌표) 기준 부위 설정
# hip: 다리 시작 y, split: 좌우 다리 나누는 x, arms: (x0,y0,x1,y1, 어깨 피벗 x,y), torso: 몸통 x 범위(팔이 겹친 곳은 인페인트), clip: 이 아래(그림자·받침) 제거
FRONT = dict(kind="lr", hip=268, split=None, arms=[(48, 196, 80, 280, 70, 205), (150, 196, 182, 280, 158, 205)], torso=(70, 160), clip=None)
BACK = dict(kind="lr", hip=258, split=None, arms=[(42, 190, 74, 255, 66, 198), (136, 190, 168, 255, 144, 198)], torso=(66, 146), clip=None)
SIDE = dict(kind="side", hip=264, pivot=118, arms=[(84, 172, 132, 262, 108, 182)], torso=(0, 999), clip=330)
DIRS = [  # (컷아웃, 좌우 반전, 설정)
    ("20", False, BACK), ("22", True, BACK), ("10", False, SIDE), ("01", False, FRONT),
    ("00", False, FRONT), ("01", True, FRONT), ("10", True, SIDE), ("21", True, BACK),
]


def load(k):
    im = Image.open(f"{SRC}/st_{k}.png").convert("RGBA")
    return np.array(im.crop(im.getbbox())).astype(np.float32)


def shadow_clip(a, cfg):
    a = a.copy()
    # 큰 덩어리(캐릭터)만 남김: 머리 위 선·떨어진 잡티 제거
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 20).astype(np.uint8), 8)
    if n > 2:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        a[..., 3][(lab != big) & (lab != 0)] = 0
    if cfg.get("clip"):
        a[cfg["clip"]:, :, 3] = 0
    # 바닥 그림자: 맨 아래 띠에서 채도 낮고 어두운 반투명 픽셀 제거
    h = a.shape[0]
    band = a[h - 24:]
    rgb = band[..., :3]
    sat = rgb.max(-1) - rgb.min(-1)
    dark = (rgb.max(-1) < 200) & (sat < 28)  # 회색 바닥선·그림자 (흰 밑창 > 200 은 유지)
    band[..., 3] = np.where(dark | (band[..., 3] < 90), 0, band[..., 3])
    return a


def warp(layer, ang_deg, px, py, dx=0, dy=0, size=None):
    """layer(RGBA float, 프리멀티 아님)를 (px,py) 축으로 회전 후 이동"""
    h, w = size or layer.shape[:2]
    M = cv2.getRotationMatrix2D((px, py), ang_deg, 1.0)
    M[0, 2] += dx
    M[1, 2] += dy
    pm = layer.copy()
    pm[..., :3] *= pm[..., 3:4] / 255
    out = cv2.warpAffine(pm, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    return out  # 프리멀티 상태


def over(dst, src_pm):
    """dst, src 모두 프리멀티 RGBA"""
    a = src_pm[..., 3:4] / 255
    return src_pm + dst * (1 - a)


def build_dir(k, flip, cfg):
    a = shadow_clip(load(k), cfg)
    if flip:
        a = a[:, ::-1].copy()
    H, W = a.shape[:2]
    PAD = 40
    big = np.zeros((H + PAD * 2, W + PAD * 2, 4), np.float32)
    big[PAD:PAD + H, PAD:PAD + W] = a
    a = big
    H2, W2 = a.shape[:2]
    hip = cfg["hip"] + PAD

    def X(x):  # 반전된 그림의 x 좌표
        return (W - 1 - x if flip else x) + PAD

    alpha = a[..., 3]
    # --- 팔 ---
    arms = []
    body = a.copy()
    hole = np.zeros((H2, W2), np.uint8)
    t0, t1 = sorted((X(cfg["torso"][0]), X(cfg["torso"][1]))) if cfg["torso"][1] < 900 else (0, W2)
    for (x0, y0, x1, y1, sx, sy) in cfg["arms"]:
        xa, xb = sorted((X(x0), X(x1)))
        m = np.zeros((H2, W2), bool)
        m[y0 + PAD:y1 + PAD, xa:xb + 1] = True
        m &= alpha > 10
        layer = np.zeros_like(a)
        layer[m] = a[m]
        arms.append((layer, X(sx), sy + PAD))
        inside = m.copy()
        inside[:, :t0] = False
        inside[:, t1 + 1:] = False
        hole |= inside.astype(np.uint8)
        body[m & ~inside, 3] = 0
    if hole.any():  # 팔이 가리던 몸통: 주변 색으로 채움
        rgb = np.clip(body[..., :3], 0, 255).astype(np.uint8)
        fill = cv2.inpaint(rgb, cv2.dilate(hole, np.ones((3, 3), np.uint8)) * 255, 5, cv2.INPAINT_TELEA)
        hm = hole.astype(bool)
        body[hm, :3] = fill[hm]
    # --- 다리 / 몸 ---
    legs = a.copy()
    legs[:hip - 14, :, 3] = 0
    legs[..., 3][~(alpha > 0)] = 0
    for (layer, _, _) in arms:  # 다리 층에 팔(손) 픽셀이 섞이지 않게
        legs[layer[..., 3] > 0, 3] = 0
    body[hip:, :, 3] = 0
    ys = np.where((legs[..., 3] > 40).any(1))[0]
    foot = ys.max()
    legH = foot - hip
    if cfg["kind"] == "lr":
        cols = np.where((legs[hip:hip + 30, :, 3] > 40).any(0))[0]
        split = (cols.min() + cols.max()) / 2 if cfg.get("split") is None else X(cfg["split"])
        xs = np.arange(W2)
        L = legs.copy(); L[:, xs >= split, 3] = 0
        R = legs.copy(); R[:, xs < split, 3] = 0
    frames = []
    for f in range(8):
        ph = 2 * math.pi * f / 8
        s = math.sin(ph)
        canvas = np.zeros_like(a)
        if cfg["kind"] == "side":
            th = 24 * s  # 앞다리 각도 (도)
            drop = legH * (1 - math.cos(math.radians(abs(th))))  # 다리가 벌어진 만큼 몸이 내려와 발이 바닥에
            bob = drop - 3 * abs(math.cos(ph)) * 0  # 통과 자세(0°)에서 가장 높음
            px = X(cfg["pivot"])
            back = legs.copy(); back[..., :3] *= 0.62
            sign = -1 if flip else 1
            canvas = over(canvas, warp(back, sign * th, px, hip, 0, bob))
            canvas = over(canvas, warp(legs, -sign * th, px, hip, 0, bob))
            canvas = over(canvas, warp(body, 0, 0, 0, 0, bob))
            for (layer, sx, sy) in arms:
                canvas = over(canvas, warp(layer, sign * th * 0.9, sx, sy, 0, bob))
        else:
            A = legH * 0.20
            lift_l, lift_r = max(0, s) * A, max(0, -s) * A
            bob = -abs(s) * legH * 0.05  # 한쪽 다리를 들 때 몸이 살짝 올라감
            # 다리: 들어 올린 쪽은 위로 + 살짝 짧게 (무릎 굽힘)
            for leg, lift in ((L, lift_l), (R, lift_r)):
                M = np.float32([[1, 0, 0], [0, 1 - lift / legH * 0.35, 0]])
                M[1, 2] = (hip - 14) * (lift / legH * 0.35) - lift * 0.65 + bob * 0.5
                pm = leg.copy(); pm[..., :3] *= pm[..., 3:4] / 255
                canvas = over(canvas, cv2.warpAffine(pm, M, (W2, H2), flags=cv2.INTER_LINEAR))
            canvas = over(canvas, warp(body, 0, 0, 0, 0, bob))
            for i, (layer, sx, sy) in enumerate(arms):
                side = -1 if (sx < W2 / 2) else 1
                ang = (s if i == 0 else -s) * 9 * side
                canvas = over(canvas, warp(layer, ang, sx, sy, 0, bob))
        frames.append(canvas)
    return frames


def place(frames):
    """0번 프레임 기준으로 한 번만 배치 계산 → 모든 프레임 같은 변환 (움직임 보존)"""
    a0 = frames[0][..., 3]
    ys = np.where((a0 > 40).any(1))[0]
    xs = np.where((a0 > 40).any(0))[0]
    top, bot = ys.min(), ys.max()
    s = 77 / (bot - top)
    cx = (xs.min() + xs.max()) / 2
    cells = []
    for fr in frames:
        M = np.float32([[s, 0, 48 - cx * s], [0, s, 89 - bot * s]])
        # 고해상도 → 96 셀: 영역 평균으로 축소 (INTER_AREA 는 warpAffine 에 없음 → 먼저 리사이즈)
        h, w = fr.shape[:2]
        small = cv2.resize(fr, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA)
        M2 = np.float32([[1, 0, 48 - cx * s], [0, 1, 89 - bot * s]])
        cell = cv2.warpAffine(small, M2, (96, 96), flags=cv2.INTER_LINEAR)
        al = np.clip(cell[..., 3:4], 1e-3, 255)
        rgb = np.clip(cell[..., :3] * 255 / al, 0, 255)
        out = np.concatenate([rgb, np.clip(cell[..., 3:4], 0, 255)], -1)
        out[cell[..., 3] < 1] = 0
        cells.append(out.astype(np.uint8))
    return cells


sheet = np.zeros((768, 768, 4), np.uint8)
for r, (k, flip, cfg) in enumerate(DIRS):
    for c, cell in enumerate(place(build_dir(k, flip, cfg))):
        sheet[r * 96:(r + 1) * 96, c * 96:(c + 1) * 96] = cell
Image.fromarray(sheet).save(OUT, "WEBP", lossless=True, quality=100, method=6)
if PREVIEW:
    bg = Image.new("RGBA", (768, 768), (58, 70, 92, 255))
    im = Image.fromarray(sheet)
    bg.paste(im, (0, 0), im)
    bg.resize((1536, 1536), Image.NEAREST).save(PREVIEW)
print("ok", OUT)
