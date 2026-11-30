"""index.html(모듈이 인라인된 빌드) ↔ 모듈 파일 분리/합치기. ChatGPT 가 고친 나머지 부분은 그대로 보존.
사용:
  python3 tools/mono.py split   # index.html 의 <script>/* js/... */ 블록 → .src/js/... (작업용, 저장소엔 안 올림)
  python3 tools/mono.py join    # .src/js/... 를 같은 자리에 다시 넣음 (블록 밖은 한 글자도 안 바꿈)
  python3 tools/mono.py check   # 분리 후 바로 합쳤을 때 원본과 같은지
새 모듈 추가: .src/new.txt 에 "뒤에붙일기존모듈 새모듈" 줄 (예: js/data/skills.js js/data/skins.js)"""
import pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = ROOT / 'index.html'
SRC = ROOT / '.src'
BLOCK = re.compile(r'<script>/\* (js/[^*]+?) \*/\n(.*?)</script>', re.S)


def split():
    html = HTML.read_text(encoding='utf-8')
    n = 0
    for m in BLOCK.finditer(html):
        p = SRC / m.group(1)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(m.group(2), encoding='utf-8')
        n += 1
    print('split', n, 'modules →', SRC)


def joined():
    html = HTML.read_text(encoding='utf-8')
    def rep(m):
        code = (SRC / m.group(1)).read_text(encoding='utf-8')
        assert '</script' not in code, m.group(1)
        return f'<script>/* {m.group(1)} */\n{code}</script>'
    out = BLOCK.sub(rep, html)
    extra = SRC / 'new.txt'
    if extra.exists():
        for line in extra.read_text(encoding='utf-8').split('\n'):
            if not line.strip() or line.startswith('#'):
                continue
            after, new = line.split()
            if f'/* {new} */' in out:
                continue
            code = (SRC / new).read_text(encoding='utf-8')
            i = out.index(f'<script>/* {after} */')
            j = out.index('</script>', i) + len('</script>')
            out = out[:j] + f'\n<script>/* {new} */\n{code}</script>' + out[j:]
    return out


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    if cmd == 'split':
        split()
    elif cmd == 'join':
        HTML.write_text(joined(), encoding='utf-8')
        print('joined →', HTML)
    else:
        print('identical' if joined() == HTML.read_text(encoding='utf-8') else 'DIFFERENT')
