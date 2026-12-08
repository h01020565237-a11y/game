# 붓글씨 글꼴(나눔손글씨 붓, SIL OFL)을 게임에 나오는 글자만 남겨 작게 만듦.
# 새 보스 이름·스킬명을 넣었는데 그 글자가 붓글씨로 안 보이면 이걸 다시 실행.
#
# 준비 (한 번만):  python -m pip install fonttools brotli
# 원본 글꼴:        https://github.com/google/fonts/raw/main/ofl/nanumbrushscript/NanumBrushScript-Regular.ttf
# 실행 (D:\game 에서): python tools/make_brush_font.py 받은폴더/NanumBrushScript-Regular.ttf
# 결과:             assets/fonts/nanum-brush-subset.woff2  (index.html 의 @font-face "JY Brush" 가 씀)
#                   → 바꾼 뒤엔 index.html 버전도 올려야 폰이 새로 받음
import os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1]
OUT = os.path.join(ROOT, "assets", "fonts", "nanum-brush-subset.woff2")

text = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
chars = set(re.findall(r"[\uac00-\ud7a3]", text))          # 게임에 나오는 한글 음절 전부
chars |= set(chr(c) for c in range(0x20, 0x7f))            # 영문·숫자·기호
chars |= set("…·!?~♥★☆「」()[]%")

font = TTFont(SRC)
cmap = font.getBestCmap()
have = "".join(sorted(c for c in chars if ord(c) in cmap))
opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = ["*"]
opts.name_IDs = ["*"]
opts.notdef_outline = True
s = subset.Subsetter(opts)
s.populate(text=have)
s.subset(font)
font.flavor = "woff2"
font.save(OUT)
print(f"{OUT}: 글자 {len(have)}개, {os.path.getsize(OUT):,} bytes")
