declare const __BUILD_ID__: string | undefined;

/**
 * 이 화면 파일들을 만든 때(vite.config.ts가 빌드할 때 넣는다). 배포할 때마다 달라진다.
 * 관리자 로그인이 어느 빌드에서 확인됐는지 적어 두는 데 쓴다. 배포하면 다시 로그인한다(lib/adminSession.ts).
 */
export const BUILD_ID: string = typeof __BUILD_ID__ === "string" ? __BUILD_ID__ : "dev";
