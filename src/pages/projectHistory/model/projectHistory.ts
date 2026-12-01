import type { Language } from "@/i18n/dictionary";

import { projectHistoryEn } from "./projectHistory.en";
import { projectHistoryJa } from "./projectHistory.ja";
import { projectHistoryKo } from "./projectHistory.ko";
import type { ProjectHistoryContent } from "./projectHistory.types";

/**
 * 언어별 개발 연혁.
 *
 * 한국어가 원문이고(백엔드 템플릿을 그대로 옮긴 것), 영어·일본어는 그 번역이다.
 * 날짜와 단계 번호는 세 언어가 같아야 한다. 어긋나면 화면 테스트에서 걸린다.
 */
export const projectHistoryContent: Record<Language, ProjectHistoryContent> = {
  ko: projectHistoryKo,
  en: projectHistoryEn,
  ja: projectHistoryJa,
};

export type {
  HistoryBodyPart,
  HistoryEntry,
  HistoryPhase,
  HistorySummaryItem,
  ProjectHistoryContent,
} from "./projectHistory.types";
