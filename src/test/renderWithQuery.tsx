import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import type { Audience } from "@/config/audience";
import { AudienceContext } from "@/contexts/audience.context";
import { LANGUAGE_STORAGE_KEY, LanguageProvider } from "@/contexts/LanguageProvider";
import type { Language } from "@/i18n/dictionary";

/**
 * 테스트용 QueryClient.
 *
 * 앱 기본값은 실패 시 1회 재시도하지만, 테스트에서는 오류 상태에 곧바로 도달해야
 * 하므로 재시도를 끈다. 실제 브라우저에서는 문서가 숨겨져 있으면 react-query가
 * 재시도를 일시정지해 오류 상태 확인이 어려웠는데, 여기서는 그 영향을 받지 않는다.
 */
export const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

export const renderWithQuery = (
  ui: ReactElement,
  { initialEntries = ["/"], language, audience = "admin" }: {
    initialEntries?: string[];
    language?: Language;
    /** 유저 앱의 화면으로 그릴지. 적지 않으면 모든 기능이 있는 관리자 앱의 화면이다(config/audience.ts). */
    audience?: Audience;
  } = {},
) => {
  // LanguageProvider는 저장된 선택을 먼저 본다. 특정 언어 상태를 만들 때 저장값을 미리 넣어 두면
  // 사용자가 고른 것과 같은 경로를 지나므로, 화면을 직접 조작하는 것보다 실제와 가깝다.
  if (language) window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);

  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AudienceContext value={audience}>
          <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
        </AudienceContext>
      </LanguageProvider>
    </QueryClientProvider>
  );

  return { queryClient, ...render(ui, { wrapper }) };
};
