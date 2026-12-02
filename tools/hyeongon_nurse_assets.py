"""현곤 E 간호순 임시 리소스 → 게임용 (2026-12-02 IMPLEMENTATION_KO.md)
사용: python tools/hyeongon_nurse_assets.py <인계 assets 폴더> <게임 assets/summons/hyeongon 폴더> <게임 assets/icons 폴더>
- nurse_front_temp.png (192 RGBA 임시 정면) → nurse_front_temp.webp (발밑 기준으로 쓰도록 투명 여백만 정리, 크기 유지)
- nurse_heal_wave.png (1254 RGBA 독립 파동) → nurse_heal_wave.webp: 보이는 부분만 잘라 512 정사각 (그릴 때 세로 압축)
  가장자리 거의 투명한 픽셀(알파 1~6)은 버림
- 아이콘: 간호순 얼굴을 분홍 둥근 카드에 (hye-nurse-e.webp, 128)
캐릭터와 파동은 따로 그림 (합성 시트 아님). references 폴더 그림은 쓰지 않음
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw

src, out_dir, icon_dir = sys.argv[1:4]
nurse = Image.open(os.path.join(src, "nurse_front_temp.png")).convert("RGBA")
nurse.save(os.path.join(out_dir, "nurse_front_temp.webp"), "WEBP", quality=92, method=6)

wave = Image.open(os.path.join(src, "nurse_heal_wave.png")).convert("RGBA")
a = np.array(wave)
a[..., 3][a[..., 3] < 7] = 0
wave = Image.fromarray(a)
ys, xs = np.nonzero(a[..., 3] > 0)
cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
half = max(xs.max() - cx, cx - xs.min(), ys.max() - cy, cy - ys.min())
wave = wave.crop((round(cx - half), round(cy - half), round(cx + half), round(cy + half))).resize((512, 512), Image.LANCZOS)
wave.save(os.path.join(out_dir, "nurse_heal_wave.webp"), "WEBP", quality=88, method=6)

na = np.array(nurse)
ys, xs = np.nonzero(na[..., 3] > 20)
head = nurse.crop((xs.min(), ys.min(), xs.max() + 1, ys.min() + int((ys.max() - ys.min()) * 0.55)))
s = 118 / max(head.size)
head = head.resize((round(head.width * s), round(head.height * s)), Image.LANCZOS)
icon = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
mask = Image.new("L", (128, 128), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, 127, 127), 18, fill=255)
card = Image.new("RGBA", (128, 128), (232, 118, 168, 255))
icon.paste(card, (0, 0), mask)
icon.alpha_composite(head, ((128 - head.width) // 2, 128 - head.height - 2))
icon.putalpha(Image.fromarray(np.minimum(np.array(icon)[..., 3], np.array(mask))))
icon.save(os.path.join(icon_dir, "hye-nurse-e.webp"), "WEBP", quality=90, method=6)
print("ok", nurse.size, wave.size)
