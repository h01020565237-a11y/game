"""대건(황금 도복) 그림 변환 — 받은 원본 PNG → 게임 시트·초상화·아이콘·전용 맵
사용: python tools/daegeon_import.py <원본 폴더> <assets 폴더>
  원본 폴더: move8.png (8방향×8프레임 1254px 아틀라스), skills_q_e_r.png, hit_defeat.png, story_poses.png, standing.png

- 원본 셀 경계가 소수점(1254/8=156.75, 1774/4=443.5)이라 고정 격자로 자르지 않음:
  알파가 있는 열/행 구간(빈 틈)으로 칸을 찾고, 칸마다 정수 픽셀 bbox 로 개별 추출
- 원본 가장자리의 거의 투명한 빨강·노랑 테두리(알파 1~13)는 버림
- 이동 시트: 96칸, 키 78px, 발밑 y=89, 몸 중심 x=48 (기존 캐릭터 시트와 같음). 크기는 64컷 높이 중앙값 하나로 통일
  가로 기준점 = 머리·몸통(위 60%) 무게중심 → 팔·다리 흔들림으로 몸이 좌우로 떨리지 않게
- 모션 시트(motion.webp): 128칸(가운데 96칸에 이동 시트와 같은 축척), 발밑 y=105, 중심 x=64
  0행 Q 4컷 / 1행 E 4컷 / 2행 R 4컷 / 3행 피격 4컷 / 4행 사망 4컷 / 5행 스토리 포즈 8컷
  축척: 각 원본 시트의 똑바로 선 컷 키 = 78px (스킬 Q1번, 피격 1번, 스토리 4번)
"""
import sys, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, OUT = sys.argv[1], sys.argv[2]
CH = os.path.join(OUT, "characters", "daegeon")
os.makedirs(CH, exist_ok=True)
os.makedirs(os.path.join(OUT, "icons"), exist_ok=True)
os.makedirs(os.path.join(OUT, "maps"), exist_ok=True)


def load(name):
    a = np.array(Image.open(os.path.join(SRC, name)).convert("RGBA"))
    a[..., 3][a[..., 3] < 14] = 0
    a[a[..., 3] == 0] = 0
    return a


def runs(v, gap=6):
    r, s, last = [], None, -999
    for i, x in enumerate(v):
        if x:
            if s is None:
                s = i
            last = i
        elif s is not None and i - last > gap:
            r.append((s, last + 1)); s = None
    if s is not None:
        r.append((s, last + 1))
    return r


def grid(a, cols, rows):
    """칸 경계: 알파 구간이 정확히 cols/rows 개면 그 사이 빈 틈의 가운데, 아니면 정수로 반올림한 등분"""
    m = a[..., 3] > 0
    h, w = m.shape
    def bounds(v, n, size):
        rr = [q for q in runs(v) if q[1] - q[0] > size / n * 0.25]
        if len(rr) == n:
            cuts = [0] + [(rr[i][1] + rr[i + 1][0]) // 2 for i in range(n - 1)] + [size]
        else:
            cuts = [round(size * i / n) for i in range(n + 1)]
        return list(zip(cuts[:-1], cuts[1:]))
    return bounds(m.any(0), cols, w), bounds(m.any(1), rows, h)


def cut(a, xb, yb):
    c = a[yb[0]:yb[1], xb[0]:xb[1]].copy()
    m = (c[..., 3] > 40).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        big = st[1:, cv2.CC_STAT_AREA].max()
        keep = np.zeros_like(m, bool)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] >= big * 0.02:
                keep |= lab == i
        keep = cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        c[~keep] = 0
    ys, xs = np.nonzero(c[..., 3] > 0)
    return c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def body_cx(f):
    al = f[..., 3].astype(np.float32)
    top = al[: max(1, int(al.shape[0] * 0.6))]
    s = top.sum()
    return (top.sum(0) * np.arange(top.shape[1])).sum() / s if s else f.shape[1] / 2


def scaled(f, k):
    im = Image.fromarray(f)
    w, h = max(1, round(f.shape[1] * k)), max(1, round(f.shape[0] * k))
    return im.resize((w, h), Image.LANCZOS), k


def place(canvas, f, k, ox, oy, foot, cx, anchor="foot"):
    im, _ = scaled(f, k)
    if anchor == "center":
        x = round(ox + cx - im.width / 2)
        y = round(oy + foot - 39 - im.height / 2)
    else:
        x = round(ox + cx - body_cx(f) * k)
        y = round(oy + foot - im.height)
    canvas.alpha_composite(im, (x, y))


# ----- 이동 시트 (8×8, 96칸) -----
mv = load("move8.png")
xs, ys = grid(mv, 8, 8)
frames = [[cut(mv, xs[c], ys[r]) for c in range(8)] for r in range(8)]
H = float(np.median([f.shape[0] for row in frames for f in row]))
K = 78 / H
sheet = Image.new("RGBA", (768, 768), (0, 0, 0, 0))
for r in range(8):
    for c in range(8):
        place(sheet, frames[r][c], K, c * 96, r * 96, 89, 48)
sheet.save(os.path.join(CH, "move.webp"), "WEBP", quality=92, method=6)
print("move: cell bounds", xs[:2], ys[:2], "median h", H, "scale", round(K, 4))

# ----- 모션 시트 (128칸) -----
motion = Image.new("RGBA", (128 * 8, 128 * 6), (0, 0, 0, 0))
def sheet_frames(name, cols, rows):
    a = load(name)
    gx, gy = grid(a, cols, rows)
    return [cut(a, gx[c], gy[r]) for r in range(rows) for c in range(cols)]

sk = sheet_frames("skills_q_e_r.png", 4, 3)
hd = sheet_frames("hit_defeat.png", 4, 2)
sp = sheet_frames("story_poses.png", 4, 2)
ks = 78 / sk[0].shape[0]
kh = 78 / hd[0].shape[0]
kp = 78 / sp[3].shape[0]
for i in range(4):
    place(motion, sk[i], ks, i * 128, 0, 105, 64)
    place(motion, sk[4 + i], ks, i * 128, 128, 105, 64)
    place(motion, sk[8 + i], ks, i * 128, 256, 105, 64)
    place(motion, hd[i], kh, i * 128, 384, 105, 64)
    place(motion, hd[4 + i], kh, i * 128, 512, 105, 64)
for i in range(8):
    place(motion, sp[i], kp, i * 128, 640, 105, 64, "center" if i == 5 else "foot")
motion.save(os.path.join(CH, "motion.webp"), "WEBP", quality=92, method=6)
print("motion scales", round(ks, 4), round(kh, 4), round(kp, 4))

# ----- 초상화 (얼굴 128 RGB · 전신 RGBA 높이 611) -----
st = load("standing.png")
ys0, xs0 = np.nonzero(st[..., 3] > 0)
st = st[ys0.min():ys0.max() + 1, xs0.min():xs0.max() + 1]
full = Image.fromarray(st)
full = full.resize((round(full.width * 611 / full.height), 611), Image.LANCZOS)
full.save(os.path.join(CH, "full.webp"), "WEBP", quality=90, method=6)
hh = st.shape[0]
head = Image.fromarray(st[int(hh * 0.02):int(hh * 0.02) + int(st.shape[1] * 0.62)])
cxh = body_cx(st[: int(hh * 0.3)])
side = int(st.shape[1] * 0.52)
x0 = int(max(0, min(st.shape[1] - side, cxh - side / 2)))
head = Image.fromarray(st[int(hh * 0.15):int(hh * 0.15) + side, x0:x0 + side])
bg = Image.new("RGBA", head.size, (58, 44, 24, 255))
grad = Image.linear_gradient("L").resize(head.size).point(lambda v: v // 2)
bg = Image.composite(Image.new("RGBA", head.size, (112, 82, 32, 255)), bg, grad)
bg.alpha_composite(head)
bg.convert("RGB").resize((128, 128), Image.LANCZOS).save(os.path.join(CH, "face.webp"), "WEBP", quality=90, method=6)

# ----- 스킬 아이콘 128 (기존 아이콘처럼 색 배경 + 캐릭터 자세) -----
def icon(frame, k, color, name, angle=0):
    im = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, 127, 127), 18, fill=color)
    f, _ = scaled(frame, k)
    if angle:
        f = f.rotate(angle, expand=True, resample=Image.BICUBIC)
    s = min(118 / f.width, 118 / f.height)
    f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS)
    im.alpha_composite(f, ((128 - f.width) // 2, 128 - f.height - 2 if f.height < 118 else 5))
    mask = Image.new("L", (128, 128), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 127, 127), 18, fill=255)
    im.putalpha(Image.fromarray(np.minimum(np.array(im)[..., 3], np.array(mask))))
    im.save(os.path.join(OUT, "icons", f"daegeon-{name}.webp"), "WEBP", quality=90, method=6)

icon(sk[2], 0.35, (122, 88, 18, 255), "q")
icon(sk[6], 0.35, (36, 70, 112, 255), "e")
icon(sp[5], 0.35, (118, 34, 30, 255), "r")
icon(sp[1], 0.35, (66, 44, 96, 255), "passive")

# 전용 맵(대련 체육관·정원 미로·무도관)은 tools/daegeon_maps.py 가 받은 그림으로 만듦
