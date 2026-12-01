import { afterEach, describe, expect, it } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";

import { prefetchRequest } from "@/lib/prefetchRequest";
import { makeIssueMap, makeTrendRanking } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";
import { issueMapQuery } from "@pages/issueMap/api/issueMap.queries";
import { rankingQuery } from "@pages/liveTrends/api/liveTrends.queries";

import { PrefetchData } from "./PrefetchData";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const rankingCalls = (requests: { url: string }[]) => requests.filter((request) => request.url.includes("/api/trend-ranking"));

// 화면의 훅처럼 같은 요청을 쓰는 화면.
const RankingPage = () => {
  const { data } = useQuery(rankingQuery);
  return <p>{data ? `${data.items.length} issues` : "waiting"}</p>;
};

/** 화면 코드를 받는 일을 시험에서 끝낼 때까지 붙잡아 둔다. */
const heldPage = () => {
  let release: () => void = () => {};
  const Page = lazy(() => new Promise<{ default: typeof RankingPage }>((resolve) => {
    release = () => resolve({ default: RankingPage });
  }));
  return { Page, release: () => release() };
};

describe("PrefetchData", () => {
  it("asks for the page's data while the page's code is still loading, and the page reuses it", async () => {
    const requests = stubFetch((url) => (url.includes("/api/trend-ranking") ? { status: 200, body: makeTrendRanking() } : undefined));
    const { Page, release } = heldPage();

    renderWithQuery(
      <Suspense fallback={<p>loading page</p>}>
        <PrefetchData requests={[prefetchRequest(rankingQuery)]}><Page /></PrefetchData>
      </Suspense>,
    );

    // 화면 코드는 아직인데 요청은 벌써 나갔다.
    expect(screen.getByText("loading page")).toBeInTheDocument();
    expect(rankingCalls(requests)).toHaveLength(1);

    await act(async () => release());

    expect(await screen.findByText("1 issues")).toBeInTheDocument();
    // 화면의 훅은 미리 받은 것을 쓰고 다시 묻지 않는다.
    expect(rankingCalls(requests)).toHaveLength(1);
  });

  it("does not ask again for what the page already holds, even once it has gone stale", async () => {
    // 이슈 지도는 신선 기간을 따로 두지 않아(시험에서는 0) 받자마자 오래된 것이 된다. 그래도 다시 받을지는
    // 화면의 훅이 정한다. 감싸개가 다시 그려질 때마다 받으면 500KB짜리 지도를 몰래 또 받게 된다.
    const requests = stubFetch((url) => (url.includes("/api/issue-map") ? { status: 200, body: makeIssueMap() } : undefined));
    const mapCalls = () => requests.filter((request) => request.url.includes("/api/issue-map"));
    // 매번 새로 만든다. 같은 요소를 다시 넘기면 React가 감싸개를 다시 그리지 않아 시험이 되지 않는다.
    const ui = () => <PrefetchData requests={[prefetchRequest(issueMapQuery)]}><p>map page</p></PrefetchData>;

    const { queryClient, rerender } = renderWithQuery(ui());
    await waitFor(() => expect(queryClient.getQueryState(issueMapQuery.queryKey)?.status).toBe("success"));

    rerender(ui());
    rerender(ui());

    expect(mapCalls()).toHaveLength(1);
  });
});

describe("prefetchRequest", () => {
  // 지난 날의 지도를 열 때 지금의 지도를 미리 받던 것(530KB)을 막는다. 화면이 쓰지 않는 자료다(2026-10-19).
  it("asks nothing when it is told the page will not use the data", async () => {
    const requests = stubFetch(() => ({ status: 200, body: makeIssueMap() }));
    let wanted = false;
    const request = prefetchRequest(issueMapQuery, () => wanted);
    const { queryClient } = renderWithQuery(<p>page</p>);

    await request.start(queryClient);
    expect(requests).toEqual([]);
    expect(queryClient.getQueryState(issueMapQuery.queryKey)).toBeUndefined();

    wanted = true;
    await request.start(queryClient);
    expect(requests.map((request) => request.url)).toEqual(["/api/issue-map?limit=160"]);
  });
});

