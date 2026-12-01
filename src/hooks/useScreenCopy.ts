import { useLanguage } from "@/hooks/useLanguage";
import type { Language } from "@/i18n/dictionary";

/**
 * 화면 하나가 쓰는 문구를 고른 언어로 돌려준다.
 *
 * 화면마다 문구가 많아서 공통 사전(`src/i18n`)에 다 넣으면 첫 로딩 파일이 다시 커진다.
 * 화면 문구는 그 화면 폴더에 두고 이 훅으로 읽으면, 문구도 화면 코드와 함께 그 화면을 열 때 온다.
 *
 * 언어별 묶음을 Record로 받으므로, 한 언어라도 빼먹으면 타입 검사에서 걸린다.
 */
export const useScreenCopy = <T,>(copies: Record<Language, T>): T => {
  const { language } = useLanguage();

  return copies[language];
};
