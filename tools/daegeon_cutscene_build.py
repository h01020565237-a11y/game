"""대건 영입 컷신 V7 → 게임용 사본 (assets/cutscenes/daegeon/v7.html)
사용: python tools/daegeon_cutscene_build.py <daegeon_cutscene_v7.html> <V7 assets 폴더> <출력 폴더>
- 연출·대사·음성(TTS)·효과음·자막 타이밍은 원본 그대로. 내장 base64 WebP 12개만 같은 폴더의 분리 WebP 로 교체 (같은 파일인지 해시로 확인)
- 게임 iframe 안에서 열리면: 확인(완료) 시 부모 창에 postMessage('daegeon-cutscene-complete') → 게임이 기존 영입 완료 흐름으로 이어감
  (영입 저장은 미션 클리어 순간 이미 끝남 → 스킵·다시 보기·닫기로 중복 지급되지 않음)
- 시작 버튼은 유지: iOS 는 사용자가 iframe 안에서 직접 눌러야 음성(speechSynthesis)이 나옴
"""
import sys, os, re, base64, hashlib, shutil

src_html, src_assets, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
t = open(src_html, encoding="utf-8").read()
files = {}
for f in os.listdir(src_assets):
    if f.endswith(".webp"):
        files[hashlib.md5(open(os.path.join(src_assets, f), "rb").read()).hexdigest()] = f
m = re.search(r"const SOURCES=\[(.*?)\];", t, re.S)
names = []
for b in re.findall(r"data:image/webp;base64,([A-Za-z0-9+/=]+)", m.group(1)):
    h = hashlib.md5(base64.b64decode(b)).hexdigest()
    if h not in files:
        sys.exit("내장 이미지와 같은 분리 WebP 없음")
    names.append(files[h])
    shutil.copyfile(os.path.join(src_assets, files[h]), os.path.join(out, files[h]))
assert len(names) == 12
t = t[: m.start()] + "const SOURCES=" + repr(names).replace("'", '"') + ";" + t[m.end():]
bridge = """<style>body.in-game{background:#05060a;min-height:100dvh}body.in-game main{padding:6px}body.in-game header{display:none}</style>
<script>(function(){if(window.parent===window)return;document.body.classList.add('in-game');
window.addEventListener('daegeon-cutscene-complete',function(){try{window.parent.postMessage({type:'daegeon-cutscene-complete'},location.origin&&location.origin!=='null'?location.origin:'*')}catch(e){}});})();</script>
"""
t = t.replace("</body></html>", bridge + "</body></html>")
open(os.path.join(out, "v7.html"), "w", encoding="utf-8", newline="\n").write(t)
print("ok", len(t), names)
