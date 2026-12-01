import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import { makeAuditEvent, makeRater } from "@/test/fixtures";
import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { NewsLabelingProvider } from "../context/NewsLabelingProvider";
import ManagementPage from "./ManagementPage";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

const MANAGEMENT_PATH = "/news-labeling/management";

type Reply = { status: number; body: unknown };

const stub = ({
  raters,
  audit,
  saveRater,
}: {
  raters?: Reply | (() => Reply);
  audit?: Reply;
  saveRater?: Reply;
} = {}) => {
  // 저장에 성공하면 서버 목록도 늘어난다. 성공 응답만 흉내내고 목록을 그대로 두면
  // 뒤따르는 재조회가 방금 저장한 사람을 지워 버려, 실제와 다른 상황을 시험하게 된다.
  const serverRaters = [makeRater()];
  const saved = makeRater({ rater_id: "reviewer-2", display_name: "박신입" });

  return stubFetch((url) => {
    // 저장 경로(/api/news-label-rater)가 목록 경로의 접두사이므로 목록부터 가른다.
    if (url.includes("/api/news-label-raters")) {
      const reply = raters ?? { status: 200, body: { count: serverRaters.length, raters: [...serverRaters] } };
      return typeof reply === "function" ? reply() : reply;
    }
    if (url.includes("/api/news-label-audit")) return audit ?? { status: 200, body: { count: 1, events: [makeAuditEvent()] } };
    if (url.includes("/api/news-label-rater")) {
      if (saveRater) return saveRater;
      serverRaters.push(saved);
      return { status: 200, body: { status: "ok", rater: saved } };
    }
    return undefined;
  });
};

const LocationProbe = () => {
  const location = useLocation();
  return <span data-testid="location">{`${location.pathname}${location.hash}`}</span>;
};

const renderPage = (initialEntries = [MANAGEMENT_PATH]) => renderWithQuery(
  <NewsLabelingProvider><LocationProbe /><ManagementPage /></NewsLabelingProvider>,
  { initialEntries },
);

// 평가자 칸은 접혀 있다. 드물게 쓰는 칸이라 눌러야 펴진다.
const openRaterForm = async (name = "Add or change a rater") => {
  await userEvent.click(await screen.findByRole("button", { name }));
};

const fillRaterForm = async ({ id = "reviewer-2", name = "박신입", score = "0.9" } = {}) => {
  if (!screen.queryByLabelText("Rater ID")) await openRaterForm();
  await userEvent.type(await screen.findByLabelText("Rater ID"), id);
  await userEvent.type(screen.getByLabelText("Display name"), name);
  if (score) await userEvent.type(screen.getByLabelText("Calibration score"), score);
};

describe("ManagementPage loading", () => {
  it("shows the error state when nothing could be loaded", async () => {
    stub({
      raters: { status: 500, body: { error: "raters unavailable" } },
      audit: { status: 500, body: { error: "audit unavailable" } },
    });

    renderPage();

    expect(await screen.findByText("Unable to load Management")).toBeInTheDocument();
  });

  it("shows the raters and the audit log once loaded", async () => {
    stub();

    renderPage();

    expect(await screen.findByText("김리뷰")).toBeInTheDocument();
    expect(screen.getByText("reviewer-1 · Annotator · 7 labels · 2 gold")).toBeInTheDocument();
    expect(screen.getByText("Weight 0.80")).toBeInTheDocument();
    expect(screen.getByText("Label Saved")).toBeInTheDocument();
  });

  it("marks a rater who is no longer active", async () => {
    stub({ raters: { status: 200, body: { count: 1, raters: [makeRater({ active: false })] } } });

    renderPage();

    expect(await screen.findByText("Inactive")).toBeInTheDocument();
  });

  it("says so when either list is empty", async () => {
    stub({
      raters: { status: 200, body: { count: 0, raters: [] } },
      audit: { status: 200, body: { count: 0, events: [] } },
    });

    renderPage();

    expect(await screen.findByText("No raters found.")).toBeInTheDocument();
    expect(screen.getByText("No audit events yet.")).toBeInTheDocument();
  });

  it("keeps the page when only the audit log fails", async () => {
    stub({ audit: { status: 500, body: { error: "audit unavailable" } } });

    renderPage();

    // 한쪽만 실패하면 전체를 오류 화면으로 바꾸지 않고 남은 쪽은 계속 쓸 수 있어야 한다.
    expect(await screen.findByText("김리뷰")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("audit unavailable");
    expect(screen.queryByText("Unable to load Management")).not.toBeInTheDocument();
  });
});

describe("ManagementPage rater form", () => {
  it("keeps the form folded until asked for, below the list of raters", async () => {
    stub();

    renderPage();
    await screen.findByText("김리뷰");

    expect(screen.queryByLabelText("Rater ID")).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Add or change a rater" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Rater ID")).toBeInTheDocument();
    expect(screen.getByText(/combined, each counting as much as their weight/)).toBeInTheDocument();
  });

  it("posts the reviewer settings", async () => {
    const requests = stub();

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm();
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    const posted = requests.find((request) => request.method === "POST");
    expect(posted?.body).toEqual({
      rater_id: "reviewer-2",
      display_name: "박신입",
      role: "annotator",
      calibration_score: 0.9,
      active: true,
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Rater settings saved.");
  });

  it("shows the chosen role by its name, not the value it sends", async () => {
    stub();

    renderPage();
    await screen.findByText("김리뷰");
    await openRaterForm();

    // 서버에는 annotator를 보내지만, 칸에는 목록과 같은 이름이 보여야 한다.
    expect(screen.getByRole("combobox", { name: "Role" })).toHaveTextContent("Annotator");
  });

  it("sends no calibration score when the box is left empty", async () => {
    const requests = stub();

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm({ score: "" });
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    const posted = requests.find((request) => request.method === "POST");
    expect((posted?.body as { calibration_score: number | null }).calibration_score).toBeNull();
  });

  it("records a reviewer who is being switched off", async () => {
    const requests = stub();

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm();
    await userEvent.click(screen.getByRole("checkbox", { name: "Active rater" }));
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    const posted = requests.find((request) => request.method === "POST");
    expect((posted?.body as { active: boolean }).active).toBe(false);
  });

  it("adds the saved rater to the list without waiting for the refetch", async () => {
    stub();

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm();
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    expect(await screen.findByText("박신입")).toBeInTheDocument();
  });

  it("clears the form so the same reviewer is not added twice", async () => {
    stub();

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm();
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    await screen.findByRole("status");
    expect(screen.getByLabelText("Rater ID")).toHaveValue("");
    expect(screen.getByLabelText("Display name")).toHaveValue("");
  });

  it("shows the save failure without discarding the loaded screen", async () => {
    stub({ saveRater: { status: 500, body: { error: "rater store unavailable" } } });

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm();
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("rater store unavailable");
    expect(screen.getByText("Rater weights")).toBeInTheDocument();
    expect(screen.queryByText("Unable to load Management")).not.toBeInTheDocument();
  });

  it("tells the user a save succeeded even when the refetch behind it fails", async () => {
    let raterCalls = 0;
    stub({
      raters: () => {
        raterCalls += 1;
        return raterCalls === 1
          ? { status: 200, body: { count: 1, raters: [makeRater()] } }
          : { status: 500, body: { error: "raters unavailable" } };
      },
    });

    renderPage();
    await screen.findByText("김리뷰");
    await fillRaterForm();
    await userEvent.click(screen.getByRole("button", { name: "Save rater" }));

    // 저장을 실패로 오인해 다시 누르게 만들면 안 된다.
    expect(await screen.findByText(/The action finished, but the screen couldn't be refreshed/))
      .toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("ManagementPage audit log", () => {
  it("hands an audited snapshot over to Labeling", async () => {
    stub();

    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open snapshot" }));

    // 다른 라우트에서는 hash로 넘겨 AppLayout이 mount 후 스크롤하게 한다.
    expect(screen.getByTestId("location")).toHaveTextContent("/news-labeling/labeling#review-workspace");
  });

  it("offers no snapshot link for an event that has none", async () => {
    stub({
      audit: {
        status: 200,
        body: { count: 1, events: [makeAuditEvent({ event_type: "rater_updated", snapshot_id: undefined, title: undefined })] },
      },
    });

    renderPage();

    expect(await screen.findByText("Rater Updated")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open snapshot" })).not.toBeInTheDocument();
  });
});

describe("ManagementPage in another language", () => {
  it("manages raters in Korean", async () => {
    stub();

    renderWithQuery(
      <NewsLabelingProvider><ManagementPage /></NewsLabelingProvider>,
      { initialEntries: [MANAGEMENT_PATH], language: "ko" },
    );

    expect(await screen.findByText("평가자 가중치")).toBeInTheDocument();
    expect(screen.getByText("변경 기록")).toBeInTheDocument();
    // 역할 이름은 우리가 붙인 말이라 번역된다.
    expect(screen.getByText(/라벨러 · 라벨/)).toBeInTheDocument();

    await openRaterForm("평가자 추가·수정");
    await userEvent.type(screen.getByLabelText("평가자 ID"), "reviewer-2");
    await userEvent.type(screen.getByLabelText("표시 이름"), "박신입");
    await userEvent.click(screen.getByRole("button", { name: "평가자 저장" }));

    expect(await screen.findByRole("status")).toHaveTextContent("평가자 설정을 저장했어요.");
  });

  it("names the kinds of record the server keeps in Korean", async () => {
    stub({
      audit: {
        status: 200,
        body: {
          count: 2,
          events: [
            makeAuditEvent({ event_id: "e1", event_type: "gold_label_locked" }),
            makeAuditEvent({ event_id: "e2", event_type: "brand_new_event" }),
          ],
        },
      },
    });

    renderWithQuery(
      <NewsLabelingProvider><ManagementPage /></NewsLabelingProvider>,
      { initialEntries: [MANAGEMENT_PATH], language: "ko" },
    );

    expect(await screen.findByText("확정 라벨로 고정")).toBeInTheDocument();
    // 뜻을 모르는 종류는 번역하지 않고 읽을 수 있게만 다듬는다.
    expect(screen.getByText("Brand New Event")).toBeInTheDocument();
    expect(screen.queryByText("Gold Label Locked")).not.toBeInTheDocument();
  });
});
