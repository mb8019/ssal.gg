/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'legacy-tools-release-tag',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          // The release gate preserves this script. The fallback link ID makes it skip injection.
          handler: (html) => html.replace(
            '</body>',
            '  <script src="/ssal-legacy-tools.js" defer></script>\n  </body>',
          ),
        },
      },
    ],
    define: {
      // 빌드할 때마다 달라지는 표시. 관리자 로그인이 어느 빌드에서 확인됐는지 적는 데 쓴다. 배포하면 다시 로그인한다
      // (src/config/build.ts, src/lib/adminSession.ts).
      __BUILD_ID__: JSON.stringify(new Date().toISOString()),
    },
    resolve: {
      alias: [
        { find: "@", replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        { find: "@pages", replacement: fileURLToPath(new URL('./src/pages', import.meta.url)) },
        { find: "@components", replacement: fileURLToPath(new URL('./src/components', import.meta.url)) }
      ]
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            // 첫 화면 파일(index)에는 거의 바뀌지 않는 React·라우터·서버 요청 도구와 자주 바뀌는 우리 코드가 한데
            // 들어 있어, 우리 코드를 한 줄만 고쳐 배포해도 사람들이 140KB(gzip)를 통째로 다시 받았다. 라이브러리를
            // 따로 떼어 두면 라이브러리를 올리기 전까지 파일 이름(해시)이 그대로라 브라우저가 가진 것을 다시 쓴다.
            // 모든 화면이 처음부터 쓰는 것만 묶는다. 한 화면만 쓰는 라이브러리를 넣으면 첫 화면이 그만큼 무거워진다.
            groups: [
              {
                name: "react",
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000',
          changeOrigin: true,
          // 백엔드가 HTTP Basic 인증 뒤에 있을 때만 쓴다. .env.local에
          // "아이디:비밀번호" 형태로 두며, 그 파일은 .gitignore의 *.local 규칙으로
          // 커밋되지 않는다. 값이 없으면 인증 헤더를 붙이지 않는다.
          // 프록시가 헤더를 대신 붙이므로 브라우저 인증 팝업이 뜨지 않고,
          // 앱 코드는 계속 "/api/..." 상대 경로만 쓰면 된다.
          auth: env.VITE_API_PROXY_AUTH || undefined,
          // 자체 서명 인증서를 쓰는 임시 서버에 붙을 때만 켠다. 기본은 검증한다.
          secure: env.VITE_API_PROXY_INSECURE !== 'true',
        }
      }
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // 테스트 파일마다 jsdom을 새로 만드는 시간이 전체의 절반 가까이 됐다. vmThreads는 작업자마다 jsdom을 한 번만
      // 만들고 파일은 VM 컨텍스트로 나눠, 같은 조건에서 번갈아 재면 37초 → 18초였다(513개 모두 통과, 순서를 섞어도 통과).
      // isolate: false는 더 빠를 것 같지만 파일끼리 localStorage·전역 상태가 새어 54~147개가 실패해서 쓰지 않는다.
      pool: 'vmThreads',
      // 개별 테스트는 0.5초 안쪽이지만, 다른 작업과 CPU를 나눠 쓰면 jsdom 렌더가
      // 통째로 느려져 기본값 5초를 넘긴다. 실제로 그 상황에서만 실패했다.
      // 여유를 주되, 정말 멈춘 테스트는 여전히 걸리도록 15초로 둔다.
      testTimeout: 15_000,
      // 시험은 CSS 파일을 빈 것으로 읽는다. 글꼴·줄바꿈 규칙을 지키는 시험(src/index.css.test.ts)만 index.css의 글을 읽는다.
      css: { include: [/src[\\/]index\.css/] },
    }
  }
})
