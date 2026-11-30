"""지영 월드 레이드 맵 (오사카 테마파크풍 광장) → assets/raid/jiyoung/map.webp (1120×760)
기존 지찬 레이드 맵(map-016)과 같은 평면 탑뷰 스타일. 화단 4개는 index.html JY_BEDS 좌표와 반드시 같아야 함 (판정 = 그림)
사용: python tools/jiyoung_map.py <출력 webp>"""
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter

W, H = 1120, 760
BEDS = [(235, 180, 170, 95), (715, 180, 170, 95), (235, 500, 170, 95), (715, 500, 170, 95)]  # = JY_BEDS
OUT = sys.argv[1]
random.seed(7)
S = 2  # 2배로 그리고 축소 (가장자리 부드럽게)
im = Image.new("RGB", (W * S, H * S), (58, 46, 72))
d = ImageDraw.Draw(im)

# 바닥: 따뜻한 광장 보도블록 (가장자리 어둡게)
for y in range(24, 736, 40):
    off = 20 if (y // 40) % 2 else 0
    for x in range(24 - off, 1096, 40):
        cx, cy = x + 20 - W / 2, y + 20 - H / 2
        v = 1 - min(1, math.hypot(cx / 620, cy / 430)) * 0.28
        base = (176, 150, 168) if (x // 40 + y // 40) % 3 else (166, 141, 160)
        c = tuple(int(ch * v + random.randint(-4, 4)) for ch in base)
        d.rectangle([max(24, x) * S, y * S, min(1096, x + 40) * S - 2, (y + 40) * S - 2], fill=c)

# 중앙 원형 광장 무늬 (바닥 장식, 판정 없음)
cx, cy = W // 2, 390
for r, c in [(170, (150, 120, 150)), (160, (190, 165, 182)), (120, (160, 130, 158)), (112, (198, 176, 192))]:
    d.ellipse([(cx - r) * S, (cy - r * .62) * S, (cx + r) * S, (cy + r * .62) * S], fill=c)
for i in range(16):
    a = i * math.pi / 8
    d.line([(cx + math.cos(a) * 30) * S, (cy + math.sin(a) * 19) * S, (cx + math.cos(a) * 108) * S, (cy + math.sin(a) * 67) * S], fill=(176, 146, 172), width=3 * S)
d.ellipse([(cx - 26) * S, (cy - 16) * S, (cx + 26) * S, (cy + 16) * S], fill=(140, 96, 170))

# 화단: 벽돌 테두리 + 잔디 + 꽃 (그림자 먼저)
sh = Image.new("L", im.size, 0)
sd = ImageDraw.Draw(sh)
for x, y, w, h in BEDS:
    sd.rounded_rectangle([(x + 6) * S, (y + 10) * S, (x + w + 6) * S, (y + h + 10) * S], radius=18 * S, fill=150)
sh = sh.filter(ImageFilter.GaussianBlur(8 * S))
im.paste((30, 18, 40), mask=sh)
d = ImageDraw.Draw(im)
flowers = [(255, 120, 160), (255, 214, 92), (180, 120, 255), (255, 255, 255), (255, 150, 80)]
for x, y, w, h in BEDS:
    d.rounded_rectangle([x * S, y * S, (x + w) * S, (y + h) * S], radius=16 * S, fill=(150, 92, 72), outline=(96, 54, 44), width=3 * S)
    d.rounded_rectangle([(x + 6) * S, (y + 6) * S, (x + w - 6) * S, (y + h - 6) * S], radius=12 * S, fill=(178, 112, 86))
    d.rounded_rectangle([(x + 11) * S, (y + 11) * S, (x + w - 11) * S, (y + h - 11) * S], radius=10 * S, fill=(76, 146, 74))
    for i in range(46):
        fx, fy = random.uniform(x + 18, x + w - 18), random.uniform(y + 18, y + h - 18)
        if i % 3 == 0:  # 풀 덤불
            d.ellipse([(fx - 9) * S, (fy - 7) * S, (fx + 9) * S, (fy + 7) * S], fill=(58, 122, 64))
        else:
            c = random.choice(flowers)
            for k in range(5):
                a = k * 2 * math.pi / 5
                px, py = fx + math.cos(a) * 3.2, fy + math.sin(a) * 3.2
                d.ellipse([(px - 2.6) * S, (py - 2.6) * S, (px + 2.6) * S, (py + 2.6) * S], fill=c)
            d.ellipse([(fx - 1.8) * S, (fy - 1.8) * S, (fx + 1.8) * S, (fy + 1.8) * S], fill=(255, 228, 120))
    # 화단 윗면 하이라이트
    d.line([(x + 16) * S, (y + 4) * S, (x + w - 16) * S, (y + 4) * S], fill=(196, 132, 104), width=2 * S)

# 바닥 잡동사니: 팝콘·츄러스 조각·티켓 (작게, 장애물처럼 보이지 않게)
def clear_of_beds(x, y, m=26):
    return all(not (bx - m < x < bx + bw + m and by - m < y < by + bh + m) for bx, by, bw, bh in BEDS)
for _ in range(60):
    x, y = random.uniform(40, W - 40), random.uniform(40, H - 40)
    if not clear_of_beds(x, y):
        continue
    k = random.random()
    if k < .5:
        d.ellipse([(x - 3) * S, (y - 3) * S, (x + 3) * S, (y + 3) * S], fill=(250, 238, 200))
    elif k < .8:
        a = random.uniform(0, math.pi)
        d.line([(x - math.cos(a) * 7) * S, (y - math.sin(a) * 7) * S, (x + math.cos(a) * 7) * S, (y + math.sin(a) * 7) * S], fill=(196, 134, 66), width=4 * S)
    else:
        d.rectangle([(x - 6) * S, (y - 3.5) * S, (x + 6) * S, (y + 3.5) * S], fill=(236, 92, 116))

# 바깥 벽
d.rectangle([0, 0, W * S, 24 * S], fill=(38, 28, 50)); d.rectangle([0, 736 * S, W * S, H * S], fill=(38, 28, 50))
d.rectangle([0, 0, 24 * S, H * S], fill=(38, 28, 50)); d.rectangle([1096 * S, 0, W * S, H * S], fill=(38, 28, 50))
d.line([24 * S, 24 * S, 1096 * S, 24 * S], fill=(140, 110, 160), width=2 * S); d.line([24 * S, 736 * S, 1096 * S, 736 * S], fill=(140, 110, 160), width=2 * S)

im.resize((W, H), Image.LANCZOS).save(OUT, "WEBP", quality=88, method=6)
print("ok")
