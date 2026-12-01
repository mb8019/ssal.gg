import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { makeIssueMap } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";

import { issueMapCopy } from "../i18n/issueMap.copy";
import { MapOverview } from "./MapOverview";

const copy = issueMapCopy.ko;
const scope = /이 지도에는/;

describe("MapOverview", () => {
  it("shows the loaded counts and says what they count when the map was only partly loaded", () => {
    renderWithQuery(<MapOverview map={makeIssueMap()} />, { language: "ko" });

    expect(screen.getByText(copy.map.scope({ issues: "1,600", links: "3,883", storylines: "125", shown: "2" }))).toBeInTheDocument();
    expect(screen.queryByText("2 / 1600")).not.toBeInTheDocument();
  });

  it("adds no sentence when the whole map was loaded", () => {
    renderWithQuery(
      <MapOverview map={makeIssueMap({ has_more_nodes: false, total_node_count: 2, total_edge_count: 1, total_storyline_count: 1 })} />,
      { language: "ko" },
    );

    expect(screen.queryByText(scope)).not.toBeInTheDocument();
  });

  it("leaves the scope to the period note on a past period's map", () => {
    renderWithQuery(<MapOverview map={makeIssueMap()} periodTitle="2026년 10월" />, { language: "ko" });

    expect(screen.getByText(copy.period.note({ shown: 2, total: 1600 }))).toBeInTheDocument();
    expect(screen.queryByText(scope)).not.toBeInTheDocument();
  });
});
