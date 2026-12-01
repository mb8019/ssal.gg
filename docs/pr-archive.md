# PR 보관본 (#1 ~ #10)

`Uree1229/SSAL.gg`에 열어 두었던 프런트엔드 PR 10건의 원문이다.

친구가 "일일이 PR 올리지 말고 분기점 만들어서 쭉 작업하라"고 해서 이후로는 `feat/frontend`
한 브랜치에서만 작업하고 있다. 그래서 이 PR들은 더 이상 병합 경로가 아니지만, 본문에
적어 둔 판단 근거는 코드나 커밋 메시지에 다 남지 않는다. 닫히거나 지워져도 읽을 수
있도록 여기에 그대로 옮겨 둔다.

**10건 모두 커밋이 이미 `feat/frontend`에 들어가 있다.** 아래 각 항목에서 확인한
내용이며, 닫아도 사라지는 작업은 없다.


보관 시점: 2026-09-08 13:45 +0900  

보관 시점 `feat/frontend` HEAD: `46d8f28`


## 목록

| PR | 제목 | 브랜치 | 커밋이 feat/frontend에 있나 |
|---|---|---|---|
| [#1](https://github.com/Uree1229/SSAL.gg/pull/1) | Training/Management에서 스냅샷 클릭 시 Labeling 이동 복구 | `fix/snapshot-navigation` | 예 |
| [#2](https://github.com/Uree1229/SSAL.gg/pull/2) | 앱 셸 내비게이션 다듬기 (로고 목적지, 메뉴 스크롤, Collapsible 동기화) | `chore/frontend-polish` | 예 |
| [#3](https://github.com/Uree1229/SSAL.gg/pull/3) | Search 페이지 추가 (답변·근거 출처·평가·추천 질문) | `feat/search-page` | 예 |
| [#4](https://github.com/Uree1229/SSAL.gg/pull/4) | Live Trends 페이지 추가 + Search 오른쪽 트렌드 레일 | `feat/live-trends` | 예 |
| [#5](https://github.com/Uree1229/SSAL.gg/pull/5) | Dashboard 채우기 (진입점 + 라벨링·학습·트렌드 요약) | `feat/dashboard` | 예 |
| [#6](https://github.com/Uree1229/SSAL.gg/pull/6) | 헤더에 로그인·회원가입 추가 (인증 백엔드 없음, 자리표시자) | `feat/auth-header` | 예 |
| [#7](https://github.com/Uree1229/SSAL.gg/pull/7) | mutation 성공과 refresh 실패 분리 (인계서 1순위) | `fix/mutation-refresh-split` | 예 |
| [#8](https://github.com/Uree1229/SSAL.gg/pull/8) | 프런트엔드 테스트 환경 구축 (Vitest, 29개) | `chore/frontend-tests` | 예 |
| [#9](https://github.com/Uree1229/SSAL.gg/pull/9) | ReviewWorkspace 링크 버튼 콘솔 에러 제거 | `fix/anchor-button-semantics` | 예 |
| [#10](https://github.com/Uree1229/SSAL.gg/pull/10) | dev 프록시에 Basic 인증 지원 추가 | `feat/proxy-basic-auth` | 예 |

---


## #1 — Training/Management에서 스냅샷 클릭 시 Labeling 이동 복구

- 브랜치: `fix/snapshot-navigation` → `frontend`
- 만든 날: 2026-09-05
- 주소: https://github.com/Uree1229/SSAL.gg/pull/1
- 커밋:
  - `936561c5` Restore snapshot navigation from Training and Management — feat/frontend에 있음

### 본문

## 문제

`useOpenSnapshot`의 화면 이동 로직이 전부 주석 처리되어 있었습니다 (`dd5fbd9 LABELING_PATH 주석처리`).

그래서 Training의 `Review` 버튼이나 Management의 `Open snapshot`을 눌러도 선택 상태만 바뀌고 Labeling 화면으로 넘어가지 않았습니다.

## 변경 내용

호출 위치에 따라 두 갈래로 나눠 복구했습니다.

**같은 라우트 (Labeling 안의 Recent Snapshots 표)**

`navigate("#review-workspace")` 대신 `scrollIntoView()`를 직접 호출합니다. 해시가 이미 `#review-workspace`면 location이 바뀌지 않아 두 번째 클릭부터 스크롤이 안 되던 문제를 피하기 위해서입니다. 인계서의 "우선순위 중간: 반복 Snapshot 선택 시 스크롤" 항목에 적힌 권장 방식입니다.

**다른 라우트 (Training, Management)**

기존대로 해시를 붙여 이동시키고, `AppLayout`의 `useHashScroll`이 대상 element가 mount될 때까지 기다렸다가 스크롤하도록 둡니다.

대상 element를 못 찾은 경우에는 그냥 종료하지 않고 해시 경로로 흘려보내, `useHashScroll`의 재시도 루프가 처리할 기회를 남겨뒀습니다.

## 범위

- 변경 파일: `frontend/src/pages/newsLabeling/hooks/useOpenSnapshot.ts` 1개 (+16 / -7)
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |
| 같은 라우트 스크롤 | 확인 (scrollY 1530 → 349, `scroll-mt-20` 반영된 값) |
| 다른 라우트 경로/해시/기사 선택 | 확인 |
| 다른 라우트 스크롤 | **미확인** |

마지막 항목은 테스트에 쓴 브라우저가 숨김 상태여서 `requestAnimationFrame`이 멈추는 바람에 관측하지 못했습니다 (`document.hidden = true`, 1초간 프레임 0회). `useHashScroll`이 rAF에 의존하는 구조라 그렇고, 코드 문제로 보이지는 않습니다. 머지 전에 실제 브라우저에서 한 번 봐주시면 좋겠습니다.

## 참고

인계서의 아래 항목들은 이 PR 범위 밖입니다.

- 우선순위 높음: 임의 Snapshot ID 단건 조회 (목록 밖 ID는 현재 `useLabelingData`가 명확한 오류 메시지를 표시하는 상태로 동작합니다)
- 우선순위 중간: `useHashScroll`의 120 프레임 대기 방식

동작 확인용으로 배포 서버에 gold 라벨 1건과 audit 기록 1건이 남아 있습니다 (메모: `navigation fix test`). 필요하면 정리하겠습니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #2 — 앱 셸 내비게이션 다듬기 (로고 목적지, 메뉴 스크롤, Collapsible 동기화)

- 브랜치: `chore/frontend-polish` → `frontend`
- 만든 날: 2026-09-05
- 주소: https://github.com/Uree1229/SSAL.gg/pull/2
- 커밋:
  - `fc1b0101` Polish app shell navigation — feat/frontend에 있음

### 본문

인계서(`handoffs/HANDOFF_20260821022813.md`) §9의 미해결 항목 중, 제품 결정이 필요 없는 것 3가지를 정리했습니다.

## 1. 로고 목적지 통일

데스크톱 사이드바 로고는 `/`, 모바일 Sheet 로고는 `/news-labeling`으로 서로 달랐습니다. 같은 로고가 화면 크기에 따라 다른 곳으로 이동하던 상태입니다. 둘 다 `/`(Dashboard)로 맞췄습니다.

- `AppHeader.tsx`

## 2. 메뉴 세로 overflow 대응

사이드바와 모바일 Sheet 모두 메뉴 영역에 `overflow-y-auto`가 없어서, 메뉴 그룹이 늘어나면 하단 메뉴와 사이드바 푸터가 화면 밖으로 밀려났습니다.

두 컨테이너를 `min-h-0 flex-1 overflow-y-auto`로 바꿔 푸터는 고정되고 메뉴 영역만 스크롤되도록 했습니다. `SheetContent`가 이미 `flex flex-col` + `h-full`이라 별도 구조 변경 없이 적용됩니다.

- `AppSidebar.tsx`, `AppHeader.tsx`

## 3. Collapsible 라우트 동기화

`NavigationGroupItem`의 open 상태가 최초 mount 시점의 pathname으로만 결정돼서, 컴포넌트가 유지된 채 외부 동작으로 그룹 내부 경로로 이동하면 그룹이 접힌 채로 남았습니다.

`groupActive`가 바뀌는 순간에만 open을 조정하도록 바꿨습니다. 인계서가 요구한 "사용자 수동 collapse는 보존하면서 route 진입 시 펼침을 보장"을 만족합니다.

`useEffect` + `setState`로 먼저 작성했으나 `react-hooks/set-state-in-effect` 규칙에 걸려(연쇄 렌더 유발) 렌더 중 state 조정 방식으로 변경했습니다.

- `NavigationGroupItem.tsx`

## 범위

- 변경 파일 3개, +12 / -3
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음
- 내비게이션 정의(`config/navigation.ts`)는 건드리지 않았습니다

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

브라우저 실측 (데스크톱 1024x700 / 모바일 800x450 양쪽):

| 항목 | 결과 |
|---|---|
| 로고 목적지 | 양쪽 모두 `/` |
| 긴 메뉴 스크롤 | clientHeight 595 / scrollHeight 2388, 실제 스크롤 동작 확인 |
| 사이드바 푸터 | 긴 메뉴에서도 화면 안에 유지 |
| 그룹 외부 → 내부 진입 | 자동 펼침 확인 |
| 그룹 내부에서 수동 접기 | 접힌 상태 유지 확인 |
| 기존 화면 회귀 | 없음 |

## 참고

- `origin/frontend`에서 분기해 #1과 독립적입니다. 파일이 겹치지 않아 머지 순서는 상관없습니다.
- lint에 `useOpenSnapshot.ts`의 `react-hooks/exhaustive-deps` 경고 1건이 남아 있는데, 이 브랜치 기준인 `frontend`의 기존 상태에서 온 것이며 #1이 머지되면 사라집니다.

인계서의 아래 항목은 제품 결정이 필요해 이 PR에 넣지 않았습니다.

- 기존 백엔드 메뉴(`Search`, `Live Trends`, `Trend Monitor`, `Sources`)가 React 라우트 없이 404로 연결되는 문제 — 메뉴에서 숨길지 React로 이관할지 결정 필요
- Dashboard 화면 내용

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #3 — Search 페이지 추가 (답변·근거 출처·평가·추천 질문)

- 브랜치: `feat/search-page` → `frontend`
- 만든 날: 2026-09-05
- 주소: https://github.com/Uree1229/SSAL.gg/pull/3
- 커밋:
  - `337694d6` Add Search route backed by the existing search API — feat/frontend에 있음
  - `9b71af1d` Show confidence, related terms and sources on the Search page — feat/frontend에 있음
  - `1ef43532` Add answer feedback and query suggestions to Search — feat/frontend에 있음

### 본문

사이드바에는 `Search` 메뉴가 있는데 `App.tsx`에 대응하는 라우트가 없어서 404로 떨어지고 있었습니다. Search 페이지를 만들고 라우트를 연결했습니다.

## 백엔드 변경은 없습니다

`POST /api/search`와 `POST /api/feedback`이 이미 필요한 것을 전부 제공합니다. 이번 PR은 검색 응답의 필드를 남김없이 화면에 씁니다.

| 필드 | 화면에서 쓰임 |
|---|---|
| `answer` | 답변 본문 |
| `confidence` | 신뢰도 배지 + 근거 문구 |
| `freshness` | 최신성 배지 |
| `served_from_cache` | 캐시 배지 |
| `related_terms[]` | 해석된 게임 용어 카드 |
| `sources[]` | 근거 출처 카드 |
| `score_reasons[]` | 출처별 랭킹 이유 (접기) |
| `suggested_queries[]` | 후속 질문 칩 |
| `feedback_summary`, `result_id` | 평가 집계 + 평가 전송 |

## 구조

인계서 규칙 7~9번(책임 분리 유지)에 맞춰 newsLabeling과 같은 feature-folder 구성을 따랐습니다.

```text
frontend/src/pages/search/
├─ api/
│  ├─ search.api.ts            POST /api/search, /api/feedback
│  └─ search.queryKeys.ts
├─ model/
│  └─ search.types.ts          API 응답 타입
├─ hooks/
│  └─ useSearchData.ts         쿼리 + 평가 mutation 상태
├─ components/
│  ├─ SearchBar.tsx            입력 UI
│  ├─ AnswerCard.tsx           답변 + 배지 + 관련 용어 + 평가
│  ├─ SourceList.tsx           근거 출처 + 랭킹 이유
│  └─ QuerySuggestions.tsx     질문 칩 (빈 화면 / 후속 질문 공용)
└─ routes/
   └─ SearchPage.tsx           조합
```

`config/navigation.ts`는 이미 `/search` 항목을 갖고 있어 손대지 않았습니다.

## 설계 결정

**검색어를 URL에 둡니다.** `/search?q=...` 형태라 결과 링크를 공유할 수 있고, 새로고침에도 살아남고, 브라우저 뒤로/앞으로 가기가 정상 동작합니다. 질문 칩 선택도 같은 경로를 타서 칩으로 이동한 결과 역시 링크 가능하고 history에 남습니다. 기존 Jinja `/search?q=` 와도 동작이 일치합니다.

**POST지만 `useQuery`를 씁니다.** `/api/search`는 POST지만 의미상 조회입니다. `useMutation` 대신 `useQuery`를 쓰면 같은 검색어 재조회가 react-query 캐시에서 처리되어 서버 왕복이 줄고, 뒤로 가기 시 결과 복원도 자연스럽습니다.

**평가는 재조회하지 않고 응답을 캐시에 반영합니다.** `POST /api/feedback`이 갱신된 집계를 돌려주므로 그것을 `setQueryData`로 넣습니다. 저장은 성공했는데 재조회가 실패해 전체가 실패로 보이는 상황을 만들지 않으려는 것이고(인계서 "우선순위 높음: mutation 성공과 refresh 실패 분리"와 같은 취지), 카운터 두 개 때문에 검색을 다시 돌릴 이유도 없습니다.

**평가 상태를 해당 결과에 묶었습니다.** mutation 상태는 검색어가 바뀌어도 남기 때문에, 직전 답변에서 실패한 평가의 에러가 다음 답변 밑에 그대로 붙어 있었습니다. mutation의 `result_id`를 현재 결과와 비교해 일치할 때만 노출합니다. 덕분에 뒤로 가기로 그 답변에 돌아오면 그 답변의 평가 상태가 다시 보입니다.

**평가 실패는 검색 오류와 분리했습니다.** 평가가 실패해도 답변과 출처는 화면에 남고, 버튼 아래 인라인으로만 알립니다.

**`score_reasons`는 접어둡니다.** 출처 하나당 9줄 이상이라 그대로 펼치면 정작 출처가 묻힙니다. 기본 접힘 상태로 두고 개수(`Why this ranked (9)`)만 노출했습니다.

**원문 링크는 `<a>`입니다.** `Button`에 `render={<a .../>}`를 넘기면서 `nativeButton={false}`를 함께 지정했습니다. 이걸 빼면 Base UI가 버튼 시맨틱 손실을 매 렌더마다 콘솔 에러로 남깁니다.

## 결정이 필요한 항목: 빈 화면의 추천 질문

검색 전 화면에 보여줄 curated query 목록(`data/curated_queries.json`)은 현재 `search_service.get_sample_queries()`를 통해 **Jinja 서버 렌더링으로만** 제공되고 JSON API가 없습니다.

일단 그중 6개를 `SearchPage.tsx`에 상수로 넣고, 교체 지점임을 주석으로 표시해 두었습니다. `GET /api/sample-queries` 추가는 백엔드 변경이라 인계서 규칙 1번에 따라 진행하지 않았습니다. 엔드포인트를 추가할지, 상수로 유지할지 결정해 주세요.

## 범위

- 새 파일 9개 + `App.tsx` 2줄, 총 +505
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

브라우저 확인 (데스크톱 1024x700 / 모바일 375x812):

| 항목 | 결과 |
|---|---|
| `/search` 진입 | 404 해소, 사이드바 active 표시 정상 |
| 실제 검색 | 배포 백엔드에서 답변·용어·출처 수신 |
| 신뢰도/최신성/캐시 배지 | 정상 (예: `medium confidence · 0.63`) |
| 관련 용어 | 치확 → 치명타 확률 매핑 표시 |
| 근거 출처 카드 | 출처명, 유형, 인용, 날짜, score, 태그 표시 |
| 랭킹 이유 접기/펼치기 | 9개 항목 펼침·재접힘 정상 |
| 원문 링크 | `<a>`, `target=_blank`, `rel=noreferrer` |
| 빈 화면 추천 질문 | 칩 6개 렌더, 클릭 시 검색 실행 |
| 후속 질문 칩 | 응답의 `suggested_queries` 렌더, 클릭 시 검색 실행 |
| 평가 저장 | 배포 백엔드에 기록, 집계 0/0 → 1/0 즉시 반영, 로딩 없음 |
| 평가 실패 (강제 500) | 인라인 에러만, 답변·출처 유지, 검색 에러 화면으로 안 넘어감 |
| 평가 상태 격리 | 다른 검색으로 이동 시 이전 에러 사라짐, 뒤로 가기 시 복원 |
| URL 반영 / 딥링크 | `?q=...` 로 진입 시 바로 결과 |
| 뒤로 가기 / 앞으로 가기 | 빈 화면 복귀 / 캐시에서 즉시 복원 |
| 공백만 입력 | 제출 버튼 비활성 |
| 근거 0건 검색어 | 안내 문구 표시, 관련 용어 섹션 숨김, 화면 유지 |
| 콘솔 에러 | 0건 |
| 모바일 overflow | 빈 화면·결과 화면 모두 넘치는 요소 0개 |

`search.api.ts`의 에러 처리는 직접 호출해 4가지 응답으로 확인했습니다.

| 응답 | 던지는 메시지 |
|---|---|
| 500 + `{error: "..."}` | 서버가 준 메시지 |
| 502 + 비 JSON 본문 | `Request failed with status 502` |
| 400 + `{error: "query is required"}` | `query is required` |
| 네트워크 실패 | `Failed to fetch` |

## 미확인 1건

검색 실패 시 `ErrorState`가 렌더되는 화면은 확인하지 못했습니다. 테스트 브라우저가 숨김 상태(`document.hidden = true`)여서 react-query가 재시도를 일시정지시키는 바람에, 강제 500 응답이 error 상태까지 진행되지 않았습니다. API 계층은 위 표대로 동작하고 `ErrorState`는 Labeling 화면에서 이미 쓰이고 있으며, 같은 경로를 타는 평가 실패 쪽은 정상 표시되는 것을 확인했습니다. 그래도 머지 전에 실제 브라우저에서 한 번 봐주시면 좋겠습니다.

## 참고

`ReviewWorkspace.tsx`의 `Open source article` / `Open input URL` 버튼도 `render={<a .../>}`를 `nativeButton` 지정 없이 쓰고 있어 같은 콘솔 에러를 냅니다. 이 PR 범위 밖이라 건드리지 않았습니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #4 — Live Trends 페이지 추가 + Search 오른쪽 트렌드 레일

- 브랜치: `feat/live-trends` → `feat/search-page`
- 만든 날: 2026-09-05
- 주소: https://github.com/Uree1229/SSAL.gg/pull/4
- 커밋:
  - `101789bf` Add Live Trends page and a trending rail on Search — feat/frontend에 있음
  - `4c98d627` Give issue metrics their own space instead of one badge run — feat/frontend에 있음
  - `b494fe65` Poll Live Trends every 30 seconds instead of 10 — feat/frontend에 있음

### 본문

> ⚠️ 이 PR은 #3(`feat/search-page`) 위에 쌓여 있습니다. base가 `feat/search-page`라 diff에는 이 PR의 변경만 보입니다. #3이 머지되면 GitHub이 base를 `frontend`로 자동 변경합니다. **#3을 먼저 머지해 주세요.**

사이드바에 `Live Trends` 메뉴가 있는데 `App.tsx`에 라우트가 없어 404로 떨어지고 있었습니다. 페이지를 만들고, Search 화면에는 오른쪽 트렌드 레일을 추가했습니다.

## 백엔드 변경은 없습니다

`GET /api/trend-ranking?limit=10`이 이미 필요한 것을 전부 반환합니다.

| 필드 | 화면에서 쓰임 |
|---|---|
| `items[].representative_title` / `title` | 이슈 제목 |
| `items[].source_names[]` | 출처 매체 |
| `items[].popularity_score` | 관심도 점수 |
| `items[].item_count` / `news_item_count` / `community_item_count` | 기사 수와 뉴스·커뮤니티 비중 |
| `items[].issue_brief.summary` | 이슈 요약문 |
| `items[].issue_opinion.label` | 분위기 |
| `items[].issue_quality.{bias,logic,evidence_sufficiency}` | 편향·논리·근거 라벨 |
| `items[].sample_urls[]` | 원문 링크 (최대 3개) |
| `collection_runtime`, `last_run_at`, `next_run_at`, `interval_minutes`, `collection_running` | 수집기 상태 카드 |

## 구조

```text
frontend/src/pages/liveTrends/
├─ api/
│  ├─ liveTrends.api.ts        GET /api/trend-ranking
│  └─ liveTrends.queryKeys.ts
├─ model/
│  └─ liveTrends.types.ts
├─ hooks/
│  └─ useTrendRanking.ts       목록 + 폴링 여부
├─ components/
│  ├─ CollectionStatus.tsx     수집기 상태 카드
│  ├─ TrendIssueList.tsx       이슈 랭킹 카드
│  └─ TrendingRail.tsx         Search용 오른쪽 레일
└─ routes/
   └─ LiveTrendsPage.tsx
```

`config/navigation.ts`는 이미 `/live-trends` 항목을 갖고 있어 손대지 않았습니다.

## 설계 결정

**레일 클릭은 검색이 아니라 Live Trends로 보냅니다.** 검색 인덱스는 원신 전용(`DEFAULT_GAME = "genshin"`, curated query도 전부 원신)인데 트렌드 수집기는 네이버·다음 일반 뉴스를 모읍니다. 이슈 제목으로 검색을 걸면 근거를 못 찾는 답변만 나옵니다. 레일은 "이런 이슈가 뜨고 있다"만 알리고 상세는 Live Trends가 담당합니다.

**레일은 Search에만 둡니다.** `AppLayout`이 아니라 `SearchPage`가 렌더하므로 News Labeling 등 다른 화면 레이아웃에는 영향이 없습니다.

**폴링은 Live Trends만 합니다.** 기존 Jinja 화면과 같은 10초 주기입니다. 레일은 곁다리 정보라 폴링하지 않습니다. 두 화면이 같은 queryKey와 limit을 쓰므로 요청은 한 번만 나갑니다.

**트렌드 실패가 검색을 막지 않습니다.** 레일 안에 한 줄로만 알리고 답변과 근거 출처는 그대로 둡니다. 라우트별 장애 격리(인계서 규칙 9번)와 같은 취지입니다.

**레이아웃.** `xl` 이상에서 본문 옆 320px 고정폭 레일(sticky), 그 아래 폭에서는 본문 밑으로 쌓입니다.

## 이 작업에서 드러난 문제 (백엔드/배포)

배포 서버의 수집기가 **에러 없이 2,225번 실행되고도 결과가 0건**입니다.

```
attempt_count        : 2225
status               : succeeded
last_error           : ""
last_duration_seconds: 0.0
group_count          : 0
```

원인은 수집 대상 목록 파일이 없다는 것으로 보입니다.

- 수집기는 `TREND_SOURCES_PATH = DATA_DIR / "trend_sources.json"`를 읽습니다 (`ssal/config.py:82`)
- 이 파일은 저장소에 **커밋되어 있지 않고**, `.gitignore`에도 없습니다 (`git check-ignore` 확인)
- 배포 컨테이너의 `/app/data/`는 이미지 빌드 내용이고 볼륨은 `/app/data/generated`만 마운트되므로, 서버에도 없습니다

프런트엔드 범위 밖이라 손대지 않았습니다. 대신 수집기가 "그냥 대기 중"으로 보이지 않도록, 무오류·무수집 상태일 때 상태 카드가 그 사실과 확인할 지점을 표시합니다. `trend_sources.json`이 올라오면 화면은 그대로 두고 데이터만 채워집니다.

## 범위

- 새 파일 8개 + `App.tsx` 2줄 + `SearchPage.tsx` 레이아웃 변경, 총 +373 / -29
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

브라우저 확인 (1440x800 / 375x812):

| 항목 | 결과 |
|---|---|
| `/live-trends` 진입 | 404 해소, 사이드바 active 표시 정상 |
| 수집기 상태 카드 | 이슈 수, 상태, 최근/다음 실행 시각 표시 |
| 무오류·무수집 진단 문구 | 표시됨 (실행 2225회 안내) |
| 폴링 | 정확히 10초 간격으로 요청 (25초간 3회) |
| 레일 위치 | 1440px에서 본문 오른쪽, 폭 320px, sticky 동작 |
| 레일 링크 | 모든 항목이 `/live-trends` |
| 모바일 375x812 | 레일이 본문 아래로 쌓임, 넘치는 요소 0개 |
| 트렌드 실패 시 | 검색 답변·근거 출처 유지, 검색 에러 화면 안 뜸 |

수집 데이터가 0건이라 이슈 카드 렌더링은 가짜 응답으로 확인했습니다.

| 항목 | 결과 |
|---|---|
| 이슈 카드 2개 렌더 | 정상 |
| 배지 | `score 87.4`, `items 12`, `news 9`, `community 3`, `mood negative`, `bias mixed_framing`, `logic partial_support`, `evidence weak` |
| 이슈 요약문 | 표시됨 |
| 원문 링크 | 4개 중 3개만 노출 |
| `issue_quality`·`issue_brief`가 null이고 링크도 없는 이슈 | 오류 없이 렌더 |
| 수집 중 배지 | `Collecting` 표시 |
| 레일에 데이터 반영 | 순위·제목·출처·기사수 표시 |

## 미확인 1건

레일의 트렌드 실패 문구(`Trends are unavailable right now.`)가 실제로 렌더되는 화면은 확인하지 못했습니다. 테스트 브라우저가 숨김 상태(`document.hidden = true`)라 react-query가 폴링과 재시도를 멈추는 바람에 error 상태까지 진행되지 않았습니다. 검색 화면이 트렌드 실패에 영향받지 않는다는 점은 확인했습니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #5 — Dashboard 채우기 (진입점 + 라벨링·학습·트렌드 요약)

- 브랜치: `feat/dashboard` → `feat/live-trends`
- 만든 날: 2026-09-05
- 주소: https://github.com/Uree1229/SSAL.gg/pull/5
- 커밋:
  - `e2275c6f` Build the Dashboard out of the existing summary APIs — feat/frontend에 있음

### 본문

> ⚠️ 이 PR은 #4(`feat/live-trends`) 위에 쌓여 있습니다. 머지 순서는 **#3 → #4 → #5** 입니다. 앞 PR이 머지되면 GitHub이 base를 자동으로 다음 브랜치로 옮깁니다.

홈 화면(`/`)이 "Dashboard" 글자 한 줄만 렌더하고 있었습니다. 각 작업 화면으로 가는 진입점과 현재 상태 요약을 채웠습니다.

## 백엔드 변경은 없습니다

다른 화면이 이미 호출하는 엔드포인트만 씁니다.

| 카드 | 사용 API | 표시 |
|---|---|---|
| SSAL.GG | 없음 | Search / Labeling / Training / Live Trends 진입점 |
| News Labeling | `GET /api/news-label-dashboard` | Articles, Labeled, Unlabeled, Review queue, Ready, Gold locked |
| Training | `GET /api/news-label-training-status` | Ready rows, All rows, Review rows, Baseline 학습 여부 |
| Live Trends | `GET /api/trend-ranking` | Issues, Collector 상태, 수집 주기 |

## 구조

```text
frontend/src/pages/dashboard/
├─ DashboardPage.tsx          조합
└─ components/
   ├─ QuickLinks.tsx          진입점 카드
   ├─ SummaryCard.tsx         로딩·오류·본문·이동 링크 공용 껍데기
   ├─ LabelingSummary.tsx     라벨링 지표
   ├─ TrainingSummary.tsx     데이터셋·모델 상태
   └─ TrendsSummary.tsx       트렌드 수집 상태
```

`DashboardPage.tsx`의 기존 위치와 작성자 주석은 그대로 두었습니다.

## 설계 결정

**섹션마다 자기 쿼리를 갖습니다.** 대시보드용 통합 훅을 만들지 않았습니다. 한 엔드포인트가 죽으면 그 카드 안에만 한 줄이 표시되고 나머지 카드는 그대로 남습니다. News Labeling 라우트들이 지키는 장애 격리 규칙(인계서 규칙 9번)과 같은 취지이고, "여러 화면의 API 상태를 하나의 훅에 합치지 말 것"(규칙 7번)에도 어긋나지 않습니다.

**기존 queryKey를 재사용합니다.** `newsLabelingQueryKeys.dashboard`, `newsLabelingQueryKeys.trainingStatus`, Live Trends의 ranking 키를 그대로 씁니다. 대시보드를 거쳐 해당 화면으로 들어가면 캐시에서 바로 그려집니다.

**대시보드는 폴링하지 않습니다.** 트렌드 요약도 `poll: false`입니다. 주기 갱신은 Live Trends 화면이 담당합니다.

**지표 타일은 `components/DataBlock.tsx`를 재사용합니다.** 새로 만들지 않았습니다.

## 범위

- 새 파일 5개 + `DashboardPage.tsx` 수정, 총 +232 / -2
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음
- 라우팅·내비게이션 정의 변경 없음 (`/`는 이미 등록되어 있음)

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

브라우저 확인 (1440x900 / 375x812):

| 항목 | 결과 |
|---|---|
| 실제 데이터 표시 | 배포 백엔드 값으로 채워짐 (Articles 1, Labeled 1, Gold locked 1, Ready rows 1, Baseline `Not trained`, Issues 0, Collector `succeeded`) |
| 링크 7개 | 모두 실제 라우트로 연결, 클릭 시 이동 확인 |
| 독립 쿼리 | 로드 시 `news-label-dashboard`, `news-label-training-status`, `trend-ranking` 3건이 각각 발생 |
| 콘솔 에러 | 깨끗한 로드 후 Dashboard → Search → Live Trends → Dashboard → Search 이동하며 0건 |
| 모바일 375x812 | 카드 4개 세로 정렬, 넘치는 요소 0개 |

## 미확인 1건

한 API만 실패시켰을 때 해당 카드에만 오류가 표시되는 화면은 확인하지 못했습니다. 테스트 브라우저가 숨김 상태(`document.hidden = true`)라 react-query가 재조회를 하지 않아 강제 실패를 태울 수 없었습니다. 다만 위 표대로 세 요약이 서로 다른 쿼리를 발생시키는 것은 확인했고, 오류 표시는 각 카드 내부(`SummaryCard`)에서만 이루어지므로 구조적으로는 한 카드가 다른 카드에 영향을 줄 수 없습니다.

## 이 작업에서 드러난 것

대시보드 링크로 News Labeling 라우트에 진입하면 사이드바 그룹이 접힌 채로 남아 해당 메뉴가 active로 표시되지 않습니다. #2(`chore/frontend-polish`)에서 이미 고친 Collapsible 라우트 동기화 문제이며, 이 브랜치는 #2를 포함하지 않습니다. #2가 머지되면 함께 해소됩니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #6 — 헤더에 로그인·회원가입 추가 (인증 백엔드 없음, 자리표시자)

- 브랜치: `feat/auth-header` → `chore/frontend-polish`
- 만든 날: 2026-09-05
- 주소: https://github.com/Uree1229/SSAL.gg/pull/6
- 커밋:
  - `80ca1ac7` Add header auth controls with placeholder sign-in — feat/frontend에 있음

### 본문

> ⚠️ 이 PR은 #2(`chore/frontend-polish`) 위에 쌓여 있습니다. 헤더 파일을 건드리는 PR이 #2뿐이라 충돌을 피하려고 그 위에 올렸습니다. #2가 머지되면 GitHub이 base를 `frontend`로 자동 변경합니다. **#3~#5와는 파일이 겹치지 않아 순서 무관합니다.**

> 🔎 **먼저 확인해 주세요.** 이 저장소에는 인증 백엔드가 없습니다. 로그인/회원가입 API도, 사용자 테이블도, 세션 처리도 없습니다. 이 PR은 **화면과 상태 흐름만** 만든 것이며, 실제 인증은 서버가 생겨야 붙습니다. 이 기능을 만들 계획이 없다면 브랜치째 폐기하시면 됩니다.

헤더 오른쪽에 로그인/회원가입을 넣고, 로그인 상태에서는 닉네임 드롭다운으로 바뀌도록 했습니다.

## 동작

| 상태 | 헤더 오른쪽 |
|---|---|
| 로그아웃 | `Log in` (외곽선) · `Sign up` (채움) |
| 로그인 | `닉네임 ▾` → `My page`(비활성) · `Log out` |

- `Log in` / `Sign up` 클릭 → 각각 모달
- 로그인 성공 → 모달 닫힘, 두 버튼 사라지고 닉네임 표시
- `Log out` → 두 버튼 복귀
- 새로고침해도 로그인 상태 유지

## 인증이 자리표시자인 이유

백엔드에 붙일 곳이 없습니다. 확인한 내용은 다음과 같습니다.

- `ssal/app.py`에 로그인/로그아웃/회원가입/세션 관련 라우트 없음
- `data/sql/news_labeling_schema.sql`에 사용자 테이블 없음
- 코드 전체에 `def login` / `class User` 류 없음

그래서 `AuthProvider`가 닉네임만 `localStorage`에 넣어 세션을 흉내냅니다. **비밀번호는 어디에도 저장하지 않습니다.** 서버가 준비되면 `logIn` / `signUp`을 API 호출로 바꾸고 저장소 코드를 걷어내면 되며, 헤더 쪽은 손댈 필요가 없습니다.

모달 설명문에도 "Accounts are not connected to a server yet"이라고 적어, 테스트하는 사람이 실제 계정으로 오해하지 않게 했습니다.

## 구조

```text
frontend/src/
├─ contexts/
│  ├─ auth.context.ts          타입 + context
│  └─ AuthProvider.tsx         상태 + localStorage 자리표시자
├─ hooks/
│  └─ useAuth.ts
├─ layouts/app/
│  ├─ AuthMenu.tsx             버튼 ↔ 닉네임 드롭다운 전환
│  ├─ LoginDialog.tsx
│  ├─ SignUpDialog.tsx
│  └─ AppHeader.tsx            (오른쪽 영역에 AuthMenu 배치)
└─ components/ui/
   └─ dialog.tsx               shadcn CLI로 추가
```

기존 `ThemeProvider` / `theme.context` / `useTheme` 구성을 그대로 따랐고, 헤더 책임은 인계서 규칙 5번대로 `layouts/app`에 두었습니다.

## 버튼 색

두 버튼은 서로 다른 variant를 쓰되 둘 다 테마 토큰을 읽으므로 배경에 맞춰 바뀝니다. 실제 계산값입니다.

| 테마 | 페이지 배경 | Log in | Sign up |
|---|---|---|---|
| 라이트 | `oklch(1 0 0)` | 배경 `1.0` + 테두리 `0.922`, 글자 `0.145` | 배경 `0.205`, 글자 `0.985` |
| 다크 | `oklch(0.145 0 0)` | 반투명 배경 + 테두리, 글자 `0.985` | 배경 `0.922`, 글자 `0.205` |

## dialog 컴포넌트

인계서 규칙 3번에 따라 직접 구현하지 않고 `npx shadcn add dialog`로 받았습니다.

다만 생성된 파일이 `cn`을 **npm 패키지 `"cn"`** 에서 import하도록 나왔습니다. 이 프로젝트는 `src/lib/utils.ts`에 자체 `cn`이 있고 다른 UI 컴포넌트(`sheet.tsx` 등)도 모두 `@/lib/utils`에서 가져옵니다. import 경로를 프로젝트 컨벤션에 맞추고, CLI가 함께 설치한 `cn` 패키지는 제거했습니다. **의존성 추가는 없습니다** (`package.json`, `package-lock.json` 변경 없음).

## 마이페이지

드롭다운에 항목은 두었지만 비활성입니다. 라우트가 생기면 `Link`로 바꾸면 됩니다.

## 범위

- 새 파일 7개 + `AppHeader.tsx`, `main.tsx` 수정, 총 +521 / -2
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음
- 라우팅·내비게이션 정의 변경 없음

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

브라우저 확인 (1280x800 / 375x812, 라이트·다크):

| 항목 | 결과 |
|---|---|
| 버튼 위치 | 1280px에서 오른쪽 끝 1253px, 375px에서 359px |
| 모바일 overflow | 넘치는 요소 0개 |
| 로그인 모달 | 열림, 필드 2개 (nickname, password) |
| 빈 값 제출 | "Enter your nickname." 표시, 모달 유지 |
| 비밀번호 누락 | "Enter your password." 표시 |
| 회원가입 모달 | 필드 4개 (nickname, email, password, confirm) |
| 8자 미만 비밀번호 | 거부 |
| 비밀번호 불일치 | 거부 |
| 로그인 성공 | 모달 닫힘, 두 버튼 사라짐, 닉네임 표시 |
| 드롭다운 | `My page`(비활성) + `Log out` |
| 로그아웃 | 두 버튼 복귀, localStorage 비워짐 |
| 새로고침 후 | 로그인 유지 |
| 버튼 색 | 위 표대로 라이트·다크 모두 배경과 대비 확보 |
| 콘솔 에러 | 전체 흐름 1회전 후 0건 |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #7 — mutation 성공과 refresh 실패 분리 (인계서 1순위)

- 브랜치: `fix/mutation-refresh-split` → `frontend`
- 만든 날: 2026-09-06
- 주소: https://github.com/Uree1229/SSAL.gg/pull/7
- 커밋:
  - `38aa617f` Separate action success from the refresh that follows it — feat/frontend에 있음

### 본문

인계서(`handoffs/HANDOFF_20260821022813.md`) §9의 **"우선순위 높음: mutation 성공과 refresh 실패 분리"** 항목을 처리했습니다.

> `frontend` 브랜치에서 바로 분기했고, 다른 열린 PR과 파일이 겹치지 않아 **순서 무관**하게 머지할 수 있습니다.

## 문제

세 훅 모두 mutation의 `onSuccess`에서 전체 재조회를 `await` 하고 있었습니다.

```ts
const refresh = async () => {
  await queryClient.invalidateQueries({ queryKey: newsLabelingQueryKeys.all });
};
const trainMutation = useMutation({ mutationFn: ..., onSuccess: refresh });
```

여기에 더해, 재조회로 발생한 조회 오류가 `requestError`에 그대로 합쳐져 화면의 에러 슬롯으로 갔습니다.

```ts
const requestError = exportMutation.error ?? trainMutation.error
  ?? trainingStatusQuery.error ?? disagreementQuery.error;
```

결과적으로 **서버 작업은 끝났는데 재조회만 실패하면** 화면에는 갱신되지 않은 값과 빨간 오류가 함께 남습니다. 사용자는 실패로 판단하고 Export나 Training을 다시 실행하게 됩니다. 인계서가 지적한 그대로입니다.

## 변경 내용

### 1. 응답을 먼저 캐시에 반영

각 action의 응답에 갱신된 데이터가 들어 있습니다. 재조회를 기다리지 않고 바로 반영합니다.

| action | 응답 | 반영 대상 |
|---|---|---|
| ingest / label | `snapshot` | dashboard의 `recent_snapshots` (없으면 앞에 추가) |
| export / train | `training_status` | `trainingStatus` 캐시 |
| saveRater | `rater` | `raters` 목록 (없으면 추가, `count`도 갱신) |

`counts`처럼 서버가 계산하는 값은 뒤따르는 background 재조회에서 맞춰집니다.

### 2. 재조회를 background로

`invalidateQueries`를 `onSuccess`에서 `await` 하지 않습니다. mutation은 자기 결과만으로 확정됩니다.

### 3. 두 종류의 실패를 분리

`invalidateQueries`는 재조회가 실패해도 **reject하지 않습니다.** 실패는 해당 query의 `error` 상태로만 드러나고, 그게 페이지 에러로 흘러가던 것이 오인의 실제 원인이었습니다.

`splitRequestError`가 action 성공 이후에 생긴 조회 오류를 **재조회 경고**로 돌리고, 그 외에는 기존대로 오류로 둡니다. 세 화면은 이 경고를 에러 배너와 별도의 안내로 표시합니다.

- 새 파일: `hooks/useActionRefresh.ts` (`useActionRefresh`, `splitRequestError`)

## 범위

- 파일 7개 (신규 1, 수정 6), +147 / -35
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음
- 라우팅·내비게이션 변경 없음
- 인계서 규칙 7~9번(라우트별 독립 상태) 유지 — 훅을 합치지 않고 공통 유틸만 추출

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

**`splitRequestError` 직접 호출** — 5개 분기 전부 확인:

| 입력 | `error` | `refreshError` |
|---|---|---|
| action 실패 | 저장 실패 | null |
| action 성공 + 조회 실패 | null | 재조회 실패 |
| action 전 조회 실패 | 최초 로딩 실패 | null |
| 둘 다 없음 | null | null |
| action·조회 모두 실패 | 저장 실패 (우선) | null |

**Training 실동작** — Train 성공 후 모든 재조회를 500으로 강제:

| 항목 | 결과 |
|---|---|
| READY ROWS | 1 → **42** (응답만으로 갱신) |
| ARTIFACTS | Not trained → **Ready** |
| 성공 메시지 | 표시됨 |
| 에러 배너 / 에러 화면 | 없음 |

**Management 실동작** — 저장 성공 후 재조회 500:

| 항목 | 결과 |
|---|---|
| 저장 성공 메시지 | 표시됨 |
| 새 rater가 목록에 | 반영됨 |
| 기존 rater | 유지됨 |
| 에러 화면 | 아님 |

세 라우트를 오가며 콘솔 에러 0건입니다.

## 미확인 1건

재조회 경고 문구 자체가 렌더되는 화면은 확인하지 못했습니다. 테스트 브라우저가 숨김 상태(`document.hidden = true`)라 react-query가 재시도를 일시정지시켜, 강제 500 응답이 query의 error 상태까지 도달하지 않았습니다(호출이 재시도 포함 4회가 아닌 2회에서 멈춤). 경고로 보낼지 오류로 보낼지 판단하는 로직은 위 5개 분기 테스트로 덮여 있고, 표시는 이미 쓰이고 있는 `InlineNotice` 한 줄 바인딩입니다. 머지 전에 실제 브라우저에서 한 번 봐주시면 좋겠습니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #8 — 프런트엔드 테스트 환경 구축 (Vitest, 29개)

- 브랜치: `chore/frontend-tests` → `frontend`
- 만든 날: 2026-09-06
- 주소: https://github.com/Uree1229/SSAL.gg/pull/8
- 커밋:
  - `c3e7040e` Set up frontend tests and cover the states a browser could not reach — feat/frontend에 있음
  - `17e74464` Ignore the coverage output directory — feat/frontend에 있음
  - `47f7d23e` Keep eslint out of the coverage output too — feat/frontend에 있음

### 본문

인계서 §9의 **"자동화 테스트 및 시각 QA"** 항목입니다. 프런트엔드에 테스트 러너가 아예 없었습니다.

> `frontend`에서 바로 분기했고 다른 열린 PR과 파일이 겹치지 않아 **순서 무관**하게 머지할 수 있습니다.

## 왜 필요했나

지금까지의 검증은 전부 **일회성 브라우저 확인**이었습니다. 회귀를 막아주는 장치가 없고, 확인하지 못한 상태도 남았습니다.

특히 **오류 화면을 볼 수가 없었습니다.** 실제 브라우저 탭이 숨겨져 있으면 react-query가 재시도를 일시정지해서, 강제로 500을 반환해도 query가 error 상태까지 도달하지 않습니다. jsdom에서는 재시도를 끄면 즉시 확정되므로 이 문제가 사라집니다.

## 구성

| 파일 | 역할 |
|---|---|
| `vite.config.ts` | `test` 설정 추가 (jsdom, globals, setupFiles). 별도 config를 두면 alias·플러그인을 중복해야 해서 기존 파일에 넣었습니다 |
| `src/test/setup.ts` | jest-dom matcher, jsdom에 없는 `matchMedia` 보충 |
| `src/test/renderWithQuery.tsx` | QueryClient + MemoryRouter 래퍼. **재시도를 끄는 곳**이 여기입니다 |

스크립트:

```
npm test           # 1회 실행
npm run test:watch # 감시 모드
npm run test:coverage
```

## 테스트 29개

| 대상 | 내용 |
|---|---|
| `components/feedback` (8) | API 메시지 표시, 메시지 없을 때 기본 문구, Retry 콜백, InlineNotice의 alert/status 역할 구분, 에러가 메시지보다 우선 |
| `TrainingPage` (3) | status 조회 실패 시 **에러 화면**, disagreement만 실패해도 조용히 빈 화면이 되지 않음, 둘 다 성공 시 파이프라인 렌더 |
| `config/navigation` (10) | 정확 일치·자식 경로 일치, 접두사만 같은 경로는 불일치, 루트가 모든 라우트에서 active가 되지 않음, 그룹 base path는 첫 자식으로 폴백, id 유일성, 자식 href가 그룹 base path 하위 |
| `NavigationMenu` (5) | 최상위 항목 전부 렌더, 현재 라우트에 `aria-current`, 그룹 내부 라우트면 펼침·아니면 접힘, 모바일 Sheet가 닫히는 콜백 |
| `lib/errors` (3) | Error·문자열·null 처리 |

`TrainingPage` 테스트를 쓰다가 이 페이지가 `useOpenSnapshot`을 통해 `NewsLabelingProvider`에 의존한다는 걸 확인했습니다(앱에서는 `NewsLabelingRoute`가 공급). 테스트도 같은 방식으로 감쌉니다.

## 범위

- 새 파일 7개 + `vite.config.ts`, `package.json` 수정
- 추가 의존성은 **전부 `devDependencies`** — 배포 번들은 그대로입니다
  - `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/{react,jest-dom,user-event}`
- 백엔드, API 계약, DB schema 변경 없음
- 애플리케이션 코드 변경 없음 (테스트와 설정만 추가)

## 검증

| 항목 | 결과 |
|---|---|
| `npm test` | 29개 전부 통과 (5개 파일) |
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `npm run test:coverage` | 동작 확인, 테스트가 닿는 파일 기준 라인 83% |

## 남은 것

다른 열린 브랜치의 미확인 항목은 여기에 없습니다. 각 기능을 도입한 브랜치 위에 얹는 게 맞아서입니다.

| PR | 테스트로 덮을 항목 |
|---|---|
| #1 | 다른 라우트에서 스냅샷 선택 시 이동 |
| #3 | 검색 실패 시 ErrorState |
| #4 | 레일의 트렌드 실패 문구 |
| #5 | 대시보드 카드별 오류 격리 |
| #7 | 재조회 경고 표시 |

이 PR이 머지되면 위 항목들은 각 브랜치에서 몇 줄로 덮을 수 있습니다. 지금은 러너가 없어서 시작조차 못 하는 상태였습니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #9 — ReviewWorkspace 링크 버튼 콘솔 에러 제거

- 브랜치: `fix/anchor-button-semantics` → `frontend`
- 만든 날: 2026-09-07
- 주소: https://github.com/Uree1229/SSAL.gg/pull/9
- 커밋:
  - `96b8c85e` Stop the snapshot links claiming button semantics — feat/frontend에 있음

### 본문

`frontend`에서 바로 분기했고 다른 열린 PR과 파일이 겹치지 않아 **순서 무관**하게 머지할 수 있습니다.

## 문제

`ReviewWorkspace`의 `Open source article` / `Open input URL`은 원문으로 이동하는 링크라 `Button`의 `render` prop으로 `<a>`를 넘기고 있습니다.

```tsx
<Button render={<a href={snapshot.source_url} target="_blank" rel="noreferrer" />} ...>
```

그런데 Base UI의 `Button`은 `nativeButton`이 기본 `true`라, `<button>`이 아닌 요소로 렌더되면 버튼 시맨틱이 사라진다며 **매 마운트마다 콘솔 에러**를 남깁니다.

```
Base UI: A component that acts as a button expected a native <button>
because the `nativeButton` prop is true. ...
  at SelectedSnapshot (ReviewWorkspace.tsx:262)
  at SelectedSnapshot (ReviewWorkspace.tsx:279)
```

Labeling 화면을 열 때마다 2건씩 쌓입니다.

## 변경 내용

두 곳에 `nativeButton={false}`를 넘겨, 앵커로 렌더하는 것이 의도임을 알립니다. 버튼 스타일과 링크 동작은 그대로입니다.

```tsx
<Button
  render={<a href={snapshot.source_url} target="_blank" rel="noreferrer" />}
  nativeButton={false}
  ...
>
```

## 범위

- 파일 1개, +4 / -2
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음
- 화면 표시 변경 없음 (콘솔 에러만 사라짐)

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `python -m unittest discover -s tests` | 231개 전부 통과 |
| `git diff --check` | 통과 |

브라우저 확인:

| 항목 | 결과 |
|---|---|
| 고치기 전 | 새로 로드 시 해당 두 줄에서 에러 2건 재현 |
| 고친 후 | News Labeling 세 라우트를 오가며 ReviewWorkspace를 **4회 재마운트**, 새 에러 0건 |
| 링크 동작 | 두 컨트롤 모두 `<a>`, `href`·`target=_blank`·`rel=noreferrer` 유지 |
| 버튼 스타일 | `data-slot="button"` 유지되어 모양 동일 |

## 참고

같은 패턴을 #3(Search의 `SourceList`)과 #4(Live Trends의 이슈 원문 링크)에서는 처음부터 `nativeButton={false}`로 작성했습니다. 이 PR은 그 이전부터 있던 `ReviewWorkspace` 쪽을 맞춘 것입니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---

## #10 — dev 프록시에 Basic 인증 지원 추가

- 브랜치: `feat/proxy-basic-auth` → `frontend`
- 만든 날: 2026-09-07
- 주소: https://github.com/Uree1229/SSAL.gg/pull/10
- 커밋:
  - `4a7ba19c` Let the dev proxy pass HTTP Basic credentials — feat/frontend에 있음

### 본문

`frontend`에서 바로 분기했고 다른 열린 PR과 파일이 겹치지 않아 **순서 무관**하게 머지할 수 있습니다.

## 문제

배포 백엔드가 HTTP Basic 인증 뒤로 들어가면서, dev 서버의 `/api` 요청이 전부 401로 돌아옵니다. 어느 화면도 데이터를 못 불러옵니다.

## 변경 내용

프록시가 `VITE_API_PROXY_AUTH`(`아이디:비밀번호`)를 읽어 인증 헤더를 대신 붙입니다. 변수가 없으면 기존과 동일하게 헤더를 붙이지 않습니다.

```ts
'/api': {
  target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000',
  changeOrigin: true,
  auth: env.VITE_API_PROXY_AUTH || undefined,
  secure: env.VITE_API_PROXY_INSECURE !== 'true',
}
```

| 변수 | 용도 |
|---|---|
| `VITE_API_PROXY_TARGET` | 백엔드 주소. 없으면 `http://127.0.0.1:5000` |
| `VITE_API_PROXY_AUTH` | `아이디:비밀번호`. Basic 인증이 걸린 경우만 |
| `VITE_API_PROXY_INSECURE` | 자체 서명 인증서 허용. 기본은 검증 |

`.env.example`에 세 변수를 값 없이 문서화했습니다. 실제 값은 `.env.local`에 두며, `.gitignore`의 `*.local` 규칙으로 커밋되지 않습니다.

## 왜 프록시가 헤더를 붙이나

브라우저에서 직접 호출하면 네이티브 인증 팝업이 모든 fetch 앞에 끼어들고 세션 처리가 지저분해집니다. 프록시가 붙이면 팝업이 없습니다.

그리고 앱 코드가 계속 `/api/...` **상대 경로**만 쓰게 됩니다. 배포본은 Caddy가 정적 파일과 `/api/*`를 같은 오리진(8443)에서 서빙하므로, **개발과 배포에서 코드 변경이 전혀 없습니다.** 절대 URL + CORS 방식으로 가면 배포 시 경로를 다시 고쳐야 합니다.

CORS 헤더는 백엔드에 이미 폴백으로 설정되어 있으나, 이 방식에서는 사용하지 않습니다.

## 범위

- `vite.config.ts` +8, `.env.example` 신규 13줄
- 애플리케이션 코드 변경 없음
- 백엔드, API 계약, DB schema 변경 없음
- 의존성 추가 없음

## 검증

| 항목 | 결과 |
|---|---|
| `npm run build` | 통과 |
| `npm run lint` | 통과 (에러 0) |
| `git diff --check` | 통과 |
| `.env.local` 추적 제외 | `git check-ignore`로 확인 |

배포 백엔드(`:8443`) 대상 실측 — 적용 전후:

| 엔드포인트 | 전 | 후 |
|---|---|---|
| `/api/health` | 401 | **200** |
| `/api/trend-ranking?limit=5` | 401 | **200** |
| `/api/news-label-dashboard?limit=24` | 401 | **200** |
| `/api/news-label-training-status` | 401 | **200** |
| `/api/issue-map?limit=10` | 401 | **200** |

- Labeling 화면이 콘솔 에러 없이 렌더됨
- `trend-ranking`이 실제 이슈 5건 반환, 수집기 `running` 상태 확인

## 참고

- `.env.local`을 고친 뒤에는 **dev 서버 재시작**이 필요합니다. Vite는 시작할 때 env를 읽습니다.
- 새 서버의 쓰기 엔드포인트는 실 프로덕션에 반영됩니다. 백엔드 쪽 안내대로 `trend-collect`와 `news-label-train`은 개발 중 호출하지 않는 게 좋습니다.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

---
