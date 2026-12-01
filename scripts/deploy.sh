#!/usr/bin/env bash
#
# 프런트엔드를 배포 서버에 올린다. 사용법은 --help, 순서와 그 이유는 README의 배포 절에 있다.
# 서버 주소는 저장소에 두지 않고 frontend/.env.local의 DEPLOY_* 값에서 읽는다.

set -euo pipefail

# Git Bash에서는 Windows의 find.exe·sort.exe가 먼저 잡힐 수 있어 MSYS 도구를 앞에 둔다.
case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*) export PATH="/usr/bin:$PATH" ;;
esac

FRONTEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$FRONTEND_DIR"

KEEP_BACKUPS=5
SSH_OPTS=(-o BatchMode=yes -o ConnectTimeout=15)

usage() {
  cat <<'USAGE'
사용법: npm run deploy [-- 옵션]

  (옵션 없음)          검사 → 빌드 → 백업 → 교체 → 확인
  --dry-run            검사 → 빌드 → 서버 임시 폴더에 올려 대조만 하고 지운다 (서비스는 그대로)
  --rollback [백업]     가장 최근 백업(또는 지정한 백업)으로 되돌린다
  --list-backups       서버에 남은 백업을 새것부터 보여 준다

frontend/.env.local 에 필요한 값
  DEPLOY_HOST          ssh 대상 (예: deploy@example.com)
  DEPLOY_PATH          서버에서 화면 파일을 서비스하는 폴더
  DEPLOY_CHECK_URL     배포 뒤 살아 있는지 볼 주소 (선택, 200 또는 401이면 정상)
USAGE
}

step() { printf '\n== %s\n' "$*"; }
fail() { printf '\n배포 중단: %s\n' "$*" >&2; exit 1; }

# ------------------------------------------------------------------ 옵션

MODE="deploy"
ROLLBACK_TO=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run) MODE="dry-run" ;;
    --list-backups) MODE="list" ;;
    --rollback)
      MODE="rollback"
      if [ "$#" -gt 1 ] && [[ "$2" != --* ]]; then ROLLBACK_TO="$2"; shift; fi
      ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; fail "모르는 옵션: $1" ;;
  esac
  shift
done

# ------------------------------------------------------------------ 설정

# source로 읽지 않는다. 같은 파일의 비밀번호에 $ 같은 문자가 들어 있을 수 있다.
# PowerShell로 만든 .env.local은 줄 끝에 \r이 붙으므로 떼어 낸다.
read_setting() {
  local key="$1" line value
  if [ -n "${!key:-}" ] || [ ! -f .env.local ]; then return 0; fi
  line="$(grep -E "^${key}=" .env.local | tail -n 1 || true)"
  [ -n "$line" ] || return 0
  value="${line#*=}"
  value="${value%$'\r'}"
  value="${value%\"}"
  value="${value#\"}"
  printf -v "$key" '%s' "$value"
}

read_setting DEPLOY_HOST
read_setting DEPLOY_PATH
read_setting DEPLOY_CHECK_URL
DEPLOY_CHECK_URL="${DEPLOY_CHECK_URL:-}"

[ -n "${DEPLOY_HOST:-}" ] || fail "DEPLOY_HOST가 없습니다. frontend/.env.local에 적어 주세요."
[ -n "${DEPLOY_PATH:-}" ] || fail "DEPLOY_PATH가 없습니다. frontend/.env.local에 적어 주세요."
# 아래 값은 원격 명령줄에 그대로 들어가므로 공백이나 셸 특수문자를 허용하지 않는다.
[[ "$DEPLOY_HOST" =~ ^[A-Za-z0-9._@-]+$ ]] || fail "DEPLOY_HOST 형식이 이상합니다: $DEPLOY_HOST"
[[ "$DEPLOY_PATH" =~ ^/[A-Za-z0-9._/-]+$ ]] || fail "DEPLOY_PATH는 공백 없는 절대 경로여야 합니다: $DEPLOY_PATH"

for tool in ssh tar sha256sum git npm curl; do
  command -v "$tool" >/dev/null || fail "$tool 명령을 찾지 못했습니다."
done

# ------------------------------------------------------------------ 서버에서 도는 부분
# 본문은 따옴표 친 heredoc에 두어 로컬 셸이 해석하지 않게 하고, 인자는 bash -s -- 뒤로 넘긴다.

read -r -d '' REMOTE_COMMON <<'REMOTE' || true
set -euo pipefail
shopt -s nullglob
# 파일 목록과 내용을 한 번에 비교하려고 경로 순으로 지문을 뽑는다. 정렬 규칙은 양쪽을 C로 맞춘다.
hash_tree() { (cd "$1" && find . -type f -exec sha256sum {} + | LC_ALL=C sort -k2); }
REMOTE

read -r -d '' REMOTE_BACKUP <<'REMOTE' || true
LIVE="$1"
DEST="$HOME/backup-frontend-$(date -u +%Y%m%dT%H%M%SZ)"
while [ -e "$DEST" ]; do DEST="$DEST-1"; done
cp -r --preserve=mode,timestamps "$LIVE" "$DEST"
diff <(hash_tree "$LIVE") <(hash_tree "$DEST") >/dev/null
echo "BACKUP=$DEST"
REMOTE

read -r -d '' REMOTE_INSTALL <<'REMOTE' || true
LIVE="$1"
SOURCE="$2"
case "$SOURCE" in /*) ;; *) SOURCE="$HOME/$SOURCE" ;; esac
test -f "$SOURCE/index.html" || { echo "올릴 index.html이 없습니다: $SOURCE" >&2; exit 1; }

# index.html이 가리키는 자산이 전부 있어야 한다. 반쪽짜리 빌드는 올리지 않는다.
for asset in $(grep -oE '/assets/[A-Za-z0-9._-]+' "$SOURCE/index.html"); do
  test -f "$SOURCE$asset" || { echo "빌드에 없는 자산을 가리킵니다: $asset" >&2; exit 1; }
done

# 1) index.html이 가리킬 파일부터 넣는다. 이 동안에는 기존 화면이 그대로 동작한다.
while IFS= read -r file; do
  mkdir -p "$LIVE/$(dirname "$file")"
  cp -f "$SOURCE/$file" "$LIVE/$file"
done < <(cd "$SOURCE" && find . -type f ! -path ./index.html)

# 2) index.html은 마지막에, 같은 폴더 안에서 이름만 바꿔 한 번에 교체한다.
cp -f "$SOURCE/index.html" "$LIVE/.index.html.new"
mv -f "$LIVE/.index.html.new" "$LIVE/index.html"

# 3) 새 빌드에 없는 파일을 지운다. 이전 판은 백업에 남아 있다.
#    assets/만 보지 않고 전부 본다. 서비스 폴더에는 빌드만 있어야 하고, 5)의 대조도 그렇게 본다.
#    9/28에 글꼴을 public/fonts에서 assets로 옮겼을 때 fonts/의 옛 글꼴만 남아 대조에서 배포가 멈췄다.
while IFS= read -r file; do
  if [ ! -e "$SOURCE/$file" ]; then
    echo "정리: ${file#./}"
    rm -f "$LIVE/$file"
  fi
done < <(cd "$LIVE" && find . -type f)
# 비어 버린 폴더(옛 fonts/ 같은)도 치운다. 서비스 폴더 자체는 남긴다.
find "$LIVE" -mindepth 1 -type d -empty -delete

# 4) 같은 폴더를 쓰는 다른 사람도 덮어쓸 수 있게 그룹 쓰기 권한을 준다. cp로 새로 만든 파일은 644다.
find "$LIVE" -type f -user "$(id -un)" ! -perm -g+w -exec chmod g+w {} +

# 5) 서비스 폴더가 올린 빌드와 파일 목록·내용까지 같아야 끝난다.
if ! diff <(hash_tree "$LIVE") <(hash_tree "$SOURCE"); then
  echo "서비스 폴더가 올린 빌드와 다릅니다." >&2
  exit 1
fi
echo "서비스 폴더 = 올린 빌드 (파일 목록·지문 전부 일치)"
REMOTE

read -r -d '' REMOTE_PICK_BACKUP <<'REMOTE' || true
WANTED="${1:-}"
if [ -n "$WANTED" ]; then
  PICKED="$HOME/$WANTED"
else
  # 이름에 시각이 들어 있어 이름 순이 곧 시간 순이다. 폴더 수정 시각은 복사 때 보존되므로 쓰지 않는다.
  PICKED="$(printf '%s\n' "$HOME"/backup-frontend-* | LC_ALL=C sort -r | head -n 1)"
fi
if [ -z "$PICKED" ] || [ ! -f "$PICKED/index.html" ]; then
  echo "되돌릴 백업이 없습니다: ${WANTED:-최근 백업}" >&2
  exit 1
fi
echo "BACKUP=$PICKED"
REMOTE

read -r -d '' REMOTE_LIST <<'REMOTE' || true
found=0
for dir in $(printf '%s\n' "$HOME"/backup-frontend-* | LC_ALL=C sort -r); do
  found=1
  bundle="$(grep -oE 'index-[A-Za-z0-9_-]+\.js' "$dir/index.html" 2>/dev/null | head -n 1 || true)"
  echo "$(basename "$dir")  ${bundle:-(index.html 없음)}"
done
[ "$found" = 1 ] || echo "(백업 없음)"
REMOTE

read -r -d '' REMOTE_PRUNE <<'REMOTE' || true
KEEP="$1"
printf '%s\n' "$HOME"/backup-frontend-* | LC_ALL=C sort -r | tail -n +"$((KEEP + 1))" | while IFS= read -r old; do
  [ -n "$old" ] || continue
  echo "오래된 백업 정리: $(basename "$old")"
  rm -rf "$old"
done
REMOTE

run_remote() {
  local body="$1"
  shift
  printf '%s\n%s\n' "$REMOTE_COMMON" "$body" | ssh "${SSH_OPTS[@]}" "$DEPLOY_HOST" bash -s -- "$@"
}

check_site() {
  [ -n "$DEPLOY_CHECK_URL" ] || return 0
  local code
  code="$(curl -sk -o /dev/null -m 20 -w '%{http_code}' "$DEPLOY_CHECK_URL" || true)"
  case "$code" in
    200|401) echo "응답 확인: $DEPLOY_CHECK_URL → $code" ;;
    *) fail "응답이 이상합니다: $DEPLOY_CHECK_URL → ${code:-응답 없음}" ;;
  esac
}

# ------------------------------------------------------------------ 백업 목록

if [ "$MODE" = "list" ]; then
  step "서버에 남은 백업 (새것부터)"
  run_remote "$REMOTE_LIST"
  exit 0
fi

# ------------------------------------------------------------------ 되돌리기

if [ "$MODE" = "rollback" ]; then
  if [ -n "$ROLLBACK_TO" ] && [[ ! "$ROLLBACK_TO" =~ ^backup-frontend-[0-9TZ-]+$ ]]; then
    fail "백업 이름 형식이 아닙니다: $ROLLBACK_TO (npm run deploy -- --list-backups 로 확인)"
  fi

  step "되돌릴 백업 고르기"
  target="$(run_remote "$REMOTE_PICK_BACKUP" "$ROLLBACK_TO" | sed -n 's/^BACKUP=//p')"
  [ -n "$target" ] || fail "되돌릴 백업을 고르지 못했습니다."
  echo "되돌릴 백업: $(basename "$target")"

  # 되돌리기도 되돌릴 수 있어야 하므로, 지금 상태를 먼저 남긴다. 고른 백업보다 나중에 만들어지므로
  # 이름 순으로도 헷갈리지 않는다.
  step "지금 서비스 중인 화면 백업"
  current="$(run_remote "$REMOTE_BACKUP" "$DEPLOY_PATH" | sed -n 's/^BACKUP=//p')"
  [ -n "$current" ] || fail "지금 상태를 백업하지 못했습니다. 서비스 폴더는 건드리지 않았습니다."
  echo "백업: $(basename "$current")"

  step "되돌리기"
  run_remote "$REMOTE_INSTALL" "$DEPLOY_PATH" "$target"
  check_site

  printf '\n되돌리기 완료: %s 상태입니다. 되돌리기 직전 상태는 %s 에 있습니다.\n' \
    "$(basename "$target")" "$(basename "$current")"
  exit 0
fi

# ------------------------------------------------------------------ 배포 (연습 포함)

step "준비 확인"
commit="$(git rev-parse --short HEAD)"
if [ "$MODE" = "deploy" ]; then
  # 서버에 올라간 화면이 어느 커밋인지 항상 말할 수 있어야 한다.
  [ -z "$(git status --porcelain -- .)" ] \
    || fail "커밋하지 않은 변경이 있습니다. 커밋하고 push한 뒤 배포하세요."
  git fetch --quiet
  upstream="$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)"
  [ -n "$upstream" ] || fail "현재 브랜치에 연결된 원격 브랜치가 없습니다. push한 뒤 배포하세요."
  [ "$(git rev-parse HEAD)" = "$(git rev-parse '@{u}')" ] \
    || fail "지금 커밋($commit)이 $upstream 과 다릅니다. push(또는 pull)한 뒤 배포하세요."
  echo "커밋 $commit = $upstream"
else
  dirty=""
  [ -z "$(git status --porcelain -- .)" ] || dirty=", 커밋하지 않은 변경 포함"
  echo "연습 모드: 커밋·push 확인은 건너뜁니다 (커밋 $commit$dirty)"
fi

step "린트"
npm run --silent lint

step "테스트"
npm test

step "빌드 (타입 검사 포함)"
rm -rf dist
npm run --silent build

js_files=(dist/assets/index-*.js)
{ [ "${#js_files[@]}" -eq 1 ] && [ -f "${js_files[0]}" ]; } \
  || fail "빌드 결과에서 index-*.js를 하나로 찾지 못했습니다."
release="release-$(basename "${js_files[0]}" .js)"

step "서버 임시 폴더에 올리고 대조 ($release)"
# Git Bash의 sha256sum은 경로 앞에 '*'를 붙인다. 서버 쪽 출력과 모양을 맞춘다.
expected="$(cd dist && find . -type f -exec sha256sum {} + | sed 's/ \*\./  ./' | LC_ALL=C sort -k2)"
staged="$(tar -C dist -cf - . | ssh "${SSH_OPTS[@]}" "$DEPLOY_HOST" \
  "set -e; R=\"\$HOME/$release\"; rm -rf \"\$R\"; mkdir -p \"\$R\"; tar -C \"\$R\" -xf -; cd \"\$R\"; find . -type f -exec sha256sum {} + | LC_ALL=C sort -k2")"
if [ "$expected" != "$staged" ]; then
  diff <(printf '%s\n' "$expected") <(printf '%s\n' "$staged") || true
  fail "서버에 올라간 파일이 로컬 빌드와 다릅니다. 서비스 폴더는 건드리지 않았습니다."
fi
echo "파일 $(printf '%s\n' "$expected" | wc -l | tr -d ' ')개, 지문 전부 일치"

if [ "$MODE" = "dry-run" ]; then
  ssh "${SSH_OPTS[@]}" "$DEPLOY_HOST" "rm -rf \"\$HOME/$release\""
  printf '\n연습 완료: 검사·빌드·전송 모두 통과했습니다. 서비스 중인 화면은 그대로입니다.\n'
  exit 0
fi

step "지금 서비스 중인 화면 백업"
backup="$(run_remote "$REMOTE_BACKUP" "$DEPLOY_PATH" | sed -n 's/^BACKUP=//p')"
[ -n "$backup" ] || fail "백업을 만들지 못했습니다. 서비스 폴더는 건드리지 않았습니다."
echo "백업: $(basename "$backup")"

step "교체"
if ! run_remote "$REMOTE_INSTALL" "$DEPLOY_PATH" "$release"; then
  fail "교체 중 문제가 생겼습니다. 임시 폴더($release)는 남겨 두었습니다. 되돌리려면: npm run deploy -- --rollback $(basename "$backup")"
fi
check_site

step "정리"
ssh "${SSH_OPTS[@]}" "$DEPLOY_HOST" "rm -rf \"\$HOME/$release\""
run_remote "$REMOTE_PRUNE" "$KEEP_BACKUPS"

printf '\n배포 완료: 커밋 %s (%s)\n되돌리려면: npm run deploy -- --rollback %s\n' \
  "$commit" "${release#release-}" "$(basename "$backup")"
