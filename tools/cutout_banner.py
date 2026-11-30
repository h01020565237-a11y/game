"""회색 단색 배경 전신 그림 → 배경 제거한 배너 webp + 얼굴 아이콘 webp
사용: python tools/cutout_banner.py <받은 png> <배너 webp> <얼굴 webp> <얼굴 중심 x 비율> <얼굴 중심 y 비율> <얼굴 크기 비율>
 (얼굴 비율은 잘라낸 배너 기준 0~1)"""
import sys
from collections import deque
import numpy as np, cv2
from PIL import Image

src, out_banner, out_face = sys.argv[1:4]
fx, fy, fs = map(float, sys.argv[4:7])
img = np.array(Image.open(src).convert("RGB")).astype(np.int32)
h, w = img.shape[:2]
border = np.concatenate([img[0], img[-1], img[:, 0], img[:, -1]])
bgc = np.median(border, 0)
far = np.abs(img - bgc).sum(-1)
# 바깥에서 연결된 배경만 (색이 천천히 변하는 영역)
bg = np.zeros((h, w), bool)
q = deque((y, x) for y in (0, h - 1) for x in range(w))
q.extend((y, x) for x in (0, w - 1) for y in range(h))
for y, x in q: bg[y, x] = True
while q:
    y, x = q.popleft()
    c = img[y, x]
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and np.abs(img[ny, nx] - c).sum() < 12 and far[ny, nx] < 60:
            bg[ny, nx] = True; q.append((ny, nx))
fg = (~bg).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(fg, 8)
big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
fg = np.isin(lab, [i for i in range(1, n) if i == big or st[i, cv2.CC_STAT_AREA] > 400]).astype(np.uint8)
alpha = cv2.GaussianBlur(fg.astype(np.float32), (3, 3), 0)
edge = (alpha > 0) & (alpha < 1)
a3 = alpha[..., None]
rgb = np.where(a3 > 0, np.clip((img - (1 - a3) * bgc) / np.maximum(a3, 1e-3), 0, 255), 0)
rgba = np.concatenate([rgb, alpha[..., None] * 255], -1).astype(np.uint8)
ys, xs = np.where(alpha > .05)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
crop = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
s = 611 / crop.height  # 지찬 배너(sprite-041 849×611)와 같은 높이
crop = crop.resize((round(crop.width * s), 611), Image.LANCZOS)
crop.save(out_banner, "WEBP", quality=90, method=6)
cw, ch = crop.size
size = int(fs * cw)
cx, cy = int(fx * cw), int(fy * ch)
face = Image.new("RGBA", (size, size), (54, 35, 64, 255))
part = crop.crop((cx - size // 2, cy - size // 2, cx + size // 2, cy + size // 2))
face.alpha_composite(part)
face.resize((128, 128), Image.LANCZOS).convert("RGB").save(out_face, "WEBP", quality=90)
print("banner", crop.size, "face", size)
