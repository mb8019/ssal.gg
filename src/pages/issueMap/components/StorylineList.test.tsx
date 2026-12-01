import { afterEach, describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { makeMapNode, makeStoryline } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { issueMapCopy } from "../i18n/issueMap.copy";
import { StorylineList } from "./StorylineList";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const copy = issueMapCopy.ko;
const issues = [
  makeMapNode({ issue_key: "early", title: "백악관 인근서 무장 남성 체포 속보", popularity_score: 290, first_seen_at: "2026-11-07T01:00:00Z" }),
  makeMapNode({ issue_key: "late", title: "백악관 인근서 무장 남성 체포", popularity_score: 306, first_seen_at: "2026-11-07T02:00:00Z" }),
  makeMapNode({ issue_key: "other", title: "트럼프 연설 일정 공개", popularity_score: 100, first_seen_at: "2026-11-07T03:00:00Z" }),
];
const storyline = makeStoryline({ title: "목소리 관련 흐름", member_issue_keys: issues.map(({ issue_key }) => issue_key), issue_count: 20 });
const byKey = () => new Map(issues.map((node) => [node.issue_key, node]));

describe("StorylineList", () => {
  it("names the lead issue under a storyline's word-built name", () => {
    renderWithQuery(<StorylineList storylines={[storyline]} nodesByKey={byKey()} edges={[]} />, { language: "ko" });

    expect(screen.getByText(copy.storylines.lead("백악관 인근서 무장 남성 체포"))).toBeInTheDocument();
  });

  it("keeps folded issues and their original articles accessible under the representative", async () => {
    const article = { title: "Original reporting", url: "https://example.com/white-house" };
    const requests = stubFetch((url) => {
      const query = new URL(url, "https://example.com").searchParams;
      if (query.get("articles") !== "1") return undefined;
      const issues = query.getAll("issue_key").map((key) => ({
        issue_key: key,
        articles: key === "early" ? [article] : [],
      }));
      return { status: 200, body: { issues } };
    });
    renderWithQuery(<StorylineList storylines={[storyline]} nodesByKey={byKey()} edges={[]} />, { language: "ko" });

    expect(requests).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: copy.storylines.members({ shown: 3, total: 20, partial: true }) }));

    const representative = screen.getByText("1. 백악관 인근서 무장 남성 체포").closest("li")!;
    expect(screen.getByText("2. 트럼프 연설 일정 공개")).toBeInTheDocument();
    const folded = within(representative).getByRole("button", { name: copy.storylines.sameEvent(1) });
    expect(folded).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(issues[0].title)).not.toBeInTheDocument();
    expect(await within(representative).findByRole("link", { name: copy.storylines.searchNews })).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0].url, "https://example.com").searchParams.getAll("issue_key")).toEqual(["early", "late", "other"]);

    await userEvent.click(folded);
    expect(folded).toHaveAttribute("aria-expanded", "true");
    expect(within(representative).getByText(issues[0].title)).toBeInTheDocument();
    expect(within(representative).getByRole("link", { name: article.title })).toHaveAttribute("href", article.url);

    await userEvent.click(folded);
    expect(folded).toHaveAttribute("aria-expanded", "false");
    expect(within(representative).queryByRole("link", { name: article.title })).not.toBeInTheDocument();
  });

  it("moves storylines that show one event in the loaded map to the end, keeping the server order otherwise", () => {
    const solo = makeMapNode({ issue_key: "solo", title: "국회 본회의 일정 확정" });
    const twin = makeMapNode({ issue_key: "twin", title: "백악관 인근서 무장 남성 체포", popularity_score: 50 });
    const nodes = new Map([...byKey(), [solo.issue_key, solo], [twin.issue_key, twin]]);
    const storylines = [
      // 받아온 이슈가 하나뿐이다. 나머지 하나는 지도 밖에 있다.
      makeStoryline({ storyline_id: "one-loaded", title: "본회의 관련 흐름", member_issue_keys: ["solo", "away"] }),
      // 받아온 이슈는 둘이지만 같은 사건이다.
      makeStoryline({ storyline_id: "one-event", title: "체포 관련 흐름", member_issue_keys: ["early", "twin"] }),
      { ...storyline, storyline_id: "two-events" },
    ];

    renderWithQuery(<StorylineList storylines={storylines} nodesByKey={nodes} edges={[]} />, { language: "ko" });

    expect(screen.getAllByRole("heading", { level: 3 }).map(({ textContent }) => textContent))
      .toEqual(["목소리 관련 흐름", "본회의 관련 흐름", "체포 관련 흐름"]);
  });
});
