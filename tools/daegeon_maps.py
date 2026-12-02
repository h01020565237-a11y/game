"""대건 영입 시험 맵 3장 (ChatGPT 그림 1672×941) → 게임 배경 + 충돌 좌표
사용: python tools/daegeon_maps.py <원본 폴더> <assets/maps 폴더>
  원본: gym.png(빈 체육관 스파링 아레나) · maze.png(정원 미로) · mat.png(무도관 파란 매트)
- 세 맵 모두 1.25배(2090×1176)로 키움: 미로 통로가 원본 약 60px 이라 캐릭터(반경 16)가 지나가기 빠듯함
- 미로 충돌: 색으로 길(베이지 포장)·밝은 풀(은신)만 통과 가능, 짙은 생울타리·벽돌·울타리·건물은 벽
  충돌 격자 12px → 가로 구간 → 세로로 합쳐 사각형. 캐릭터 반경 16 으로 입구(아래 가운데)→출구(오른쪽 위) 통과 검사
- 실내 맵: 바깥 벽·매트 더미·벤치·장비 선반 등 큰 물체만 사각형 (그림 좌표에서 실측)
"""
import sys, os, json
import numpy as np, cv2
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
K = 1.25
W, H = round(1672 * K), round(941 * K)


def save_bg(name, out):
    im = Image.open(os.path.join(SRC, name)).convert("RGB").resize((W, H), Image.LANCZOS)
    im.save(os.path.join(OUT, out), "WEBP", quality=86, method=6)


def sc(r):  # 원본 좌표 사각형 [x0,y0,x1,y1] → 게임 [x,y,w,h]
    x0, y0, x1, y1 = r
    return [round(x0 * K), round(y0 * K), round((x1 - x0) * K), round((y1 - y0) * K)]


# ----- 미로 -----
a = np.array(Image.open(os.path.join(SRC, "maze.png")).convert("RGB")).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
pave = (r > 220) & (g > 185) & (b > 135)
BUSH_SRC = [[536, 200, 642, 264], [1260, 200, 1352, 264], [833, 414, 914, 482], [528, 596, 602, 662], [886, 736, 964, 802]]
walk = pave.copy()
for x0, y0, x1, y1 in BUSH_SRC:
    walk[y0:y1, x0:x1] = True
walk = cv2.morphologyEx(walk.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
walk = cv2.morphologyEx(walk, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
# 미로 바깥(건물 앞 인도·울타리 밖 잔디)은 막음: 입구 통로(아래 가운데)와 출구 통로(오른쪽 위)만 열어 둠
outside = np.ones_like(walk, bool)
outside[100:872, 100:1580] = False
outside[860:941, 772:842] = False     # 입구: 아래 울타리 틈
outside[196:268, 1560:1672] = False   # 출구: 오른쪽 위 벽 틈
wall = (1 - walk).astype(np.uint8)
wall[outside] = 1
# 그림 속 포장길은 잎이 덮어 폭이 캐릭터와 거의 같음(반폭 중앙값 16) → 미로 안 생울타리는 가운데 심만 벽 (양옆 10px 씩 깎음, 게임 약 12px)
#   2026-12-02 사용자 요청 "미로 길은 모두 건너갈 수 있게": 이 값에서 그림의 모든 통로 중심선이 반경 16 으로 닿음 (오른쪽 아래 막힌 구역 제외)
ERODE = 10
core = cv2.erode(wall, np.ones((2 * ERODE + 1, 2 * ERODE + 1), np.uint8))
core[outside] = 1
core[860:941, 772:842] = 0
core[196:268, 1560:1672] = 0
walk = (1 - core).astype(np.uint8)
walk = cv2.resize(walk, (W, H), interpolation=cv2.INTER_NEAREST)
C = 8
gw, gh = (W + C - 1) // C, (H + C - 1) // C
pad = np.zeros((gh * C, gw * C), np.uint8)
pad[:H, :W] = walk
cells = pad.reshape(gh, C, gw, C).mean(axis=(1, 3)) >= 0.5   # True = 통과 가능
rects, open_ = [], {}
for y in range(gh):
    runs, x = [], 0
    while x < gw:
        if not cells[y, x]:
            s = x
            while x < gw and not cells[y, x]:
                x += 1
            runs.append((s, x))
        else:
            x += 1
    nxt = {}
    for run in runs:
        if run in open_:
            nxt[run] = open_.pop(run)
        else:
            nxt[run] = y
    for (s, e), y0 in open_.items():
        rects.append([s * C, y0 * C, (e - s) * C, (y - y0) * C])
    open_ = nxt
for (s, e), y0 in open_.items():
    rects.append([s * C, y0 * C, (e - s) * C, (gh - y0) * C])
rects = [[x, y, min(w, W - x), min(h, H - y)] for x, y, w, h in rects]
# 통과 검사: 벽 사각형을 다시 그려 반경 16(+여유 2) 거리장으로 연결 확인
blk = np.zeros((H, W), np.uint8)
for x, y, w, h in rects:
    blk[y:y + h, x:x + w] = 1
dt = cv2.distanceTransform((1 - blk).astype(np.uint8), cv2.DIST_L2, 5)
START, EXIT_PT = (round(807 * K), round(925 * K)), (round(1650 * K), round(232 * K))
EXIT = [round(1590 * K), round(198 * K), W - round(1590 * K), round(68 * K)]
res = {}
for R in (16, 18, 20):
    ok = (dt >= R).astype(np.uint8)
    n, lab = cv2.connectedComponents(ok, 8)
    res[R] = bool(lab[START[1], START[0]] and lab[START[1], START[0]] == lab[EXIT_PT[1], EXIT_PT[0]])
print("MAZE_PASS", res, "walls", len(rects))
# 통로 검사: 그림 포장길 중심선 중 입구에서 반경 16(+2)으로 닿는 비율 (오른쪽 아래는 그림에서 울타리로 닫힌 구역)
corr = cv2.resize((pave & ~outside).astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST)
dtp = cv2.distanceTransform(corr, cv2.DIST_L2, 5)
ridge = (dtp == cv2.dilate(dtp, np.ones((3, 3)))) & (dtp > 6) & (corr > 0)
n_, lab_ = cv2.connectedComponents((dt >= 18).astype(np.uint8), 8)
reach = lab_ == lab_[START[1], START[0]]
closed = np.zeros_like(reach); closed[round(530 * K):round(870 * K), round(1300 * K):round(1580 * K)] = True
# 추격자 배회 지점: 반경 16 으로 닿는 곳 중 벽에서 24 이상 떨어진 자리를 90px 격자로 (입구·출구 근처는 비움)
ROAM = []
for yy in range(45, H, 90):
    for xx in range(45, W, 90):
        best = None
        for oy in range(-30, 31, 6):
            for ox in range(-30, 31, 6):
                x2, y2 = xx + ox, yy + oy
                if 0 <= x2 < W and 0 <= y2 < H and reach[y2, x2] and dt[y2, x2] >= 24 and (best is None or dt[y2, x2] > dt[best[1], best[0]]):
                    best = (x2, y2)
        if best and (best[0] - START[0]) ** 2 + (best[1] - START[1]) ** 2 > 260 ** 2 and (best[0] - EXIT_PT[0]) ** 2 + (best[1] - EXIT_PT[1]) ** 2 > 200 ** 2:
            ROAM.append([int(best[0]), int(best[1])])
print("ROAM_POINTS", len(ROAM))
print("CORRIDOR_COVERAGE", round(float(reach[ridge & ~closed].mean()), 3), "unreached pts", int((ridge & ~closed & ~reach).sum()))
# 최단 경로 (반경 16 + 여유 2) → 풀숲 5곳마다 가장 가까운 경로 지점 앞뒤 구간을 추격자 순찰로
import heapq
S = 2
gok = dt[::S, ::S] >= 18
gh2, gw2 = gok.shape
st = (START[1] // S, START[0] // S)
dist_, prev, pq, end = {st: 0}, {}, [(0, st)], None
while pq:
    c, u = heapq.heappop(pq)
    if u[1] * S >= W - 40:
        end = u; break
    if c > dist_[u]:
        continue
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            v = (u[0] + dy, u[1] + dx)
            if 0 <= v[0] < gh2 and 0 <= v[1] < gw2 and gok[v]:
                nc = c + (1.414 if dx and dy else 1)
                if nc < dist_.get(v, 1e9):
                    dist_[v] = nc; prev[v] = u; heapq.heappush(pq, (nc, v))
assert end, "입구→출구 경로 없음"
route = [end]
while route[-1] != st:
    route.append(prev[route[-1]])
route = [(x * S, y * S) for y, x in route[::-1]]
acc = [0.0]
for i in range(1, len(route)):
    acc.append(acc[-1] + ((route[i][0] - route[i - 1][0]) ** 2 + (route[i][1] - route[i - 1][1]) ** 2) ** .5)
print("ROUTE_LEN", int(acc[-1]), "NARROWEST", float(min(dt[y, x] for x, y in route)))
# 추격자 5명: 경로를 다섯 골목으로 나눠 겹치지 않게 순찰 (경로 비율). 들어갈 수 있는 풀숲 4곳(가운데 풀숲은 울타리에 막힌 장식)
#   1 아래 골목(왼쪽 아래 풀숲) · 2 왼쪽 세로 골목 · 3 가운데 위(위쪽 풀숲) · 4 위쪽 골목 · 5 출구 앞(오른쪽 위 풀숲)
PATROL_RANGES = [(.11, .18), (.27, .36), (.50, .58), (.63, .71), (.84, .91)]
patrols = []
for a0, a1 in PATROL_RANGES:
    lo = next(j for j in range(len(route)) if acc[j] >= acc[-1] * a0)
    hi = next(j for j in range(len(route)) if acc[j] >= acc[-1] * a1)
    seg = route[lo:hi + 1:10] + [route[hi]]
    patrols.append({"at": int(acc[lo]), "path": [[int(x), int(y)] for x, y in seg], "bushDist": 0})
print("PATROLS", [(q["at"], q["bushDist"], q["path"][0], q["path"][-1]) for q in patrols])
dbg = cv2.cvtColor((1 - blk) * 255, cv2.COLOR_GRAY2BGR)
for x0, y0, x1, y1 in BUSH_SRC:
    cv2.rectangle(dbg, (round(x0 * K), round(y0 * K)), (round(x1 * K), round(y1 * K)), (0, 200, 0), 3)
cv2.circle(dbg, START, 16, (255, 0, 0), -1); cv2.circle(dbg, EXIT_PT, 16, (0, 0, 255), -1)
cv2.imwrite(os.path.join(SRC, "maze_debug.png"), dbg)
save_bg("maze.png", "map-018.webp")
maze = {"width": W, "height": H, "walls": rects, "bushes": [sc(q) for q in BUSH_SRC], "playerSpawn": [round(807 * K), round(905 * K)], "exit": EXIT, "patrols": [q["path"] for q in patrols], "roam": ROAM}

# ----- 실내 맵 (원본 좌표에서 실측한 큰 물체) -----
def room(top, bottom, left, right, props, door_top=None, door_bottom=None):
    walls = []
    # 위쪽 벽 (문 자리 비움)
    if door_top:
        walls += [sc([0, 0, door_top[0], top]), sc([door_top[1], 0, 1672, top])]
    else:
        walls.append(sc([0, 0, 1672, top]))
    if door_bottom:
        walls += [sc([0, bottom, door_bottom[0], 941]), sc([door_bottom[1], bottom, 1672, 941])]
    else:
        walls.append(sc([0, bottom, 1672, 941]))
    walls += [sc([0, 0, left, 941]), sc([right, 0, 1672, 941])]
    return walls + [sc(q) for q in props]

# 1단계 체육관(스파링 아레나 = 농구 코트 그림): 위 문(748~928), 아래 입구(732~940). 양옆 매트 더미 4·벤치 4
gym = room(112, 852, 14, 1658, [[0, 105, 96, 258], [12, 292, 68, 448], [4, 502, 58, 658], [0, 686, 64, 848], [1578, 105, 1672, 258], [1606, 292, 1662, 448], [1616, 502, 1672, 658], [1606, 686, 1672, 848]], door_top=(748, 928), door_bottom=(732, 940))
# 3단계 무도관: 위쪽 선반·매트, 양옆 매트 벽, 아래 매트 벤치·문(708~958). 네 모서리 선반·공
mat = room(118, 846, 92, 1592, [[105, 28, 245, 122], [250, 70, 384, 122], [1296, 50, 1446, 122], [1490, 18, 1590, 120], [60, 780, 205, 905], [1462, 780, 1610, 905], [30, 105, 100, 775], [1572, 105, 1645, 775]], door_bottom=(708, 958))
save_bg("gym.png", "map-017.webp")
save_bg("mat.png", "map-019.webp")
print("DATA", json.dumps({"W": W, "H": H, "maze": maze, "gym": {"walls": gym, "playerSpawn": [round(836 * K), round(800 * K)], "door": [round(838 * K), round(70 * K)], "doorIn": [round(838 * K), round(150 * K)]}, "mat": {"walls": mat, "playerSpawn": [round(836 * K), round(800 * K)], "center": [round(834 * K), round(465 * K)]}}))
