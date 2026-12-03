# INK FIST v1.2.0 | 먹선의 무인

흰 종이 위에 검은 먹선으로 그린 듯한 스틱맨이 펼치는 **1인용 3D 횡스크롤 무술 액션**입니다. 게임 실행에는 서버·API 키·CDN·npm·외부 모델이나 라이브러리가 필요 없습니다. 기존 v1.1 시작 안정성을 유지하면서 10개 관문과 성장 요소를 추가했습니다.

![실제 게임 화면](preview.png)

## 1. 실행 / GitHub Pages 배포

### 바로 실행

ZIP을 압축 해제하고 `index.html`을 Chrome 또는 Edge에서 열면 됩니다. HTML 한 파일에 CSS와 JS가 포함되어 있습니다. 채팅·파일 관리자의 HTML 미리보기에서는 스크립트가 차단될 수 있습니다.

### GitHub Pages (권장: Actions 자동 배포)

1. 새 GitHub 저장소를 만들거나 기존 게임 저장소를 엽니다. 압축 안의 파일과 폴더를 **저장소 루트**에 그대로 복사합니다. `.github/workflows/pages.yml` 및 `.nojekyll` 숨김 경로도 포함하세요. ZIP 파일 자체를 업로드하는 것이 아닙니다.
2. 저장소 Settings → Pages → Build and deployment → Source에서 **GitHub Actions**를 선택합니다. 저장소에 Pages를 설정할 권한이 필요하며, 조직 정책·요금제에 따라 제한될 수 있습니다.
3. `main`으로 커밋·푸시합니다. 먼저 올린 경우 Actions 탭 → **Test and publish INK FIST** → Run workflow → main에서 실행하거나 다시 푸시합니다. PR은 테스트만 실행합니다.
4. 워크플로의 `test` 및 `publish`가 통과하면 Settings → Pages에 표시되는 URL(보통 `https://사용자또는조직.github.io/저장소명/`)을 열면 됩니다. 테스트 실패 시 배포하지 않습니다.

이후 `main`에 변경 사항이 푸시될 때 소스/배포판 일치 및 실제 Chromium 테스트를 수행하고 자동으로 최신 게임을 배포합니다. 배포물에는 `index.html`, `version.json`, `.nojekyll`만 포함합니다. README, 소스, 테스트, 변경 이력 등은 저장소에서 확인할 수 있습니다. GitHub Actions에서 브라우저 테스트용 의존성을 내려받지만, 게임 자체에는 런타임 의존성이 없습니다.

**대안 — 브랜치 배포**: Actions가 제한되면 Settings → Pages → Deploy from a branch → `main` / `(root)`를 선택합니다. 이 방식은 별도 테스트 성공을 배포 조건으로 삼지 않으며 저장소 루트의 기타 정적 파일도 공개될 수 있습니다. Actions와 브랜치 배포 방식을 동시에 사용하지 마세요(브랜치 배포를 선택하면 제공한 `pages.yml`의 publish 작업을 제거/비활성화). 기존 v1.1 사이트 업데이트 시 새 루트 `index.html`만 교체해도 게임은 실행됩니다. 전체 패키지는 개발 소스와 버전관리까지 포함하는 권장 방식입니다. 기존 레포의 다른 파일이 있다면 무작정 삭제하지 말고 게임 관련 파일만 갱신하세요.

공식 안내: [GitHub Pages 배포 소스 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [사용자 지정 워크플로](https://docs.github.com/ko/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## 2. 플레이 방법

| 키 | 동작 |
|---|---|
| 방향키 / WASD | 좌우 / 깊이 이동 |
| Space | 점프 (공중 공격 가능) |
| J | 주먹 — 스트레이트·훅·어퍼컷 연계 |
| K | 발차기 |
| L | 장봉·목검 공격 / 무기 없이 장타 |
| E | 가까운 무기 줍기 / 교체 |
| Q (유지) | 정면 방어 |
| Shift | 회피 (짧은 무적) |
| R | 기력이 100%일 때 필살기 — 먹선 파동 |
| P / Esc | 일시정지 / 재개 |
| Enter | 새 게임 / 다음 관문 / 계속 |
| F | 전체 화면 (브라우저 지원 시) |

**스마트폰·터치 화면**에서는 하단 왼쪽 이동 패드의 원하는 지점을 누른 채 이동 방향으로 미세요. 위로 밀면 전장 안쪽, 아래로 밀면 전장 앞쪽으로 이동합니다. 대각선 이동도 가능하며 손을 떼면 멈춥니다. 오른쪽 아래에는 주먹·발차기·무기·필살기, 그 위에는 점프·회피·방어·줍기가 있습니다. 이동을 유지하면서 오른쪽 버튼을 누를 수 있고, 방어는 누르는 동안 유지됩니다.

**마우스**로도 하단 조작부를 사용할 수 있습니다. 교전 중에는 오른쪽 진행이 잠기며 모든 적을 격파하면 열립니다. 적 머리 위 `!`를 보고 방어·회피하세요. 장봉과 목검은 공격 시 내구도를 소모합니다. 체력 아이템은 접근하면 자동 획득합니다. 기력은 공격 명중, 피격, 특히 방어로 충전되며 100%에서 `R`을 누르면 주변 양방향 범위에 파동을 발사합니다. 필살기는 짧은 무적과 방어 무시 효과가 있습니다. 사용 후 다시 기력을 모아야 합니다.

## 3. 열 개의 관문

| 관문 | 보스 | 전투 유형 |
|---|---|---|
| 01 수련의 도장 | 장봉의 문지기 | 장봉 |
| 02 대숲의 길 | 질풍의 발차기 | 발차기 |
| 03 돌담 골목 | 철권의 거인 | 강타 |
| 04 달빛 지붕 | 검무의 그림자 | 목검 |
| 05 먹선의 전당 | 무영의 사범 | 복합 무술 |
| 06 안개 나루 | 회오리의 추격자 | 빠른 추격·연타 |
| 07 등불 시장 | 철벽의 수문장 | 정면 방어·반격 |
| 08 백설 고개 | 설산의 장봉왕 | 장봉·강타 |
| 09 폐허의 성문 | 파쇄의 거인 | 중량급 강타 |
| 10 무극의 정상 | 무극의 달인 | 복합 무술 |

각 관문은 일반 교전 4회와 보스전 1회로 구성됩니다. 보스는 체력이 절반 이하가 되면 한 번 강화됩니다. 새 적인 추격형은 빠르게 접근하고, 수비형은 공격 준비 사이 정면을 방어합니다. 기존 적 6종과 합해 총 8종입니다. 보스는 해당 적 유형의 동작을 바탕으로 체력·크기·피해·패턴이 강화됩니다.

### 성장 및 저장

- 관문 1~9 클리어 시 보상 하나를 선택하고 **다음 스테이지**를 누르면 적용됩니다. 체력 단련: 최대 체력 +15/레벨. 강권 수련: 기본 피해 +10%p/레벨. 기력 수련: 기력 획득량 +25%p/레벨, 새 무기 내구도 +2/레벨. 각각 최대 5레벨입니다.
- 다음 관문 진입 시 체력 일부 회복 및 기력 최소 35% 보장. 무기/강화/점수는 유지됩니다.
- 관문 **시작 시점**을 자동 저장합니다. 이어하기는 그 관문 처음부터 시작하며 교전 중 위치·적 상태·소모된 체력은 저장하지 않습니다. 패배 시에도 해당 저장 지점부터 재도전할 수 있습니다. 타이틀에서 새 게임을 시작하면 기존 진행 기록을 덮어씁니다. 최종 승리 시 진행 기록을 초기화하며 최고 점수는 유지합니다.
- 저장 데이터는 같은 브라우저·사이트의 로컬 저장소에만 저장됩니다. 다른 장치와 동기화되지 않으며 저장소 차단 시 현재 탭 안에서만 이어하기가 가능합니다. 온라인 랭킹이나 부정행위 방지 기능은 없습니다.

## 4. 저장소 구조 / 개발 및 버전 관리

```text
index.html              # 즉시 실행되는 단일 HTML (build.py 생성물)
version.json            # 배포판 버전 정보
README.md               # 배포/게임/개발 가이드
CHANGELOG.md            # 버전별 변경 이력
TEST_REPORT.md          # 이번 검증 결과 및 제한
preview.png             # 실제 실행 화면
.nojekyll               # 정적 사이트 설정
.github/workflows/pages.yml # PR 검사, main 자동 배포
src/
  index.html            # 편집용 HTML 템플릿
  style.css             # UI/반응형 스타일
  game.js               # 3D, 관절, 전투, AI, 진행/저장
build.py                # 단일 HTML 생성 및 일치 검사
tests/                 # 자동화 테스트 (브라우저용)
```

개발할 때는 `src/`의 파일을 수정하고 Python 3으로 `python build.py`를 실행하세요. 루트 `index.html`을 직접 수정하지 않습니다. `python build.py --check`로 일치 여부를 검사할 수 있습니다. 버전 변경 시 `version.json`, HTML 버전 표기, README/CHANGELOG의 버전을 함께 수정해 커밋하세요.

```sh
python build.py
python build.py --check
node --check src/game.js
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/test_game.py
```

`CHROMIUM_PATH` 환경변수로 설치된 Chromium 경로를 지정할 수 있습니다. 테스트는 HTML을 Chromium DOM에 넣고 실행합니다. 테스트 전용 상태 제어는 `?test=1` 또는 테스트용 HTML 주입으로만 활성화됩니다. 일반 URL에서는 노출되지 않습니다. 로컬 점수는 보안 검증 대상이 아닙니다.

## 5. 기술 및 출처

3D 월드 X(횡스크롤) / Y(높이) / Z(깊이), 정사영 카메라, WebGL GLSL 셰이더, 원통·구체 기반 스틱맨, 두 관절 역기구학(two-bone IK), 준비–타격–회수 동작, 60Hz 고정 시뮬레이션, 거리·방향·높이·깊이 기반 근사 판정으로 구성합니다. GPU 사용이 불가하면 동일한 3D 좌표를 Canvas에 투영합니다. `?renderer=canvas`로 강제 선택할 수 있습니다. 브라우저 기본 Web Audio로 효과음을 생성합니다.

v1.0의 설계 참고: [졸라맨](https://librewiki.net/wiki/%EC%A1%B8%EB%9D%BC%EB%A7%A8), [Kung-Fu Master (1984)](https://www.arcade-museum.com/Videogame/kung-fu-master), [WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API), [Animation Blend Trees](https://docs.unity.cn/6000.6/Documentation/Manual/class-BlendTree.html), [Two Bone IK](https://github.com/ezEngine/docs-src/blob/main/pages/docs/animation/skeletal-animation/ik/two-bone-ik-component.md). 기존 캐릭터 이미지·음악·코드를 복제하지 않고 자체 선화 모델과 배경을 생성했습니다.

## 6. 검증

[TEST_REPORT.md](TEST_REPORT.md)에서 테스트 결과와 범위를 확인할 수 있습니다. GPU WebGL 실렌더링, 실제 GitHub Pages 배포 및 전체 관문 난이도 수동 플레이는 별도 확인이 필요합니다.
