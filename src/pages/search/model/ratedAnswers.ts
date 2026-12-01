/**
 * 이 브라우저에서 평가를 남긴 답변. [답변 id, "도움이 됐다"(true)인지 "아니었다"(false)인지]를 오래된 것부터 적는다.
 * 객체가 아니라 목록으로 두는 것은, 객체는 숫자처럼 생긴 id를 앞으로 끌어올려 순서가 흐트러지기 때문이다.
 */
export type RatedAnswers = [resultId: string, helpful: boolean][];

export const RATED_ANSWERS_STORAGE_KEY = "ssal-rated-answers";

/** 저장소가 끝없이 커지지 않게, 가장 최근 것부터 이만큼만 기억한다. */
export const RATED_ANSWERS_LIMIT = 200;

const isEntry = (value: unknown): value is [string, boolean] => (
  Array.isArray(value) && value.length === 2 && typeof value[0] === "string" && typeof value[1] === "boolean"
);

/**
 * 저장해 둔 평가를 읽는다. 저장소를 못 쓰거나 값이 망가졌으면 아무것도 평가하지 않은 것으로 본다.
 * 서버는 누가 평가했는지 모르므로, 같은 사람이 같은 답을 여러 번 평가하지 않게 막는 것은 화면의 몫이다.
 */
export const readRatedAnswers = (): RatedAnswers => {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RATED_ANSWERS_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
};

/** 이 답변에 남긴 평가. 아직 평가하지 않았으면 null. */
export const ratingOf = (rated: RatedAnswers, resultId: string): boolean | null => (
  rated.find(([id]) => id === resultId)?.[1] ?? null
);

/** 평가 하나를 더해 저장한다. 오래된 것부터 밀려난다. 저장에 실패해도 이번 방문 동안은 기억한다. */
export const rememberRating = (rated: RatedAnswers, resultId: string, helpful: boolean): RatedAnswers => {
  const next: RatedAnswers = [...rated.filter(([id]) => id !== resultId), [resultId, helpful]];
  const kept = next.slice(-RATED_ANSWERS_LIMIT);

  try {
    window.localStorage.setItem(RATED_ANSWERS_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // 저장소가 막혀 있으면 새로고침 전까지만 기억한다.
  }
  return kept;
};
