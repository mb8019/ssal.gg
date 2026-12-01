> **SSAL.gg 프런트엔드 공개본**
>
> 뉴스 기사를 이슈 단위로 묶어 순위, 연결 지도, 타임라인으로 보여 주는 팀 프로젝트 SSAL.gg에서, mb8019가 맡은 **프런트엔드(React 19 · TypeScript · Vite)** 코드를 공개한 저장소입니다.
>
> - 사이트: https://ssalgg.whitekw.com
> - 개발은 팀의 비공개 저장소에서 했고, 이 저장소는 그 저장소 main(`08ee3b9`, 2026-11-25)의 `frontend/` 폴더를 그대로 옮긴 것입니다. 작업 기록과 PR은 그 저장소에 있습니다.
> - 서버 운영 정보가 담긴 `docs/backend-requests.md`는 뺐습니다. 코드 주석의 "백엔드 요청 N번"은 그 문서를 가리킵니다.
> - 실행: `npm ci` → `npm run dev` (API는 `.env.example`을 참고해 `VITE_API_PROXY_TARGET`으로 지정), 테스트 `npm test`, 빌드 `npm run build`

# SSAL.gg 프런트엔드

Flask 백엔드의 Jinja 화면을 대체해 나가는 React 앱이다. 백엔드는 저장소 루트의 `ssal/`에 있고, 이 앱은 그 JSON API만 사용한다.

## 시작하기

```bash
npm install
cp .env.example .env.local   # 값을 채운다
npm run dev
```

`http://localhost:5173`에서 뜬다.

### `.env.local`

`/api` 요청을 어디로 보낼지 정한다. `.gitignore`의 `*.local` 규칙으로 커밋되지 않는다.

| 변수 | 설명 |
|---|---|
| `VITE_API_PROXY_TARGET` | 백엔드 주소. 없으면 `http://127.0.0.1:5000` |
| `VITE_API_PROXY_AUTH` | `아이디:비밀번호`. 백엔드가 HTTP Basic 인증 뒤에 있을 때만 |
| `VITE_API_PROXY_INSECURE` | `true`면 자체 서명 인증서를 허용. 기본은 검증 |

**값을 바꾸면 dev 서버를 재시작해야 한다.** Vite는 시작할 때 한 번만 env를 읽는다.

로컬 백엔드를 쓰려면 저장소 루트에서:

```bash
python -m pip install -r requirements.txt
python run.py
```

## 명령어

| | |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 + 프로덕션 빌드 |
| `npm run lint` | ESLint |
| `npm test` | 테스트 1회 실행 |
| `npm run test:watch` | 감시 모드 |
| `npm run test:coverage` | 커버리지 |

## 배포

화면 파일은 백엔드 서버의 정적 파일 폴더에 올린다. 순서를 매번 손으로 지키지 않도록 스크립트로 묶어 두었다.

```bash
npm run deploy                      # 검사 → 빌드 → 백업 → 교체 → 확인
npm run deploy -- --dry-run         # 서비스는 그대로 두고, 빌드를 서버 임시 폴더에 올려 대조까지만
npm run deploy -- --rollback        # 가장 최근 백업으로 되돌리기 (이름을 주면 그 백업으로)
npm run deploy -- --list-backups    # 서버에 남은 백업 보기
```

서버 주소는 저장소에 두지 않는다. `.env.local`에 적는다.

| 변수 | 뜻 |
|---|---|
| `DEPLOY_HOST` | ssh로 접속할 계정과 호스트 |
| `DEPLOY_PATH` | 서버에서 화면 파일을 서비스하는 폴더 |
| `DEPLOY_CHECK_URL` | 배포 뒤 살아 있는지 볼 주소 (선택. 200이나 401이면 정상) |

그 계정에 SSH 키가 등록되어 있어야 한다. Windows에서는 `npm run deploy`가 Git Bash를 찾아 실행한다.

스크립트가 지키는 순서와 이유:

1. **작업 트리가 깨끗하고 push된 커밋에서만 시작한다.** 서버에 올라간 화면이 어느 커밋인지 항상 말할 수 있어야 한다.
2. **린트·테스트·빌드(타입 검사 포함)를 다시 돌린다.**
3. **빌드를 서버 임시 폴더에 먼저 올리고 지문으로 대조한다.** 전송이 깨졌으면 서비스 폴더를 건드리기 전에 멈춘다.
4. **서비스 폴더를 서버 홈에 통째로 백업한다.** 최근 5개만 남긴다.
5. **새 파일을 먼저 넣고 `index.html`은 마지막에 이름 바꾸기로 교체한다.** 새 `index.html`이 아직 없는 파일을 가리키는 순간이 생기지 않는다.
6. **새 빌드에 없는 자산을 지우고, 서비스 폴더가 올린 빌드와 파일 목록·내용까지 같은지 대조한다.**
7. **새로 만든 파일에 그룹 쓰기 권한을 준다.** 같은 폴더에 배포하는 다른 사람이 막히지 않게 한다.

되돌리기도 같은 교체 과정을 거친다. 그 전에 지금 상태를 한 번 더 백업하므로, 되돌리기 자체도 되돌릴 수 있다.

## 화면

**앱은 둘로 켜진다(`config/audience.ts`).** 주소가 `/admin`으로 시작하면 관리자 앱(아래 화면 전부, 주소 앞에 `/admin`이 붙는다),
아니면 유저 앱(로그인 없이 보는 쪽)이다. 유저 앱에는 Home·Search·Live Trends·Issue Map·Issue Timeline·Project History가 있고(News Evaluator는 서버가 열 때까지 숨김),
Dashboard·News Labeling·Trend Monitor의 예전 주소는 `/admin/…`으로 보낸다.
서버가 유저에게 열지 않은 기능은 유저 앱에서 빠진다(`USER_FEATURES`). 지금은 검색의 서버 답변과 👍/👎, 뉴스 평가(지난 평가 읽기와 새 평가)가 그렇다.
유저 앱의 검색은 수집한 뉴스만 찾는다(검색 태그도 전체·제목·날짜만). 뉴스 평가는 쓸 수 있는 것이 남지 않아 화면째 숨긴다:
메뉴와 홈의 바로가기에 없고, `/news-evaluator`를 열면 홈으로 간다(`config/navigation.ts`의 `userFeatures`). 지난 평가가 열리면 읽기만 하는 화면으로 다시 둔다.
관리자 앱에는 유저 앱의 화면이 하나도 빠지지 않고 다 있고, 그 위에 관리자 화면이 더해진다. `/admin` 자체는 로그인하고
들어오는 문이라 Dashboard로 가고(`ADMIN_START`), 관리자 앱의 Home은 `/admin/home`에 있다(`ADMIN_HOME`).

| 경로 | 쓰는 API |
|---|---|
| `/` Home | 첫 화면. 큰 검색창(적어야 켜짐, 누르면 `/search?q=`)과 그 아래 지금 뜨는 낱말 6개(이슈마다 하나씩 먼저, 누르면 바로 검색), 지금 뜨는 이슈 1위 크게와 2~5위(`GET /api/trend-ranking?limit=10`, 실시간 트렌드와 같은 캐시), 주요 화면 바로가기 |
| `/dashboard` Dashboard | 아래 화면들의 요약 지표, 서버 상태(`GET /api/health`, `/api/database-status`). 머리글의 서버 상태 칩이 여기로 온다 |
| `/search` Search | `POST /api/search`, `POST /api/feedback`(관리자 앱만), 수집한 뉴스는 `GET /api/news-search`(검색어나 기간이 있을 때만). 검색창 아래 **관련 기사 수로 본 키워드** 최대 10개(누르면 그 낱말로 검색): 다 끝난 가장 최근의 하루(세계 표준시)를 `GET /api/issue-map?from=D&to=D&limit=500`으로 받아 관측 상위 최대 500개 이슈의 관련 기사 수를 키워드별로 더한 순위(당일 발행량이 아님), 하루에 한 번 바뀐다(`model/keywordRanking.ts`). 묶음의 모든 낱말과 각각 60% 이상 직접 겹치는 대표가 있을 때만 한 칸으로 묶는다. 대표 후보 중 기사의 80% 이상이 그 묶음인 낱말을 우선하며, 후보 100개 사전 제한 없이 묶은 뒤 최대 10칸을 고른다. 옆에 묶인 키워드 하나를 곁들이고 화면 읽기 프로그램에는 앞의 셋과 나머지 수를 알린다. 상세 기준은 `docs/keyword-ranking-cohesion.md`. 검색한 횟수 순위는 서버가 세어 주면 바꾼다(`docs/backend-requests.md` 30번) |
| `/news-evaluator` News Evaluator | `POST /api/evaluate-news`, `GET /api/news-evaluation-history`, `/api/q-learning-status`(지금은 모두 관리자 앱만. 유저 앱은 이 화면을 숨김) |
| `/live-trends` Live Trends | `GET /api/trend-ranking` |
| `/live-trends/:issueId` 이슈 하나 | `GET /api/trend-ranking` — 이슈 하나만 주는 API가 없어 순위 응답에서 찾는다 |
| `/issue-map` Issue Map | `GET /api/issue-map`, `/api/issue-archive`(제목 검색과 지난 날짜), `/api/issue-relation-feedback` · `POST /api/issue-relation-feedback`, 기사 링크는 `GET /api/issue-map?articles=1&limit=5&issue_key=…`(이슈를 고르거나 스토리라인을 펼칠 때만, 스무 개씩. 이것을 모르는 서버에서는 `GET /api/temporal-issue-graph?limit=500`) |
| `/issue-timeline` Issue Timeline | `GET /api/temporal-issue-graph?limit=1`(이슈 상태와 전체 개수만), 이슈를 펼치면 `?issue_key=…&limit=100`(그 이슈의 기사와 연결만. 기사마다 앞의 어느 기사와 왜 이어졌는지 적는다, `model/articleChain.ts`). 목록 맨 아래 더 보기 옆의 제목 검색은 받아 둔 이슈(240개 안팎) 안에서만 찾고 요청을 보내지 않는다(`model/searchStates.ts`) |
| `/trend-monitor` Trend Monitor | `GET /api/trend-ranking`, `POST /api/trend-label` |
| `/project-history` Project History | 없음 — 백엔드 `ssal/templates/project_history.html`의 글을 옮김 |
| `/news-labeling/labeling` | `GET /api/news-label-dashboard`, `/api/news-label-review-queue`, `POST /api/news-label-ingest`, `/api/news-label` |
| `/news-labeling/training` | `GET /api/news-label-training-status`, `/api/news-label-disagreement`, `POST /api/news-label-export`, `/api/news-label-train` |
| `/news-labeling/management` | `GET /api/news-label-raters`, `/api/news-label-audit`, `POST /api/news-label-rater` |

`Sources`는 사이드바에서 뺐다. 백엔드가 `/admin/sources`를 Jinja로만 제공하고 JSON API가 없어 화면을 만들 수 없는데,
메뉴만 남아 있으면 눌렀을 때 404가 뜬다. `GET /api/sources`가 생기면 그때 화면과 함께 다시 넣는다.

배포된 백엔드가 저장소의 `ssal/`보다 앞서 있다. 예를 들어 `GET /api/q-learning-status`는 서버에서
`brier_score`·`mae_points`·`calibration_by_evidence_kind` 같은 보정 품질 필드를 돌려주는데,
커밋된 `ssal/services/q_calibration.py`에는 그 코드가 없다. 그래서 이 화면의 타입은 그런 필드를
전부 선택 항목으로 두고, 없으면 해당 칸을 비운다.

`GET /api/issue-learning`과 `GET /api/trend-dataset`은 아직 쓰지 않는다. 전자는 `limit=20`에도 응답이 4MB가 넘고,
후자는 limit 옵션이 없어 12초 안에 응답이 오지 않는다. 백엔드에서 크기를 줄여줘야 화면에 올릴 수 있다.

`GET /api/temporal-issue-graph`의 `limit`은 `nodes`와 `edges`만 자른다. `issue_states`는 항상 전부 오므로
`limit=1`에서도 응답이 257KB다. 40으로 두면 313KB(노드 40, 링크 80)이고, 그 이상 키워도 이슈 목록은 그대로다.

## 구조

화면 하나가 폴더 하나이고, 그 안에서 책임을 나눈다.

```text
src/pages/<feature>/
├─ api/        HTTP 요청 계약과 queryKey
├─ model/      API 응답 타입
├─ hooks/      조회·변경 상태
├─ components/ 화면 조각
└─ routes/     위를 조합한 실제 라우트
```

그 밖에:

```text
src/
├─ layouts/app/    사이드바, 헤더, 내비게이션 등 앱 셸
├─ components/ui/  shadcn 프리미티브
├─ components/     여러 화면이 쓰는 조각 (DataBlock, feedback)
├─ contexts/       테마, 인증
├─ config/         내비게이션 정의
├─ lib/            queryClient, 에러 변환, cn
└─ test/           테스트 설정과 공용 헬퍼
```

## 지켜야 할 것

**백엔드를 고치지 않는다.** `ssal/`, Flask 라우트, DB 스키마는 이 앱의 범위 밖이다. API가 부족하면 백엔드 담당자에게 요청한다.

**유저 앱의 화면은 `PUBLIC_API`(`config/audience.ts`)에 있는 주소만 부른다.** 서버는 그 목록만 로그인 없이 열고(`docs/backend-requests.md` 22번), 그 밖의 주소는 401로 답한다. 유저 화면이 하나라도 그 밖의 것을 부르면 브라우저가 유저에게 로그인 창을 띄운다. `App.test.tsx`가 유저 화면마다 목록 밖의 요청이 없는지 본다. 유저 화면에 서버 요청을 더하면 `PUBLIC_API`와 백엔드 부탁을 함께 고치고, 관리자에게만 필요한 것은 `useAudience()`로 가린다(머리글의 서버 상태, 이슈 지도의 연결 확인하기, 뉴스 평가의 보정 현황이 그렇다).
서버가 아직 유저에게 열지 않은 기능은 `USER_FEATURES`(`config/audience.ts`)에서 끄고 화면은 `useCanUse()`로 묻는다. 끄면 그 기능의 화면이 빠지고 `PUBLIC_API`에서도 그 주소가 빠진다. 2026-10-17 백엔드가 검색 답변·👍/👎·평가하기를 잠가 두기로 해서 셋 다 꺼 두었다. 지난 평가(`pastEvaluations`)는 열기로 했지만 아직 잠겨 있어, 유저가 뉴스 평가를 열면 "아직 열리지 않은 기능"이라는 안내만 보였다. 2026-10-18 그것도 꺼서 화면째 숨겼다(쓸 수 있는 기능이 하나도 켜지지 않은 화면은 메뉴의 `userFeatures`로 유저 앱에서 빠진다). 유저에게는 없는 기능을 "아직 열리지 않았어요"라고 알리지 않고 감춘다. 서버가 열면 그 값만 `true`로 바꾸고 `config/audience.test.ts`의 고정값을 고친다.

**화면에서 가리는 것은 자물쇠가 아니다.** 유저에게 관리자 메뉴와 기능을 보여 주지 않을 뿐이다. 관리자 화면의 코드는 누구나 받을 수 있고, 주소에 `/admin`을 적으면 그 틀도 뜬다. 자료와 저장을 막는 것은 서버의 로그인이다. "유저는 못 하게" 해야 하는 일은 서버가 막아야 한다. 평가하기를 유저에게 열었을 때 쓰는 하루 5번 제한(`USER_DAILY_EVALUATIONS`)도 같아서, 보통 쓰는 사람을 위한 것일 뿐 진짜 제한은 서버에 있어야 한다.

**두 앱 사이는 `<Link>`가 아니라 주소를 새로 열어 오간다(`lib/leave.ts`, 메뉴 아래의 `<a href>`).** 관리자 앱은 라우터의 `basename`이 `/admin`이라 앱 안의 `<Link to="/">`는 `/admin`으로 간다. 그래서 화면들의 링크는 하나도 고치지 않았고, 관리자는 화면을 옮겨 다녀도 관리자 앱에 머문다. 서버가 `/admin`에서 로그인을 물을 수 있는 것도 브라우저가 그 주소를 다시 묻기 때문이다.

**관리자는 화면 아래의 "관리자 접속"이나 주소의 `/admin`으로 들어온다(`layouts/app/AppFooter.tsx`).** 관리자 앱은 켜질 때 이 브라우저가 **지금 빌드에서** 로그인을 확인했는지 보고(`lib/adminSession.ts`), 아니면 관리자 화면 대신 로그인 화면을 띄운다(`layouts/app/AdminGate.tsx`, `AdminSignIn.tsx`). 적어 넣은 아이디·비밀번호는 서버의 잠긴 주소(`/api/health`)에 실어 물어 확인한다(`lib/adminSignIn.ts`). 이때 브라우저가 기억한 로그인은 쓰지 않는다(`credentials: "omit"`). 쓰면 사이트 입구에서 이미 로그인한 브라우저는 틀린 비밀번호를 적어도 통과한다. 확인되면 그 값을 브라우저에 맡기고(관리자 화면의 요청은 브라우저가 붙여 주는 로그인으로 서버를 지난다), "이 빌드에서 확인됨"만 적어 둔다. 비밀번호는 어디에도 저장하지 않는다. 한 번 로그인하면 관리자 접속을 다시 눌러도 묻지 않고, **배포하면(빌드가 바뀌면) 다시 로그인한다.** 아랫줄의 "로그아웃"도 그 표시를 지운다. 로그인해 있는 동안 서버가 401로 답하면(비밀번호가 바뀌었다) 로그인을 끝내고 로그인 화면으로 돌아가고, 서버가 느리거나 아파서 답하지 못하는 것은 로그인이 풀린 것으로 보지 않는다(`hooks/useAdminAccess.ts`). 401은 다시 묻지 않는다(`lib/queryClient.ts`의 `retryOnce`). 이 문은 자물쇠가 아니다. 표시를 손으로 적어 넣어도 관리자 화면의 틀만 뜨고, 자료와 저장은 서버가 막는다. 유저 앱의 메뉴(사이드바)에는 관리자 화면으로 가는 링크를 두지 않는다. 유저에게 보이면 궁금해서 눌러 보게 될 뿐이라, 들어가는 길은 화면 아래의 "관리자 접속" 하나다. 관리자 앱의 메뉴에는 "유저 화면 보기"가 있다.

두 앱의 푸터에서 버그 문의(`/support`)를 열 수 있다. 문의 내용은 브라우저에서 메일 초안으로 만들며, 사용자가 복사하거나 메일 앱에서 열 수 있다. **문제 요약은 목록에서 고른다**(2026-11-14, `pages/support/i18n/support.copy.ts`의 `SUMMARY_PRESETS`): 유저에게 열린 화면에서 생길 만한 문제 일곱 가지(화면이 안 열림·이슈 지도·실시간 트렌드·검색 결과·기사 링크·요약이 기사와 다름·휴대폰 화면 깨짐)와 맨 아래 "직접 입력하기". 직접 입력을 고르면 입력 칸이 나오고, 다른 항목을 골랐다 돌아와도 적은 글이 남는다. 고른 것은 말이 아니라 키로 두어 언어를 바꾸면 초안도 바뀐다. 항목은 320px 휴대폰 목록 폭에 한 줄로 들어가게 짧게 쓴다(한국어·일본어 16자, 영어 32자. 테스트가 지킨다). 메일을 이 화면에서 바로 보내는 것은 브라우저만으로는 못 한다. 서버가 메일을 대신 보내 주는 주소가 있어야 한다. **검증·자료 관리(`/verification`)는 관리자 앱에만 있다**(2026-11-09). 관리자 도구를 모은 화면이라, 유저 앱에서는 푸터에 링크가 없고 그 주소는 홈으로 간다. 프로젝트 기록은 일부러 모두에게 연다. 검증 화면의 이 앱 화면은 라우터로, 서버의 화면(`/admin/sources`, `/problem-labels` …)은 주소를 새로 열어 연결한다. 운영 서버는 `/admin/sources`를 이 앱이 아니라 백엔드로 보낸다(401 로그인). 앱을 불러오지 못했을 때는 `index.html`의 예비 링크에서 문의 메일을 열 수 있다. 같은 자리의 기존 도구 링크(`#ssal-extra-tools`)는 숨겨 두기만 한다. 지우면 운영 서버의 `ssal-legacy-tools.js`가 떠 있는 단추를 다시 붙인다(`src/releaseFallback.test.ts`).

**인터넷이 끊기면 머리글 아래에 한 줄로 알린다(`layouts/app/OfflineNotice.tsx`).** 끊긴 동안 요청은 나가지 않고 기다렸다가 다시 이어지면 저절로 받는데, 그 동안 화면에는 "불러오는 중…"만 떠 있어 서버가 느린 것과 구별되지 않았다.

**메뉴는 `config/navigation.ts`에서만 늘린다.** 관리자 앱에만 둘 화면에는 `adminOnly: true`를 적는다. `appNavigation` 배열에 객체를 추가하면 데스크톱과 모바일 양쪽에 반영된다. `NavigationMenu.tsx`에 JSX를 복제하지 않는다.

**새 화면은 `App.tsx`에서 `lazy`로 넣는다.** 정적 import로 넣으면 그 화면 코드가 첫 로딩 파일에 다시 섞여서, 그 화면을 안 보는 사람도 함께 받는다. `AppLayout`의 Suspense가 기다려 주므로 화면 쪽에 따로 처리할 것은 없다.

**화면의 첫 자료가 무겁거나 느리면 `App.tsx`의 `withData`로 미리 받게 한다.** 자료 요청은 화면 코드가 그려진 뒤에야 나가는데, React가 기다리던 화면을 드러낼 때 0.3초쯤 모아 드러내서 그만큼 늦게 나갔다(홈의 순위가 0.39초 → 0.05초). 요청은 화면의 훅과 같은 `queryOptions`(각 화면의 `api/*.queries.ts`)로 적는다. 조금이라도 다르게 적으면 같은 자료를 두 번 받으며, `App.test.tsx`가 화면마다 한 번만 받는지 본다. **순위는 15초까지만 기다린다**(2026-11-15, `pages/liveTrends/api/liveTrends.api.ts`의 `RANKING_WAIT_MS`). 백엔드가 멈추면 사이트 입구(openresty)는 90초 뒤에야 504로 답하고 앱은 실패한 요청을 한 번 더 물어, 홈이 3분 동안 "순위를 불러오는 중…"만 보였다. 이제 30초쯤 뒤 "서버가 15초 안에 답하지 않았어요"와 "다시 시도" 단추를 보여 준다(실시간 트렌드 화면은 원래 있던 다시 시도 화면이 같은 때에 나온다).

**React·react-dom은 따로 된 파일(`react-*.js`)로 나온다(`vite.config.ts`의 `codeSplitting`).** 우리 코드를 고쳐 배포해도 이 파일 이름은 그대로라, 다시 온 사람은 첫 로딩 파일 140KB 대신 77KB(gzip)만 다시 받는다. 한 화면만 쓰는 라이브러리는 이 묶음에 넣지 않는다. 넣으면 첫 화면이 그만큼 무거워진다(라우터·쿼리까지 넣어 봤더니 첫 로딩이 11KB 늘었다).

**글꼴은 `pretendard` 패키지의 나뉜 판(글자 묶음 92개)을 `main.tsx`에서 불러 쓴다.** 예전의 한 파일(2MB, 한글 11,172자 전부)은 처음 온 사람이 화면 코드 전체의 열네 배를 글꼴로 받게 했다. 나뉜 판은 화면에 나온 글자의 묶음만 받는다(홈 13개·328KB). 글꼴 이름은 `Pretendard Variable`이다. **휴대폰(640px 미만)은 Pretendard를 쓰지 않고 기기의 한글 글꼴을 쓴다**(`index.css`의 `--app-font`). 휴대폰 회선에서 조각을 받는 동안 받은 글자와 못 받은 글자가 다른 글꼴로 한 문장에 섞였다(2026-11-07, "모바일 폰트 엄청 깨진다"). 대신 쓸 글꼴은 Pretendard가 권하는 목록이다(Apple SD Gothic Neo, Noto Sans KR, 맑은 고딕을 이름으로). **한글은 띄어쓰기에서만 줄을 바꾼다**(`word-break: keep-all`, 칸보다 긴 낱말은 `overflow-wrap: break-word`로 끊음, 일본어는 원래대로). 예전에는 "이슈"가 "이 / 슈"로 갈라졌다. `src/index.css.test.ts`가 이 규칙들을 지킨다.

**화면에 보이는 말은 세 언어로 넣는다.** 헤더의 언어 메뉴(한국어·English·日本語)가 모든 화면을 바꾼다. 메뉴·헤더·로딩·오류처럼 여러 화면이 쓰는 말은 `src/i18n/{ko,en,ja}.ts`에, 화면 하나의 말은 그 화면의 `i18n/<화면>.copy.ts`에 둔다(`useScreenCopy`로 읽는다. 화면 코드와 함께 필요할 때 온다). 영어 사전이 기준 모양이라, 한 언어라도 빼먹으면 타입 검사가 걸린다. 서버가 보낸 글(기사 제목, 진단 문구, 서버 설명, 상태 값)은 번역하지 않고 그대로 보여 준다. 날짜와 숫자는 `useLocaleFormat`으로 적는다. 글·기사처럼 목록에 쌓이는 것의 시각은 `relative`로 "3시간 전"처럼 적고(분·시간·일·주·개월·년), 정확한 시각은 `title`에 남겨 마우스를 올리면 보이게 한다. `toLocaleString()`을 그냥 부르면 브라우저 언어를 따라가서 일본어 화면에도 "오후"가 섞인다.

**일본어는 용어를 맞추고 영어를 섞지 않는다.** 이슈는 `トピック`, 연결은 `つながり`, 점수는 `スコア`, 검토는 `レビュー`, 지도는 `マップ`로 쓴다. 괄호·콜론·물음표는 전각(`（）`, `：`, `？`)으로 쓰고, 일본어 단어 사이에는 띄어쓰기를 넣지 않는다. 영어 단어나 반각 문장부호가 섞이면 `src/i18n/japanese.test.ts`가 잡는다. 고유 이름(Docker, GitHub 등)과 JSON·CSV·URL 같은 약어만 예외로 두었다.

**영어는 문장처럼 자연스럽게 쓴다.** 제목·라벨·버튼은 첫 글자만 대문자로 쓴다(`Recent snapshots`). 화면 이름 같은 고유 이름만 예외다. 개수는 `src/i18n/english.ts`의 `englishCount`로 적어 1일 때만 단수가 되게 한다(`3 article(s)`, `1 days` 금지). 여러 개를 나열할 때는 `englishList`를 쓴다. 어긋나면 `src/i18n/english.test.ts`가 잡는다.

**서버 키는 한 곳에서 다듬는다.** 뜻을 아는 서버 키(`insufficient_evidence`)는 화면마다 준비한 말로 옮기고, 모르는 키는 밑줄만 풀어 보여 준다. 이 규칙은 `src/i18n/serverKeys.ts`에만 둔다. 모르는 키는 `readableKey`, 라벨링 화면의 라벨 이름처럼 이름으로 보이는 곳은 `titledKey`, "아는 말이 있으면 그 말, 없으면 다듬기"는 `wordForKey`를 쓴다. 화면 파일에서 `replaceAll("_", " ")`를 새로 쓰면 `serverKeys.test.ts`가 잡는다.

**shadcn에 있는 컴포넌트는 직접 만들지 않는다.** `npx shadcn add <이름>`으로 받아 `components/ui`에 둔다. 생성된 파일이 `cn`을 npm 패키지에서 import하는 경우가 있는데, 이 프로젝트는 `@/lib/utils`를 쓴다.

**API는 `src/lib/http.ts`의 `getJson`·`postJson`으로만 부른다.** 화면마다 요청 코드를 복사해 두었을 때, 성공 응답인데 JSON이 아니면 빈 객체를 데이터로 넘기는 실수가 여덟 곳에 똑같이 퍼져 있었다(프록시 안내 페이지나 index.html이 200으로 오면 화면이 멈췄다). 이 함수들은 그런 응답을 상태 코드가 담긴 `ApiError`로 올린다. 그래도 화면이 그리다 멈추면 `AppLayout`의 `ScreenErrorBoundary`가 그 자리에만 오류 카드를 두고 메뉴와 헤더는 남긴다. 그 카드의 "다시 시도"는 화면만 다시 그리지 않고, 그 화면이 쓰던 받아 둔 답을 버려 서버에 다시 묻는다(화면이 멈추는 까닭은 거의 늘 받아 둔 답이라, 다시 그리기만 하면 같은 답으로 또 멈춘다). 요청이 실패한 까닭은 `src/lib/errors.ts`의 `toErrorMessage`가 고른 언어의 문장으로 바꾼다(서버에 닿지 못함 `NetworkError`, 서버 문제 5xx, 로그인 필요 401, 너무 많은 요청 429, 읽을 수 없는 답, 시간 초과). 서버가 직접 적어 보낸 문장(`error` 필드, `ApiError.fromServer`)만 그대로 보여 준다. 코드가 만든 영어 문장("Failed to fetch", "Request failed with status 502")을 화면에 그대로 내지 않는다. 서버가 준 값을 화면에 그대로 넣을 때는 종류를 믿지 않는다. 타입에는 숫자라고 적혀 있어도 서버가 객체로 바꿔 보낼 수 있고, React는 객체를 그리지 못해 화면이 멈춘다(뉴스 평가의 세부 항목이 그랬다. `pages/newsEvaluator/model/breakdownRows.ts`처럼 적을 수 있는 것만 골라 적는다). 화면 밖에서 문장을 만드는 곳이라 언어는 `src/i18n/activeLanguage.ts`에서 읽는다(`LanguageProvider`가 맞춰 둔다).

**화면마다 조회 상태를 독립적으로 유지한다.** 한 화면의 API가 죽어도 다른 화면이 막히면 안 된다. 여러 화면의 상태를 한 훅이나 Provider로 합치지 않는다.

**action 성공과 그 뒤의 재조회를 분리한다.** 저장은 됐는데 재조회만 실패한 경우를 실패로 표시하면, 사용자가 무거운 작업을 다시 실행하게 된다. `newsLabeling/hooks/useActionRefresh.ts`가 그 처리를 담당한다.

**링크는 `Button`으로 감싸지 않고 진짜 링크에 모양만 빌린다.** `<a className={buttonVariants({ variant, size })}>`(앱 안 이동이면 `Link`)로 쓴다. `Button`에 `render={<a …/>}`를 넘기면 Base UI가 `<a>`에 `role="button"`을 붙여서, 보조기기가 다른 페이지로 가는 링크를 버튼으로 읽는다. 테스트도 `getByRole("link")`로 찾는다.

**제목은 단계를 건너뛰지 않는다.** 화면 이름은 머리글의 `h1` 하나, 카드 제목(`CardTitle`)은 `h2`, 카드 안의 소제목은 `h3`다. 화면 읽기 프로그램은 제목만 골라 건너뛰며 읽으므로, 이 순서가 곧 화면의 목차다. "라벨 단 것 5"처럼 이름표와 값이 짝인 칸은 제목이 아니라 `DataBlock`(`dt`/`dd`)으로 쓴다. 테스트에서는 `src/test/outline.ts`의 `termValue`로 값을 읽고, `headingSkips`로 건너뛴 단계가 없는지 확인한다.

**변경 후에는 `npm run build`, `npm run lint`, `npm test`를 돌린다.**

**테스트는 `vmThreads`로 돌린다(`vite.config.ts`).** 기본 방식은 테스트 파일마다 jsdom을 새로 만들어 그 시간이 전체의 절반 가까이 됐다. `vmThreads`는 작업자마다 jsdom을 한 번만 만들고 파일은 VM 컨텍스트로 나눠, 같은 조건에서 번갈아 재면 37초가 18초로 줄었다. 파일끼리 환경을 그대로 나눠 쓰는 `isolate: false`는 저장된 언어·사이드바 너비 같은 상태가 다음 파일로 새어 수십 개가 실패하므로 쓰지 않는다. VM 컨텍스트 안에서는 `instanceof`가 다른 컨텍스트의 객체를 못 알아볼 수 있으니, 테스트가 이상하게 실패하면 이 설정부터 의심한다.

## 알아둘 점

**쓰기 API는 실제 데이터에 반영된다.** 라벨 저장, 데이터셋 export, 모델 학습, 트렌드 라벨은 개발 중에도 서버에 그대로 기록된다.

**무거운 작업은 화면에서 호출하지 않는다.** `POST /api/trend-collect`와 `POST /api/news-label-train`은 서버 자원을 크게 쓴다. 전자는 UI에 아예 넣지 않았다.
`POST /api/news-evaluation-replay`도 같은 이유로 넣지 않았다. 저장된 기록을 최대 200건까지 다시 평가한다.

**조회를 짧은 간격으로 폴링하지 않는다.** 서버 메모리가 넉넉하지 않다. Live Trends는 1분 간격이고(응답이 gzip으로 322KB라 30초에서 늘렸다), 그보다 자주 부르지 않는다. 폴링하는 조회는 `staleTime`도 같은 간격으로 두어, 화면을 오갈 때마다 다시 받지 않게 한다.

**사이드바 너비는 사람마다 고르고, 이 브라우저에 남는다.** 데스크톱 사이드바의 오른쪽 가장자리를 끌거나, 초점을 두고 좌우 방향키(16px씩)·Home·End로 200~360px 사이에서 바꾼다. 두 번 누르면 처음 너비(256px)로 돌아간다. 값은 `localStorage`의 `ssal-sidebar-width`에 있고, `AppLayout`이 `--sidebar-width`로 넘겨 사이드바 너비와 본문 왼쪽 여백이 같은 값을 쓴다. 너비를 고정값(`w-64`, `pl-64`)으로 다시 쓰면 둘이 어긋난다.

**헤더의 서버 상태 칩은 모든 화면에서 1분마다 `/api/health`와 `/api/database-status`를 부른다.** 대시보드 서버 상태 카드와 같은 훅(`useSystemStatus`, 같은 queryKey)을 쓰므로 대시보드를 열어도 요청이 늘지 않는다. 응답이 올 때마다 두 곳의 1분 타이머가 함께 다시 맞춰지고, 겹친 요청은 하나로 합쳐진다. 정상인지는 카드와 같은 `summarizeSystemStatus`로 판단한다. 응답을 못 받으면 칩만 "상태를 읽지 못함"이 되고 화면은 막지 않는다. 시간 단어("13분")는 칩과 카드가 같은 말을 쓰도록 공통 사전의 `duration`에 있다.

**수집기가 보낸 제목과 기사 시각은 받는 자리에서 고친다.** 순위(`liveTrends/model/readableRanking.ts`), 기사 묶음(`issueTimeline/model/readableGraph.ts`), 이슈 지도·보관함(`issueMap/model/readableMap.ts`)을 받자마자 제목 끝의 알려진 매체 이름과 풀리지 않은 부호(`hellip;quot;`, `&#39;`)를 정리하고, 한국 시각을 세계 표준시로 적어 온 기사 시각을 바로잡는다. 화면마다 따로 고치지 않는다. 라벨링·뉴스 평가의 제목은 다른 경로로 오고, 평가하는 사람이 원래 제목을 봐야 할 수 있어 건드리지 않는다.

**트렌드 이슈는 어느 화면에서든 같은 모양이다.** Live Trends 순위, 대시보드, 검색 화면 옆 목록, Trend Monitor는 제목을 `trendHeadline`(끝에 붙은 매체 이름을 뗌)으로, 핵심 낱말을 `TrendKeywordChips`로 보여 주고, 누르면 `/live-trends/:issueId`로 간다. 몇 개만 짧게 보여 줄 때는 `TrendShortList`를 쓴다. 낱말에서 서술어 조각·날짜·매체 이름·부호 찌꺼기를 거르는 규칙은 이슈 지도와 함께 `src/lib/keywords.ts` 한 곳에 있다.

**이슈 지도는 하루치만 들어 있다.** 서버의 `/api/issue-map`은 기간을 받지 않고 살아 있는 이슈 1,600개(한 번에 500개까지)만 준다. 그래서 그림 위의 시간 막대로 시간대별·날짜별로 토막 내 보고(`model/timeBlocks.ts`, 지도가 이틀에 걸칠 때만 날짜별 단추가 나온다), 지난 날은 페이지 맨 아래 "지난 날짜" 카드(`components/PastDays.tsx`)의 달력(`components/ArchiveCalendar.tsx`, 해·달을 ‹ ›로 넘기거나 가운데 이름을 눌러 열두 달에서 고른다. 누를 수 있는 날은 보관함이 시작된 `ARCHIVE_SINCE`(9/7)부터 어제까지. 시간 막대의 "지난 날 달력" 링크가 이 카드로 내려온다)에서 골라 보관함에서 꺼내 본다(`model/archiveDays.ts` — 보관함도 기간을 못 받아 고른 날의 자리를 짚어 가며 찾는다). 지난 하루·한 주·한 달의 지도는 맨 위의 기간 고르기(`components/MapPeriodBar.tsx`, 지금·일간·주간·월간, ‹ ›로 넘기고 날짜 칸으로 그날로 바로 간다)에서 고르고, 서버가 보관함의 기록으로 고를 때마다 그려 준다(`GET /api/issue-map?from=&to=`, 하루면 둘이 같은 날, `hooks/useIssueMapPeriod.ts`). 달력에서 고른 날과 보고 있는 달도 달력 아래 단추로 그 지도를 위에서 연다. 고른 기간은 화면이 따로 기억하지 않고 주소에 둔다(`?day=2026-10-11`, `?week=2026-10-04`(그 주의 첫날), `?month=2026-10`, `model/mapPeriod.ts`의 `periodSearch`·`periodFromSearch`). 그래서 새로고침해도 보던 지도가 그대로이고, 주소를 보내면 같은 날의 지도가 열리며, 브라우저의 뒤로 가기가 앞서 보던 기간으로 돌아간다. 달력에 없는 날이나 보관함 밖의 기간이 적혀 있으면 서버에 묻지 않고 지금의 지도를 보여 준다. **지도에서 고른 것도 주소에 둔다**(2026-11-10, `hooks/useMapState.ts`): 보기 방식 `view`, 시간 토막 `unit`·`block`, 펼친 묶음 `group`(그 안의 이슈 키), 고른 이슈 `issue`, 묶어서 보기에서 들어간 묶음 `zoom`, 펼친 스토리라인 `storyline`. 링크를 보내면 같은 자리가 열린다. 고칠 때는 방문 기록을 늘리지 않고 지금 칸을 고친다(점 하나 누를 때마다 기록이 쌓이면 뒤로 가기로 지도를 떠날 수 없다). 기간을 바꾸면 이 값들은 지운다. 이 탭에서 마지막으로 본 지도의 주소는 sessionStorage에 남겨, 메뉴나 홈에서 주소 없이 지도를 열면 그 자리로 돌아간다(주소가 적힌 링크는 적힌 대로 연다). **돌아가는 것은 열 때 한 번뿐이다**(`routes/IssueMapPage.tsx`의 `IssueMapRoute`). 옮긴 뒤 주소가 차면 기억을 버린다. 버리지 않으면 "전체 그림으로"를 눌러 주소가 다시 비었을 때 또 옮겨 펼쳤던 묶음이 다시 펼쳐진다(2026-11-15 팀 버그 제보). 스토리라인만 적힌 주소는 그 스토리라인으로 옮겨 가고, 고른 이슈도 함께 적혀 있으면 지도에 머문다. 지도에 없는 이슈·묶음이 적혀 있으면 그냥 맨 위 그림을 보여 준다. 휴대폰에서는 점 대신 그림 아래 목록(묶음·짝·이슈)과 이슈 카드의 이어진 이슈로 같은 탐색을 한다. 하루는 10~20초, 한 달은 2분쯤 걸려 4분까지 기다리고, 받은 것은 30분 동안 다시 묻지 않는다. 서버는 하루를 세계 표준시로 끊어서 한국에서는 그날 오전 9시부터 다음 날 오전 9시까지다. 하루의 지도에는 실제로 담은 때를 요약에 적고(`model/coveredTimes.ts`), 시간 막대로 나누지 않는다(그날 관측된 이슈의 대부분이 그 전부터 있던 것이다). 이 지도는 실시간 지도와 읽는 법이 다르다. 순서와 점 크기가 관심도가 아니라 그 기간에 관측된 횟수라서, 화면은 "관측 N회"라고 적고 그 사정을 요약 카드에 접지 않고 적는다(`context/periodMap.context.ts`). 받은 응답에는 `popularity_score`·`semantics` 같은 값이 없어 `model/readableMap.ts`의 `readablePeriodMap`이 채운다(`docs/backend-requests.md` 19번).

**응답 스키마는 아직 고정 전이다.** 백엔드가 활발히 바뀌는 중이라 필드가 추가·변경될 수 있다. 테스트 픽스처(`src/test/fixtures.ts`)는 필요한 필드만 지정하고 나머지는 기본값으로 채우도록 만들어 두었다.

**News Evaluator의 판단 유보 규칙은 백엔드와 두 곳에 있다.** 제목만 보고 매긴 편향·논리와 그걸 포함한 정보가치를 가리는 규칙이 `ssal/services/evaluation_display.py`(Jinja 화면용)에 있고, API는 원래 점수를 그대로 돌려주므로 `src/pages/newsEvaluator/model/evaluationDisplay.ts`에 같은 규칙을 옮겨 두었다. 한쪽을 바꾸면 다른 쪽도 같이 고쳐야 한다. 테스트 사례는 `tests/test_evaluation_display.py`에서 옮겼다.

**Project History의 한국어 본문은 백엔드 템플릿의 복사본이다.** `ssal/templates/project_history.html`(백엔드 브랜치 `agent/sync-ssal-backend`, 커밋 `7b0f8f3`)의 글을 `src/pages/projectHistory/model/projectHistory.ko.ts`에 그대로 옮겼고, 영어·일본어판(`projectHistory.en.ts`, `projectHistory.ja.ts`)은 그 번역이다. 백엔드 쪽 글이 바뀌면 세 파일을 같이 고친다. 날짜와 단계 번호가 세 언어에서 같은지는 테스트가 확인한다. 한국어를 고른 화면이 영어와 섞이지 않게, 원본에 영어로 적힌 작은 라벨(Core Idea 등)만 한국어로 옮겼다. 일본어판은 원문에 영어로 섞인 기술 용어와 태그까지 일본어로 옮겼다(Flask, Docker 같은 고유 이름만 그대로).

**Live Trends의 평가(분위기·편향·논리·근거·신뢰도)는 검증되기 전까지 라벨도 숫자도 보여 주지 않는다.** 서버가 `issue_opinion`, `issue_quality`의 라벨과 점수를 보내지만 모두 실제 결과와 대조하기 전의 추정이고(`reliability.validation_status: unvalidated_issue_projection`), `decision_policy`로 스스로 판단을 보류(abstain)한 이슈도 많다(2026-09-13 확인 때 10개 중 10개). 검증 안 된 라벨이나 숫자는 딱지를 붙여도 "믿을 만하다/치우쳤다"로 읽히므로, 화면은 상태(판단 보류 / 아직 확인 안 됨)와 서버가 적은 이유만 보여 주고 점수는 순위에도 쓰지 않는다. 서버가 `validation_status`를 `validated…`로 보낼 때만 라벨을 보여 주며, 그때도 숫자는 쓰지 않는다. 보도 범위(기사 수)는 판단이 아니라 센 값이라 그대로 보여 준다. 판단 기준은 `src/pages/liveTrends/model/assessmentStatus.ts`에 있다. **아직 확인되지 않은 까닭은 넷으로 나눠 적는다**(2026-11-10, `pendingCauses`): 본문 부족(본문을 읽은 기사가 절반이 안 됨, 본문을 받았는지 모를 때만 자료의 갖춤 `completeness`로 봄), 비교 자료 부족(출처 하나뿐·출처를 알기 어려움·옮겨 실은 기사가 많음·주장에 견줄 근거가 모자람·확인 자료 0건 가운데 해당하는 것을 하나하나 다른 말로), 판단 흔들림(점수 범위가 넓음·평가 방법끼리 다름·보도 입장이 갈림), 검증 결과 미확보(검증 전이면 늘). 접힌 한 줄에 까닭의 이름을, 펼치면 풀이와 수(본문을 읽은 기사, 출처, 확인 자료)를 적는다. 그래서 순위 응답에서 본문 자체는 버리고 글자 수(`body_chars`)만 남기고, `evaluation_data_quality`와 `verification_material_count`를 더 남긴다(`model/readableRanking.ts`).

**트렌드 이슈 화면은 사건 → 근거 기사 → 숫자 순서다**(2026-11-10, `components/TrendIssueDetail.tsx`, `model/eventSummary.ts`). 맨 위에 무슨 일인가(가장 먼저 나온 기사)와 새로 나온 내용(앞서 나온 제목에 없던 낱말이 처음 나온 뒤이은 기사, 최근 것부터 세 건, 그 낱말과 함께)을 적고 근거 기사 목록으로 내려가는 링크를 둔다. 줄마다 기사 제목을 그 기사로 잇는다. 서버의 요약은 기사·출처 수를 세는 글이라 맨 아래 "숫자로 본 이슈"로 옮겼다. 기사 본문 앞부분은 사진 설명·메뉴·다른 기사가 섞여 와 옮겨 적지 않는다. 이을 기사가 없으면 설명하지 않는다. 검증된 값이 오기 시작하거나 사이트를 외부에 공개할지 정할 때 이 결정을 다시 본다.

**이슈 지도는 "묶어서 보기"로도 그린다(`model/zoomMap.ts`, `components/ZoomMap.tsx`).** 하루치 이슈만 6천 개, 두 주면 5만 개라(팀이 잰 수) 다 그릴 수 없다. 받은 이슈를 사람·기관(없으면 주제) → 스토리라인 → 이슈의 세 단으로 묶고, 정해 둔 점 수(`ZOOM_BUDGET`, 60개)를 무게에 비례해 나눠 준다(의석 배분의 동트 방식). 무게는 관심도에 최근 가중치(하루 지나면 반, `ZOOM_HALF_LIFE_MS`)를 곱한 것이다. 그래서 전체에서 차지하는 몫이 큰 묶음일수록 자세히 펼쳐지고, 기간이 넓어져 다른 이슈가 많아지면 같은 묶음도 덜 펼쳐지며, 지난 날의 것부터 접힌다. 자리를 못 받은 자잘한 것은 "외 N건" 점 하나로 접고, 어디에도 묶이지 않은 이슈는 "그 밖의 이슈"(여러 날의 지도에서는 날짜별)로 모은다. 묶음 이름은 서버가 종류를 붙여 준 이름(`top_entities`, 스토리라인은 `common_entities`)에서 고르고, 받은 이슈 셋 이상(스토리라인은 둘 이상)에 나와야 묶음이 된다. 역할(대통령)·나라는 묶음 이름으로 쓰지 않는다. **연결은 버리지 않는다.** 점 하나가 이슈 여럿을 품으면 그 안의 연결은 "안에 숨은 연결"로 세고, 묶음끼리의 연결은 선 하나로 합쳐 몇 개인지 적는다. 받은 연결은 둘 중 한 곳에 꼭 한 번 들어가고(테스트가 본다), 그림 위의 문장이 그 수를 적는다. 그림은 원 안에 원을 담는 모양이다(`model/zoomLayout.ts`, d3-hierarchy의 pack). 묶음은 큰 원이고 그 안에 이슈마다 작은 점을 찍어(60개까지) "이 원 안에 이슈가 들어 있다"가 보이게 하고, 원 안에 이름과 이슈 수를 적는다. 따로 보이는 이슈는 이슈마다 색이 다른 작은 점이고, 묶음 안으로 들어가 이슈 몇 개만 크게 남으면 원 안에 제목을 줄바꿈해 적는다. 그림 위에 읽는 법(큰 원·작은 점·선이 무엇인지)을 작은 그림과 함께 두고, 가리키거나 키보드로 고른 것은 그것에 닿은 선을 짙게 하고 그림 밑 칸에 무엇인지 적는다("알고 보면 보이는데 모르고 보면 뭐가 뭔지 모르겠다"는 말을 듣고 바꿨다). 묶음 원을 누르면 그 안으로 들어가 같은 점 수로 다시 펼친다(맨 위의 경로로 돌아온다, Esc). 지난 하루·한 주·한 달의 지도는 묶어서 보기로 열고, 지금의 지도는 예전 그림(이어진 것만 보기)으로 연다. 카드 위의 단추로 바꾼다. 지금은 서버가 주는 이슈(지도 160개)만 묶는다. 기간 전체를 묶으려면 서버의 요약이 필요하다(`docs/backend-requests.md` 24번).

**두 그림 모두 "점·선을 다 보여 주기"보다 "읽히기"를 앞에 둔다(2026-11-03, 진이: "좀 난잡하다").** 묶어서 보기(`model/zoomLayout.ts`)는 펼친 묶음의 이슈를 그 묶음의 원 안에 그리고(나머지는 그 원 안에 "+N"), 선은 가리킨 것에 닿은 것만 그리며(나머지 점은 흐리게), "그 밖의 이슈"(어디에도 묶이지 않은 이슈)와 자리를 못 받은 "그 밖의 것들"은 그림 밑의 단추로 뺀다. 그 밖의 이슈는 다른 묶음이 있으면 점 하나만 받는다(`zoomMap.ts`의 `capsOf`). 선과 점 수는 그대로 세어 그림 밑에 적는다. 이어진 것만 보기(`model/mapGraph.ts`)는 셋 이상 이어진 덩어리만 그림에 두고 큰 덩어리에 큰 칸을 주며(점이 많으면 점도 작게), 둘만 이어진 짝은 그림 밑에 두 제목을 나란히 적은 목록으로 둔다. 색은 뜻이 하나다: 점은 이슈(노랑), 선은 같은 인물(보라)·같은 맥락(회색).

**관계 의견도 실제 데이터에 남는다.** Issue Map의 "Check a link"는 `POST /api/issue-relation-feedback`으로 서버에 기록한다. "취소"도 지우는 것이 아니라 `withdrawn`으로 덮어쓰고 이력 테이블에 한 줄 더 남는다. 저장하려면 같은 API의 `GET`이 준 `X-CSRF-Token`이 필요하고, 서버 세션이 바뀌면 403이 온다. 화면은 그때 새 토큰을 받아 두고 다시 누르라고 안내한다. 실제 서버는 `SSAL_AUTH_USER_HEADER`로 basicauth 로그인 이름에 의견을 묶는다(쿠키 없이 조회해서 확인했다). 팀이 계정 하나를 같이 쓰므로 모든 사람의 의견이 한 이름으로 합쳐진다. 계정을 사람마다 나눌지는 `docs/backend-requests.md` 12번에서 묻고 있다.

**첫 로딩에는 화면 코드가 들어 있지 않다.** 빌드 결과에서 처음 받는 파일은 381KB(gzip 122KB)이고, 화면별 파일은 그 화면을 열 때 받는다(가장 큰 것이 Labeling 65KB). 한 덩어리로 묶여 있을 때는 697KB(gzip 211KB)였다.

## 기술 스택

React 19 · TypeScript 6 · Vite 8 · React Router 7 · TanStack Query 5 · Tailwind CSS 4 · Base UI(shadcn) · Vitest 5 + Testing Library

## 참고 문서

- `docs/frontend-summary.md` — 지금까지 프런트엔드에서 한 일을 쉽게 정리한 한 장짜리 요약
- `docs/backend-requests.md` — 백엔드 쪽에 부탁할 것과 지금 막혀 있는 것. 배포 브랜치 얘기도 여기 있다
- `docs/pr-archive.md` — 초기에 올렸던 PR #1~#10 원문. 지금은 `feat/frontend` 한 브랜치에서만
  작업하므로 그 PR들은 병합 경로가 아니지만, 본문에 적어 둔 판단 근거를 남겨 두었다
- 저장소 루트 `README.md` — 프로젝트 전체와 백엔드 실행법
- `handoffs/` — 이 앱의 이전 작업 인계서
- `UI_HANDOFF.md` — 이전 Jinja UI 기준. React 앱에는 그대로 적용되지 않지만 백엔드 구조 파악에 도움이 된다
