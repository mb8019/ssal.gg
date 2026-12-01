import type { IssueState } from "./issueTimeline.types";

/** 검색어를 낱말로 나눈다. 빈칸만 적었으면 빈 목록이다. */
export const searchWords = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/**
 * 제목에 검색어의 낱말이 모두 든 이슈만 남긴다. 순서는 받은 그대로(연결이 많은 순)이고, 대소문자는 가리지 않는다.
 * 서버에 묻지 않고 이미 받아 둔 이슈(최근 하루쯤, 240개 안팎) 안에서 찾는다. 제목은 매체 꼬리와 깨진 부호를
 * 뗀 뒤의 것이라(model/readableGraph.ts), 매체 이름으로는 찾히지 않는다.
 */
export const searchStates = (states: IssueState[], query: string) => {
  const words = searchWords(query);
  if (words.length === 0) return states;
  return states.filter((state) => {
    const title = state.title.toLowerCase();
    return words.every((word) => title.includes(word));
  });
};
