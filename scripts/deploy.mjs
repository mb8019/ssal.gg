// npm run deploy가 어느 운영체제에서든 deploy.sh를 bash로 돌리게 한다.
//
// Windows의 npm은 cmd로 스크립트를 실행하는데 cmd에는 bash가 없다. 있더라도 WSL의 bash는
// 이 컴퓨터의 SSH 키를 보지 못하므로, Git for Windows에 딸린 bash를 찾아 쓴다.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

// MSYS의 dirname은 역슬래시를 경로 구분자로 보지 않는다.
const script = join(dirname(fileURLToPath(import.meta.url)), "deploy.sh").replaceAll("\\", "/");

const findBash = () => {
  if (process.platform !== "win32") return "bash";

  const candidates = [];
  try {
    // 예: C:/Program Files/Git/mingw64/libexec/git-core → C:/Program Files/Git/bin/bash.exe
    const execPath = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
    candidates.push(resolve(execPath, "..", "..", "..", "bin", "bash.exe"));
  } catch {
    // git이 PATH에 없으면 흔한 설치 위치를 본다.
  }
  const localPrograms = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "Programs") : undefined;
  for (const base of [process.env.ProgramFiles, process.env.ProgramW6432, localPrograms]) {
    if (base) candidates.push(join(base, "Git", "bin", "bash.exe"));
  }

  return candidates.find((candidate) => existsSync(candidate)) ?? null;
};

const bash = findBash();
if (!bash) {
  console.error("Git Bash를 찾지 못했습니다. Git for Windows를 설치하거나, Git Bash에서 bash scripts/deploy.sh 로 실행하세요.");
  process.exit(1);
}

const result = spawnSync(bash, [script, ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(result.status ?? 1);
