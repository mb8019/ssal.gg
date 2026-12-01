import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  makeArchiveDetail,
  makeArchivedEdge,
  makeArchivedIssue,
  makeArchivedNode,
  makeArchiveSearch,
  makeIssueMap,
} from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch, type StubbedRequest } from "@/test/stubFetch";

import { issueMapCopy } from "../i18n/issueMap.copy";
import IssueMapPage from "./IssueMapPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

type Reply = { status: number; body: unknown };

// 상세 요청에는 요청한 키를 그대로 돌려주고, 그 이슈에서 cluster-linked로 이어진 연결 하나를 둔다.
const archiveServer = (url: URL): Reply => {
  const key = url.searchParams.get("key");
  if (key !== null) {
    return {
      status: 200,
      body: makeArchiveDetail({
        node: makeArchivedNode({ issue_key: key, title: `상세 ${key}` }),
        historical_edges: [makeArchivedEdge({ source_issue_key: key, target_issue_key: "cluster-linked" })],
      }),
    };
  }
  return { status: 200, body: makeArchiveSearch() };
};

const stub = ({ map, archive = archiveServer }: { map?: Reply; archive?: (url: URL) => Reply } = {}) =>
  stubFetch((raw) => {
    const url = new URL(raw, "http://localhost");
    if (url.pathname === "/api/issue-map") return map ?? { status: 200, body: makeIssueMap() };
    if (url.pathname === "/api/issue-archive") return archive(url);
    return undefined;
  });

const archiveCalls = (requests: StubbedRequest[]) => requests
  .filter((request) => request.url.startsWith("/api/issue-archive"))
  .map((request) => new URL(request.url, "http://localhost").searchParams);

const searchArchive = async (text: string) => {
  const box = await screen.findByRole("searchbox", { name: "Archived issue title" });
  await userEvent.clear(box);
  if (text) await userEvent.type(box, text);
  await userEvent.click(screen.getByRole("button", { name: "Search archive" }));
};

describe("IssueMapPage archive search", () => {
  it("waits for a search before asking the archive anything", async () => {
    const requests = stub();

    renderWithQuery(<IssueMapPage />);

    // 지도 화면에 들어올 때마다 보관함을 조회하지 않는다.
    await screen.findByText(/^This map holds 1,600 issues/);
    expect(screen.getByText("Issue archive")).toBeInTheDocument();
    expect(archiveCalls(requests)).toHaveLength(0);
  });

  it("searches titles and says how much the archive holds", async () => {
    const requests = stub();

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");

    expect(await screen.findByText("호르무즈 해협 봉쇄 장기화")).toBeInTheDocument();
    const [search] = archiveCalls(requests);
    expect(search.get("q")).toBe("호르무즈");
    expect(search.get("offset")).toBe("0");
    expect(search.get("limit")).toBe("30");
    expect(screen.getByText(/The archive holds 42,333 issues and 207,986 links/)).toBeInTheDocument();
  });

  it("lists the most recent when the box is left empty", async () => {
    const requests = stub();

    renderWithQuery(<IssueMapPage />);
    await searchArchive("");

    await screen.findByText("호르무즈 해협 봉쇄 장기화");
    expect(archiveCalls(requests)[0].get("q")).toBe("");
  });

  it("passes on how the server says to read the archive", async () => {
    stub();

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");

    expect(await screen.findByText(/archived observations; not verified facts or current edges/)).toBeInTheDocument();
  });

  it("loads the next page only when there is one, keeping the first", async () => {
    const requests = stub({
      archive: (url) => (url.searchParams.get("offset") === "30"
        ? {
          status: 200,
          body: makeArchiveSearch({
            issues: [makeArchivedIssue({ key: "cluster-archived-2", title: "두 번째 쪽 이슈" })],
            has_more: false,
            next_offset: 60,
          }),
        }
        : { status: 200, body: makeArchiveSearch({ has_more: true, next_offset: 30 }) }),
    });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));

    expect(await screen.findByText("두 번째 쪽 이슈")).toBeInTheDocument();
    expect(screen.getByText("호르무즈 해협 봉쇄 장기화")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More results" })).not.toBeInTheDocument();
    expect(archiveCalls(requests).map((params) => params.get("offset"))).toEqual(["0", "30"]);
  });

  it("starts again from the first page when the same search is sent again", async () => {
    const requests = stub({
      archive: (url) => (url.searchParams.get("offset") === "30"
        ? {
          status: 200,
          body: makeArchiveSearch({
            issues: [makeArchivedIssue({ key: "cluster-archived-2", title: "두 번째 쪽 이슈" })],
            has_more: false,
            next_offset: 60,
          }),
        }
        : { status: 200, body: makeArchiveSearch({ has_more: true, next_offset: 30 }) }),
    });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("");
    await userEvent.click(await screen.findByRole("button", { name: "More results" }));
    await screen.findByText("두 번째 쪽 이슈");

    await userEvent.click(screen.getByRole("button", { name: "Search archive" }));

    await waitFor(() => expect(screen.queryByText("두 번째 쪽 이슈")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: "More results" })).toBeInTheDocument();
    expect(archiveCalls(requests).map((params) => params.get("offset"))).toEqual(["0", "30", "0"]);
  });

  it("says so when nothing matches", async () => {
    stub({ archive: () => ({ status: 200, body: makeArchiveSearch({ issues: [], has_more: false }) }) });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("없는말");

    expect(await screen.findByText("No archived issues match that.")).toBeInTheDocument();
  });

  it("keeps the map when the archive search fails", async () => {
    stub({ archive: () => ({ status: 500, body: { error: "archive unavailable" } }) });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");

    expect(await screen.findByText("archive unavailable")).toBeInTheDocument();
    expect(screen.getByText(/^This map holds 1,600 issues/)).toBeInTheDocument();
  });

  it("keeps the archive usable when the map cannot be loaded", async () => {
    stub({ map: { status: 500, body: { error: "map unavailable" } } });

    renderWithQuery(<IssueMapPage />);

    expect(await screen.findByText("Unable to load Issue Map")).toBeInTheDocument();
    await searchArchive("호르무즈");
    expect(await screen.findByText("호르무즈 해협 봉쇄 장기화")).toBeInTheDocument();
  });
});

describe("IssueMapPage archived issue detail", () => {
  it("shows what the issue was linked by, and how to read it", async () => {
    stub();

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    const detail = await screen.findByRole("region", { name: "Archived issue details" });
    expect(within(detail).getByText("상세 cluster-archived-1")).toBeInTheDocument();
    expect(within(detail).getByText("Same person")).toBeInTheDocument();
    // 같은 이름이 인물·개체·키워드에 겹쳐 와도 한 번만 보인다.
    expect(within(detail).getAllByText("트럼프")).toHaveLength(1);
    expect(within(detail).getByText(/not probabilities/)).toBeInTheDocument();
    expect(within(detail).getByText(/Historical inferred relations; may no longer be active/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Showing" })).toHaveAttribute("aria-pressed", "true");
  });

  it("follows a recorded link to the issue on the other end", async () => {
    const requests = stub();

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));
    await userEvent.click(await screen.findByRole("button", { name: "Open linked issue" }));

    expect(await screen.findByText("상세 cluster-linked")).toBeInTheDocument();
    expect(archiveCalls(requests).map((params) => params.get("key")).filter((key) => key !== null))
      .toEqual(["cluster-archived-1", "cluster-linked"]);
  });

  it("says when only the most recent links are listed", async () => {
    stub({
      archive: (url) => (url.searchParams.has("key")
        ? {
          status: 200,
          body: makeArchiveDetail({
            edge_limit: 2,
            historical_edges: [makeArchivedEdge({ edge_id: "e1" }), makeArchivedEdge({ edge_id: "e2" })],
          }),
        }
        : { status: 200, body: makeArchiveSearch() }),
    });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await screen.findByText(/Showing the 2 most recent links; older ones aren't listed/)).toBeInTheDocument();
  });

  it("says so when an issue has no recorded links", async () => {
    stub({
      archive: (url) => (url.searchParams.has("key")
        ? { status: 200, body: makeArchiveDetail({ historical_edges: [] }) }
        : { status: 200, body: makeArchiveSearch() }),
    });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await screen.findByText("No links were recorded for this issue.")).toBeInTheDocument();
  });

  it("shows why an issue could not be opened without dropping the results", async () => {
    stub({
      archive: (url) => (url.searchParams.has("key")
        ? { status: 404, body: { error: "Unknown archived issue" } }
        : { status: 200, body: makeArchiveSearch() }),
    });

    renderWithQuery(<IssueMapPage />);
    await searchArchive("호르무즈");
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(await screen.findByText("Unknown archived issue")).toBeInTheDocument();
    expect(screen.getByText("호르무즈 해협 봉쇄 장기화")).toBeInTheDocument();
  });
});

/**
 * 지도는 하루치 이슈만 들고 있고 날마다 새로 시작한다. 지난 날짜는 보관함에 남아 있지만, 보관함 검색은 기간을
 * 받지 못하고 최근 순으로만 준다. 그래서 고른 날이 목록의 몇 번째쯤인지 짚어 가며 찾아 읽는다.
 */
describe("IssueMapPage archive by day", () => {
  const PER_DAY = 80;
  /** 하루치를 23시부터 한 시간씩 내려가며 최근 순으로 만든다. */
  const dayRows = (date: number) => Array.from({ length: PER_DAY }, (_, index) => makeArchivedIssue({
    key: `cluster-${date}-${index}`,
    title: `9월 ${date}일 이슈 ${index}`,
    observed_at: new Date(2026, 8, date, 23 - Math.floor(index / 20), 0).toISOString(),
  }));
  const ROWS = [...dayRows(23), ...dayRows(22), ...dayRows(21)];

  /** 자리(offset)로 잘라 주는 보관함. 진짜 서버처럼 최근 순이고 기간은 받지 않는다. */
  const pagedArchive = (url: URL): Reply => {
    const key = url.searchParams.get("key");
    if (key !== null) {
      return {
        status: 200,
        body: makeArchiveDetail({
          node: makeArchivedNode({ issue_key: key, title: `상세 ${key}` }),
          historical_edges: [makeArchivedEdge({ source_issue_key: key, target_issue_key: "cluster-linked" })],
        }),
      };
    }
    const offset = Number(url.searchParams.get("offset") ?? "0");
    const limit = Number(url.searchParams.get("limit") ?? "30");
    const query = url.searchParams.get("q") ?? "";
    const rows = query ? ROWS.filter((issue) => issue.title.includes(query)) : ROWS;
    return {
      status: 200,
      body: makeArchiveSearch({
        issues: rows.slice(offset, offset + limit),
        has_more: offset + limit < rows.length,
        next_offset: offset + limit,
        counts: { nodes: rows.length, edges: 0, storylines: 0 },
      }),
    };
  };

  // 달력은 이 기기의 오늘을 보고 고를 수 있는 날(보관함이 시작된 9/7부터 어제까지)을 정한다. 시험 날짜를 9/27 낮으로 묶는다.
  // 시계만 묶고 타이머는 그대로 둔다. 화면이 기다리는 일은 진짜 시간으로 흐른다.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 8, 27, 12));
  });
  afterEach(() => vi.useRealTimers());

  const month = (name: string) => screen.findByRole("table", { name });
  const dayButton = async (day: string) => within(await month("September 2026"))
    .getByRole("button", { name: new RegExp(`September ${Number(day.slice(8))}, 2026`) });
  const showDay = async (day: string) => {
    await userEvent.click(await dayButton(day));
  };
  const daySection = () => screen.getByRole("region", { name: "Past days" });

  it("lists a past day's issues by the hour they were recorded", async () => {
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-22");

    const section = await waitFor(() => {
      const found = daySection();
      expect(within(found).getByText("11 PM · 20 issues")).toBeInTheDocument();
      return found;
    });
    expect(within(section).getByText("9월 22일 이슈 0")).toBeInTheDocument();
    // 다른 날은 섞이지 않는다.
    expect(within(section).queryByText("9월 23일 이슈 0")).not.toBeInTheDocument();
    expect(within(section).queryByText("9월 21일 이슈 0")).not.toBeInTheDocument();
  });

  it("reads the rest of that day when asked, and opens an issue's recorded links", async () => {
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-22");
    await waitFor(() => expect(within(daySection()).getByText(/issues so far/)).toBeInTheDocument());

    await userEvent.click(within(daySection()).getByRole("button", { name: "Load more of that day" }));

    await waitFor(() => expect(within(daySection()).getByText("80 issues last recorded that day.")).toBeInTheDocument());
    expect(within(daySection()).getByText("8 PM · 20 issues")).toBeInTheDocument();

    // 그날 이슈를 누르면 그때 기록된 연결을 본다. 보관함 상세는 검색 결과와 같은 자리에 나온다.
    const rows = within(daySection()).getAllByRole("button", { name: "Open" });
    await userEvent.click(rows[0]);

    expect(await screen.findByRole("heading", { level: 3, name: "상세 cluster-22-0" })).toBeInTheDocument();
  });

  it("says when nothing was recorded on the day, and when the archive has not reached it", async () => {
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-25");

    expect(await within(daySection()).findByText("The archive has not reached that day yet.")).toBeInTheDocument();

    await showDay("2026-09-10");

    expect(await within(daySection()).findByText("Nothing was recorded on that day.")).toBeInTheDocument();
  });

  it("says so for a quiet day between two recorded ones", async () => {
    // 9/22은 기록이 하루 통째로 비어 있다. 자리는 찾아지지만 그날 것은 한 건도 없다.
    const gapped = [...dayRows(23), ...dayRows(21)];
    stub({
      archive: (url: URL) => {
        if (url.searchParams.get("key") !== null) return pagedArchive(url);
        const offset = Number(url.searchParams.get("offset") ?? "0");
        const limit = Number(url.searchParams.get("limit") ?? "30");
        return {
          status: 200,
          body: makeArchiveSearch({
            issues: gapped.slice(offset, offset + limit),
            has_more: offset + limit < gapped.length,
            next_offset: offset + limit,
            counts: { nodes: gapped.length, edges: 0, storylines: 0 },
          }),
        };
      },
    });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-22");

    expect(await within(daySection()).findByText("Nothing was recorded on that day.")).toBeInTheDocument();
  });

  it("keeps reading when the first page holds only the following days", async () => {
    // 9/21은 160번째부터다. 찾은 자리(0)에서 받은 첫 100건은 9/23과 9/22뿐이다. 예전에는 여기서 아무것도 안 보였다.
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-21");

    expect(await within(daySection()).findByText("9월 21일 이슈 0")).toBeInTheDocument();
    expect(within(daySection()).queryByText("9월 22일 이슈 0")).not.toBeInTheDocument();
  });

  it("reads on through a batch of new records that arrived while it was looking", async () => {
    // 자리를 다 찾은 뒤, 첫 쪽을 받기 전에 수집이 한 바퀴 돌아 오늘 기록 800건이 맨 앞에 끼어든다.
    // 그날은 800건 뒤로 밀린다. 몇 쪽만 읽고 그만두면 "기록이 없다"고 잘못 말하게 된다.
    const fresh = Array.from({ length: 800 }, (_, index) => makeArchivedIssue({
      key: `fresh-${index}`,
      title: `새로 들어온 이슈 ${index}`,
      observed_at: new Date(2026, 8, 23, 23, 30).toISOString(),
    }));
    let pagesAsked = 0;
    stub({
      archive: (url: URL) => {
        if (url.searchParams.get("key") !== null) return pagedArchive(url);
        const limit = Number(url.searchParams.get("limit") ?? "30");
        if (limit > 1) pagesAsked += 1;
        const offset = Number(url.searchParams.get("offset") ?? "0");
        const rows = pagesAsked > 0 ? [...fresh, ...ROWS] : ROWS;
        return {
          status: 200,
          body: makeArchiveSearch({
            issues: rows.slice(offset, offset + limit),
            has_more: offset + limit < rows.length,
            next_offset: offset + limit,
            counts: { nodes: rows.length, edges: 0, storylines: 0 },
          }),
        };
      },
    });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-21");

    expect(await within(daySection()).findByText("9월 21일 이슈 0", undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(within(daySection()).queryByText("Nothing was recorded on that day.")).not.toBeInTheDocument();
  });

  it("offers a retry when looking up the day fails, and pressing the day again retries too", async () => {
    let failures = 2;
    stub({
      archive: (url: URL) => {
        if (url.searchParams.get("key") === null && failures > 0) {
          failures -= 1;
          return { status: 503, body: { error: "archive busy" } };
        }
        return pagedArchive(url);
      },
    });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-22");

    expect(await within(daySection()).findByText("archive busy")).toBeInTheDocument();
    await userEvent.click(within(daySection()).getByRole("button", { name: "Retry" }));
    expect(await within(daySection()).findByText("archive busy")).toBeInTheDocument();

    // 같은 날을 다시 눌러도 다시 찾는다.
    await showDay("2026-09-22");
    expect(await within(daySection()).findByText("9월 22일 이슈 0")).toBeInTheDocument();
  });

  it("moves to the opened issue, which sits above the day list", async () => {
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-22");
    const open = await within(daySection()).findAllByRole("button", { name: "Open" });

    await userEvent.click(open[3]);

    const detail = await screen.findByRole("region", { name: "Archived issue details" });
    await waitFor(() => expect(detail).toHaveFocus());
    expect(within(detail).getByRole("heading", { level: 3, name: "상세 cluster-22-3" })).toBeInTheDocument();
  });

  it("opens a calendar on this month, where only recorded days up to yesterday can be picked", async () => {
    const requests = stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    const september = await month("September 2026");

    // 보관함은 9/7부터이고, 오늘(9/27)은 위 지도가 보여 준다.
    expect(await dayButton("2026-09-06")).toBeDisabled();
    expect(await dayButton("2026-09-07")).toBeEnabled();
    expect(await dayButton("2026-09-26")).toBeEnabled();
    expect(await dayButton("2026-09-27")).toBeDisabled();
    expect(await dayButton("2026-09-30")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
    // 요일 머리는 일요일부터다. 9월 1일은 화요일 칸에 온다.
    expect(within(september).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["S", "M", "T", "W", "T", "F", "S"]);
    expect(within(september).getAllByRole("row")[1].querySelectorAll("td")[2]).toHaveTextContent("1");
    expect(archiveCalls(requests)).toHaveLength(0);

    await userEvent.click(await dayButton("2026-09-24"));

    expect(await dayButton("2026-09-24")).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(archiveCalls(requests).length).toBeGreaterThan(0));
  });

  it("moves between months with the arrows, or by picking one from the year's months", async () => {
    vi.setSystemTime(new Date(2026, 9, 3, 12));
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await month("October 2026");
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Previous month" }));
    await month("September 2026");
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Pick a month (showing September 2026)" }));
    const months = screen.getByRole("group", { name: "Months of 2026" });
    const current = within(months).getByRole("button", { name: "Sep" });
    // 달 목록을 열면 초점이 지금 달로 옮겨 가, 누른 단추가 사라져도 길을 잃지 않는다.
    expect(current).toHaveFocus();
    expect(current).toHaveAttribute("aria-pressed", "true");
    expect(within(months).getByRole("button", { name: "Aug" })).toBeDisabled();
    expect(within(months).getByRole("button", { name: "Nov" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous year" })).toBeDisabled();

    await userEvent.click(within(months).getByRole("button", { name: "Oct" }));

    const october = await month("October 2026");
    expect(screen.getByRole("button", { name: "Pick a month (showing October 2026)" })).toHaveFocus();
    // 10월 2일(어제)까지 고를 수 있고, 오늘인 3일부터는 안 된다.
    expect(within(october).getByRole("button", { name: /October 2, 2026/ })).toBeEnabled();
    expect(within(october).getByRole("button", { name: /October 3, 2026/ })).toBeDisabled();
  });

  it("closes an issue opened on one day when another day is picked", async () => {
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await showDay("2026-09-22");
    await userEvent.click((await within(daySection()).findAllByRole("button", { name: "Open" }))[0]);
    expect(await screen.findByRole("region", { name: "Archived issue details" })).toBeInTheDocument();

    await showDay("2026-09-21");

    expect(screen.queryByRole("region", { name: "Archived issue details" })).not.toBeInTheDocument();
  });

  it("sits at the very bottom of the page, after the archive", async () => {
    stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await screen.findByRole("heading", { level: 2, name: issueMapCopy.en.picture.title });

    const titles = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(titles.at(-1)).toBe("Past days");
    expect(titles.at(-2)).toBe(issueMapCopy.en.archive.title);
  });

  it("still lets a past day be looked up when the map cannot be loaded", async () => {
    stub({ map: { status: 500, body: { error: "map unavailable" } }, archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    expect(await screen.findByText("Unable to load Issue Map")).toBeInTheDocument();
    await showDay("2026-09-22");

    expect(await within(daySection()).findByText("11 PM · 20 issues")).toBeInTheDocument();
  });

  it("asks the archive nothing until a day is chosen", async () => {
    const requests = stub({ archive: pagedArchive });

    renderWithQuery(<IssueMapPage />);
    await month("September 2026");

    expect(archiveCalls(requests)).toHaveLength(0);
  });
});
