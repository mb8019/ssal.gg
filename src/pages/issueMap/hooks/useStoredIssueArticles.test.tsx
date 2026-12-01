import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { STORED_BATCH, useStoredIssueArticles } from "./useStoredIssueArticles";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const Probe = ({ keys }: { keys: string[] }) => {
  const articles = useStoredIssueArticles(true, keys);
  if (articles.loading) return <p>loading</p>;
  return <ul>{[...new Set(keys)].map((key) => <li key={key}>{`${key}: ${articles.articlesFor(key).map((article) => article.title).join(", ")}`}</li>)}</ul>;
};

/** 묻는 이슈마다 기사 한 건을 주는 서버. */
const server = () => stubFetch((url) => {
  const asked = new URL(url, "http://localhost").searchParams;
  if (asked.get("articles") !== "1") return undefined;
  return {
    status: 200,
    body: {
      issues: asked.getAll("issue_key").map((key) => ({
        issue_key: key,
        status: "available",
        articles: [{ url: `https://x.test/${key}`, title: `${key} 기사`, source_name: "KBS", time: "2026-11-05T01:00:00Z" }],
      })),
    },
  };
});

describe("useStoredIssueArticles", () => {
  /** 큰 스토리라인을 펼쳐도 한 번에 몰아 묻지 않는다. 스무 개씩 나눠 차례로 묻고, 겹친 이슈는 한 번만 묻는다. */
  it("asks for many issues twenty at a time, each only once", async () => {
    const requests = server();
    const keys = Array.from({ length: STORED_BATCH + 5 }, (_, index) => `k${String(index).padStart(2, "0")}`);

    renderWithQuery(<Probe keys={[...keys, keys[0]]} />);

    expect(await screen.findByText("k24: k24 기사")).toBeInTheDocument();
    expect(screen.getByText("k00: k00 기사")).toBeInTheDocument();
    const asked = requests.map((request) => new URL(request.url, "http://localhost").searchParams.getAll("issue_key"));
    expect(asked.map((batch) => batch.length)).toEqual([STORED_BATCH, 5]);
    expect(asked.flat()).toEqual(keys);
  });

  it("asks nothing when there is no issue to ask about", () => {
    const requests = server();

    renderWithQuery(<Probe keys={[]} />);

    expect(requests).toHaveLength(0);
  });
});
