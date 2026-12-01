/**
 * 이슈 지도 화면 안에서 한 카드에서 다른 카드로 옮겨 갈 때 쓰는 자리 이름과 요청.
 * 요청에는 누른 때(at)를 함께 둔다. 같은 곳을 다시 눌러도 다시 펼치고 다시 옮겨 가게 하기 위해서다.
 */

/**
 * 스토리라인 하나로 옮겨 가 달라는 요청. quiet이면 펼치기만 하고 그 자리로 옮겨 가지 않는다(주소에서 되살릴 때, 지도를
 * 보던 중이었으면 지도에 머문다).
 */
export type StorylineFocus = { id: string; at: number; quiet?: boolean };

/** "연결 확인"에 이 이슈를 골라 두고 옮겨 가 달라는 요청. */
export type LinkCheckRequest = { issueKey: string; at: number };

/** 스토리라인 목록에서 그 스토리라인 자리의 id. */
export const storylineAnchor = (storylineId: string) => `storyline-${storylineId}`;

/** "연결 확인" 카드 자리의 id. */
export const LINK_CHECK_ID = "link-check";

export const ISSUE_MAP_GRAPH_ID = "issue-map-graph";

export const ISSUE_DETAILS_ID = "issue-map-details";

export const revealIssueDetails = () => {
  const card = document.getElementById(ISSUE_DETAILS_ID);
  card?.focus({ preventScroll: true });
  card?.scrollIntoView?.({ block: "start", behavior: "auto" });
};
