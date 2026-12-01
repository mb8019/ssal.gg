/**
 * 영어 문구에서 개수와 목록을 자연스럽게 적는다.
 * "3 article(s)"처럼 괄호로 얼버무리거나 "1 days"처럼 틀리지 않게, 1일 때만 단수로 쓴다.
 * 개수가 이미 "42,333"처럼 다듬은 글자로 와도 된다.
 */
export const englishCount = (count: number | string, singular: string, plural = `${singular}s`) => (
  `${count} ${String(count) === "1" ? singular : plural}`
);

/** ["a", "b", "c"] → "a, b, and c". 둘이면 "a and b"로 잇는다. */
export const englishList = (items: readonly string[]) => (
  items.length <= 2
    ? items.join(" and ")
    : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`
);
