# 주엽공고 (Battle Lab) — Claude 작업 규칙

친구 얼굴 기반 캐릭터 액션 게임. GitHub Pages 배포: `main` 브랜치.
사용자와는 한국어 반말로 대화한다.

## 역할 분담
- **Claude**: 엔진, 전투, AI, 성능, 서버 연동
- **ChatGPT**: 기획, 캐릭터, 그래픽, 맵, UI 아트
- Claude 담당이 아닌 요청(그림, 기획 결정 등)은 ChatGPT에 보낼 메시지를 먼저 사용자에게 보여주고, 사용자가 "ㅇㅇ" 하면 보낸다.
- 사용자가 기획서를 붙여넣어 주면 그걸 기준으로 작업한다. 기획서에 없는 새 효과·수치는 임의로 확정하지 말고, 정한 게 있으면 보고 때 "내가 정한 것"으로 따로 알린다.

## 배포 규칙 (꼭 지킬 것)
- 작업 브랜치: `claude-octo`. 커밋 후 push: `git -c push.negotiate=true push -q origin claude-octo`
- **테스트 빌드는 사용자가 오케이 했을 때만** 낸다. 그 전엔 스크린샷으로 보여준다.
  - 테스트 링크(artifact): slug `2f33d0ff-fca1-4e2a-914e-e02c867b4097`, https://claude.ai/artifact/6q4vxbi1osBQuRxK2QWS7Y
  - `publish_files`로 `index.html`(+바뀐 webp 등) 올림. `.flac`은 올릴 수 없음(테스트 링크에선 소리 안 남).
- **라이브(main)는 사용자가 명시적으로 승인했을 때만**: `git -c push.negotiate=true push -q origin claude-octo:main` (fast-forward)
  - 배포 확인: `gh api repos/h01020565237-a11y/game/actions/runs --jq '.workflow_runs[:1][]|[.head_sha[:7],.status,.conclusion]|@tsv'`
- 커밋 작성자: `git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit`

## 구조
- `index.html` 한 파일(~1MB)에 모든 코드. 모듈 경계는 `/* js/game/xxx.js */` 주석. 전체를 읽지 말고 grep으로 필요한 곳만 본다.
- 에셋: `assets/` (캐릭터 시트 96px 칸, 8행=방향 ↑↗→↘↓↙←↖, 그림은 (x-34, y-56)에 68px로 그림)
- 서버(Google Apps Script): `server/Code.gs`, `server/WaveRankingRewards.gs`. **배포는 사용자가 직접** (Apps Script 편집기 → 배포 관리 → 새 버전). 바꾸면 사용자에게 어느 줄을 바꾸는지 안내.
  - 서버 주소 확인용: `...exec?action=ranking&character=<캐릭터>`

## 테스트
Playwright + `/usr/bin/google-chrome`. 각 파일 실행 시 마지막 줄 `ALL PASS`.
- `tests/gear_types.py` 장비 개편(공용/전용, 확률, 저장 호환, 랭킹 보상 수령)
- `tests/suit_rework.py` 동기 스킬
- `tests/octo_rework.py` 상훈 스킬 · 스킨
- `tests/weapon_unique.py` 전용 무기 고유 옵션
- `tests/street_walk.py`, `tests/street_idle.py` 스트릿 상훈 스킨 애니메이션
- 작은 수정(문구·수치)은 사용자가 "가볍게"라고 하면 관련 테스트만 돌린다.

## 주요 규칙 메모
- **장비**: 공용 75% / 전용 25% (4부위, 11명 균등). 전용 여부 = `it.weaponChar`. `it.gv`: 1 = 개편 전(전용 무기 100%), 2 = 개편 후(전용 기본 능력치 ×1.1). 생성은 `seasonItem()` 하나로. 랭킹 보상 전용 캐릭터는 `gearOwnerFromId(보상 id)` (서버 `wprGearOwner_`와 같은 계산).
- **캐릭터 11명**: suit(동기) summoner support runner octo(상훈) stripe bear soccer fallen_support gyeongchan yungon(윤곤). 서버 `CHARACTERS`에도 11명 다 있어야 함.
- **QA 모드**(`ROSTER.testMode`): 모든 캐릭터 영입 취급, 보상 지급 없음.
- **월드 레이드**: 보스 체력은 서버 `RAID_MAX_HP`를 따름(게임 `RAID_MAX`는 서버 값으로 갱신). 토벌 보너스 `RAID_KILL_BONUS`(게임 쪽).
- 전투 단계 이름: fight/boss/cards/raid/chase. 비전투: count/intro/clear/failed. 스킬 효과를 단계로 막을 때 raid를 빠뜨리지 말 것.

## 남은 일 (2026-11-30 기준)
- 스킬 강화 시스템(Lv1~5, 스킬 강화서) — ChatGPT 기획표 기준, 미구현
- 동기 외 캐릭터의 전용 방어구·신발·장신구 고유 옵션 — 기획 대기
- 동기 Q 전용 모션 그래픽 — ChatGPT 고도화 예정
