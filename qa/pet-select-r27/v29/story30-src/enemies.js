const MINIONS = [
  {
    "mission": "hyeongon",
    "name": "꼬마 전기 소환수",
    "mapKeys": [
      "hyeongon"
    ],
    "sheet": "assets/enemies/0.png",
    "row": 0,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 52,
    "sourceHeight": 296,
    "feet": [
      417,
      416,
      423
    ],
    "kills": 15,
    "cap": 5,
    "skill": "원형 전기 방출",
    "warningSec": 0.7,
    "cooldownSec": 3.8,
    "behavior": "노란 원 반경 76. 충전 중 멈추고 방출 1회"
  },
  {
    "mission": "eunsuk",
    "name": "타락한 신도",
    "mapKeys": [
      "eunsuk"
    ],
    "sheet": "assets/enemies/0.png",
    "row": 1,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 60,
    "sourceHeight": 384,
    "feet": [
      451,
      449,
      452
    ],
    "kills": 18,
    "cap": 6,
    "skill": "은숙 추적",
    "warningSec": 0.55,
    "cooldownSec": 2.6,
    "behavior": "은숙 우선 추적은 2명까지. 나머지는 플레이어 견제. 손이 닿는 거리에서 1타"
  },
  {
    "mission": "giseop",
    "name": "하트 선글라스 조폭",
    "mapKeys": [
      "giseop"
    ],
    "sheet": "assets/enemies/1.png",
    "row": 0,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 64,
    "sourceHeight": 418,
    "feet": [
      492,
      493,
      493
    ],
    "kills": 18,
    "cap": 5,
    "skill": "어깨 돌진",
    "warningSec": 0.8,
    "cooldownSec": 4,
    "behavior": "폭 50 길이 220 직선 표시 후 방향 고정. 벽에 닿으면 정지"
  },
  {
    "mission": "sanghun",
    "name": "꼬마 쭈꾸미",
    "mapKeys": [
      "sanghun"
    ],
    "sheet": "assets/enemies/1.png",
    "row": 1,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 52,
    "sourceHeight": 348,
    "feet": [
      437,
      431,
      440
    ],
    "kills": 16,
    "cap": 5,
    "skill": "먹물 투척",
    "warningSec": 0.85,
    "cooldownSec": 4.2,
    "behavior": "목표 바닥에 보라색 원 반경 58. 착탄 1회. 화면 가림 없음"
  },
  {
    "mission": "gyeongsu",
    "name": "복면 암살자",
    "mapKeys": [
      "gyeongsu"
    ],
    "sheet": "assets/enemies/2.png",
    "row": 0,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 60,
    "sourceHeight": 360,
    "feet": [
      466,
      449,
      469
    ],
    "kills": 15,
    "cap": 4,
    "skill": "은신 기습",
    "warningSec": 0.75,
    "cooldownSec": 4.5,
    "behavior": "반투명 이동 후 모습을 드러내고 청록색 짧은 직선 기습. 벽 통과 금지"
  },
  {
    "mission": "jeongyong",
    "name": "새끼 백곰",
    "mapKeys": [
      "jeongyong"
    ],
    "sheet": "assets/enemies/2.png",
    "row": 1,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 56,
    "sourceHeight": 319,
    "feet": [
      456,
      429,
      460
    ],
    "kills": 18,
    "cap": 5,
    "skill": "점프 내려찍기",
    "warningSec": 0.95,
    "cooldownSec": 4.8,
    "behavior": "착지 원 반경 72. 최대 180 이동. 바위 안 착지 금지"
  },
  {
    "mission": "jaehan",
    "name": "불량 축구선수",
    "mapKeys": [
      "jaehan"
    ],
    "sheet": "assets/enemies/3.png",
    "row": 0,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 64,
    "sourceHeight": 438,
    "feet": [
      494,
      475,
      483
    ],
    "kills": 20,
    "cap": 6,
    "skill": "축구공 발사",
    "warningSec": 0.7,
    "cooldownSec": 3.5,
    "behavior": "직선 경로 표시 후 공 1개. 차량에 막힘. 발사 직후 공격 포즈 종료"
  },
  {
    "mission": "gyeongchan_escape",
    "name": "헤드셋 불량 학생",
    "mapKeys": [
      "gyeongchan_escape"
    ],
    "sheet": "assets/enemies/3.png",
    "row": 1,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 64,
    "sourceHeight": 451,
    "feet": [
      483,
      485,
      485
    ],
    "kills": 16,
    "cap": 5,
    "skill": "음파 공격",
    "warningSec": 0.8,
    "cooldownSec": 4,
    "behavior": "전방 60도 거리 160 부채꼴. 문과 벽 너머 판정 차단"
  },
  {
    "mission": "daegeon_trial",
    "name": "검은띠 수련생",
    "mapKeys": [
      "dg_gym",
      "dg_maze",
      "dg_dojo"
    ],
    "sheet": "assets/enemies/4.png",
    "row": 0,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 64,
    "sourceHeight": 386,
    "feet": [
      482,
      482,
      481
    ],
    "kills": 15,
    "cap": 5,
    "skill": "연속 발차기",
    "warningSec": 0.65,
    "cooldownSec": 3.6,
    "behavior": "전방 78 이내 2타. 첫 타 후 0.28초 간격. 두 번째 타는 방향 고정"
  },
  {
    "mission": "eunsuk_burnt",
    "name": "불타는 신도",
    "mapKeys": [
      "eunsuk_burnt"
    ],
    "sheet": "assets/enemies/4.png",
    "row": 1,
    "cell": 512,
    "poses": [
      "idle",
      "attack",
      "hurt"
    ],
    "height": 62,
    "sourceHeight": 412,
    "feet": [
      450,
      450,
      473
    ],
    "kills": 15,
    "cap": 4,
    "skill": "화염 장판",
    "warningSec": 1,
    "cooldownSec": 5,
    "behavior": "반경 54 원을 표시하고 2초 유지. 동시 2개 이하. 중첩 피해 금지"
  }
];