# 주엽공고 모바일 PvP 온라인 QA (독립 브랜치)

- 기준: r29 main `e9382f4ccbe79648e27e73fd85d7359c74027eb1`. 과거 실전 PvP 전투 프레임은 r24b `5dc1e1d6497665285f6051587759fafcadeb8dd0`의 pvp.html을 원본 그대로 `engine-base.html`로 보존하고, 최신 main의 v29/pvp/* 및 hero-stats.js를 사용한다.
- 기존 라이브 파일과 Apps Script, 계정·재화·랭킹은 수정하거나 호출하지 않는다. QA 닉네임만 사용한다.
- 서버: Node + Colyseus WebSocket. 방 코드, 1:1/2:2/3:3, 팀 선택/랜덤, 정원 전원 준비 후 시작, 30초 재접속, 서버에서 입력/시야/기존 전투 엔진 처리. 사망·부활·수정·중립 캠프·승리 조건 기존 유지. AI 없음.
- 브라우저별 원본 고해상도 렌더링: PNG 스트리밍 제거. 기존 조이스틱과 스킬 드래그 조작 보존. 30Hz 서버 계산(기존 60Hz 전투 스텝 두 번), 15Hz 가시 상태 전송. 서버의 Chromium은 모델 렌더링을 하지 않는다.
- QA 설정: 역할별 PvP 능력치 `PVP_NORMALIZATION=pvp-role` (기본), `shared-base`는 PvP 개별 보정 제외 및 공용 역할 수치 사용. 양쪽 모두 라이브 장비/계정 접근 없음.
- 주의: 기존 PvP 임베디드 엔진 버전 기준이며 r27 이후 웨이브 전용 소환수 장착 및 무기 모션 변경과의 완전 동등성은 별도 검증 필요. 풀숲 제거/재생은 기존 코드에 없어서 이번 단계에서 추가하지 않음. 영입 캐릭터 인증, 전적 영구 저장, 보상은 라이브 연동 전 별도 개발. 원본 시야/이펙트의 일부 상태를 직렬화했으나 전체 스킬별 시각적 일치, 저사양 iOS/Android 성능, 장시간 6인 실제 기기 부하 검증 필요.

## 로컬 실행
Node 22 이상, Chromium 설치 후:
```sh
cd pvp-online
npm ci
CHROMIUM_PATH=/usr/bin/chromium npm start
```
http://localhost:3000 에 접속. 다른 기기는 동일 네트워크에서 해당 PC의 IP:3000으로 접속. HTTPS 외부 배포 시 WSS 자동.
`npm test` 프로토콜 단위 테스트, 별도 터미널에서 서버 실행 후 `node test/live-smoke.mjs`, `TEAM_SIZE=2 node test/live-smoke.mjs`, `TEAM_SIZE=3 node test/live-smoke.mjs`, `node test/browser-smoke.mjs`, `node test/combat-smoke.mjs`.

## Render 무료 배포
1. Render 계정에 로그인 후 New > Blueprint.
2. GitHub 저장소 h01020565237-a11y/game, 브랜치 qa/pvp-online 선택.
3. 루트 render.yaml의 free, Singapore, Docker 설정을 확인. 유료 서비스/DB 연결하지 않음. 자동 배포 OFF.
4. Deploy 후 /health가 HTTP 200 / ok:true인지 확인. 기본 URL에서 QA 대기방 표시.
5. 무료 인스턴스 RAM/CPU/트래픽 제약과 절전 복구 시간을 반드시 실측. Chromium 프로세스 서버라 512 MB에서 3:3 안정성은 아직 보장되지 않으며, 초과 시 더 가벼운 Node 전용 엔진 추출이 필요. QA는 동시에 1개 경기로 제한.
6. 외부 QA 통과 전에 main에 병합하거나 라이브 PvP 메뉴를 활성화하지 말 것.

## 운영
서버 재시작 시 방과 경기 상태가 없어짐. 개인 QA 전용. 실제 로그인/등급/전적 또는 아이템 지급 없음. 네트워크 연결 끊김 30초를 넘기면 경기 무효 처리. 
