import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithQuery } from "@/test/renderWithQuery";
import { readPublication } from "@/lib/publication";
import { PublicationNotice } from "./PublicationNotice";

const publication = { generation_id: "one", generated_at: "2026-11-17T03:05:00Z",
  ranking_generated_at: "2026-11-17T03:04:00Z", map_updated_at: "2026-11-17T03:00:00Z",
  stale: false, refreshing: false, last_refresh_failed: false };

describe("PublicationNotice", () => {
  it("shows the older source time, not the later publication time", () => {
    const { container } = renderWithQuery(<PublicationNotice publication={publication} />, { language: "ko" });
    expect(screen.getByRole("status")).toHaveTextContent("저장된 정상 결과");
    expect(container.querySelector("time")).toHaveAttribute("datetime", publication.map_updated_at);
  });
  it("keeps failure visible even while retrying", () => {
    renderWithQuery(<PublicationNotice publication={{ ...publication, stale: true }} refreshing />, { language: "en" });
    expect(screen.getByRole("status")).toHaveTextContent("Refresh delayed");
  });
  it("shows a failed refetch without hiding the cached result", () => {
    renderWithQuery(<><PublicationNotice failed /><p>cached map</p></>, { language: "ja" });
    expect(screen.getByRole("status")).toHaveTextContent("直前の正常な結果");
    expect(screen.getByText("cached map")).toBeInTheDocument();
  });
  it("does not invent a completed snapshot for legacy or malformed responses", () => {
    renderWithQuery(<PublicationNotice publication={{ stale: false }} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  it("projects only the supported fields and rejects malformed dates", () => {
    expect(readPublication({ ...publication, private_payload: "unused" })).toEqual(publication);
    expect(readPublication({ ...publication, map_updated_at: "wrong" })).toBeUndefined();
    expect(readPublication({ ...publication, stale: "false" })).toBeUndefined();
  });
});
