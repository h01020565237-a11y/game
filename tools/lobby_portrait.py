"""캐릭터 선택 그림을 기존 캐릭터(Portraits V2)와 같은 비율로 만들기
사용: python tools/lobby_portrait.py <전신 누끼 이미지> <얼굴 카드 출력> <전신 출력>
- 얼굴 카드: 256×225 파란 둥근 카드 + 머리~어깨 (기존 *-portrait-001.png 와 같은 구도: 머리 위 끝이 카드 위쪽, 어깨에서 잘림)
- 전신: 768×960 투명 캔버스, 몸 높이 878 · 위 여백 41 · 가운데 (기존 *-portrait-002.webp 실측과 같음)
- 입력의 투명 여백은 먼저 잘라 내므로 이미 여백을 넣은 그림을 다시 넣어도 결과가 같음
"""
import sys
import numpy as np
from PIL import Image, ImageDraw

src, out_face, out_full = sys.argv[1:4]
im = Image.open(src).convert("RGBA")
a = np.array(im)
ys, xs = np.nonzero(a[..., 3] > 20)
im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
W, H = im.size

# 전신
s = 878 / H
body = im.resize((max(1, round(W * s)), 878), Image.LANCZOS)
full = Image.new("RGBA", (768, 960), (0, 0, 0, 0))
full.alpha_composite(body, ((768 - body.width) // 2, 41))
full.save(out_full, "WEBP", quality=90, method=6)

# 얼굴 카드: 머리 중심 = 위 30% 의 알파 무게중심
top = np.array(im)[: int(H * 0.3), :, 3].astype(float)
cx = (top.sum(0) * np.arange(W)).sum() / max(1, top.sum())
ch = H * 0.46                      # 머리~어깨 (기존 카드와 머리 크기 맞춤)
cw = ch * 256 / 225
box = (cx - cw / 2, -H * 0.03, cx + cw / 2, ch - H * 0.03)
crop = Image.new("RGBA", (round(cw), round(ch)), (0, 0, 0, 0))
crop.alpha_composite(im, (round(-box[0]), round(-box[1])))
crop = crop.resize((256, 225), Image.LANCZOS)
card = Image.new("RGBA", (256, 225), (0, 0, 0, 0))
grad = Image.new("RGBA", (256, 225))
for y in range(225):
    t = y / 224
    c = tuple(round(u + (v - u) * t) for u, v in zip((76, 137, 252), (52, 100, 222))) + (255,)
    ImageDraw.Draw(grad).line((0, y, 255, y), fill=c)
mask = Image.new("L", (256, 225), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, 255, 224), 14, fill=255)
card.paste(grad, (0, 0), mask)
card.alpha_composite(crop)
card.putalpha(Image.fromarray(np.minimum(np.array(card)[..., 3], np.array(mask))))
ImageDraw.Draw(card).rounded_rectangle((0, 0, 255, 224), 14, outline=(18, 34, 79, 200), width=3)
card.save(out_face, "WEBP", quality=90, method=6)
print("ok", (W, H), "head cx", round(cx))
