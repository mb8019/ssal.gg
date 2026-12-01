import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithQuery } from "@/test/renderWithQuery";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { useRelationFeedback } from "./useRelationFeedback";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

/** 화면은 토큰이 없으면 저장 버튼을 잠근다. 그 잠금을 건너뛰고 저장을 부르는 경우를 직접 만든다. */
const Probe = () => {
  const feedback = useRelationFeedback();
  return (
    <>
      <button
        type="button"
        onClick={() => void feedback.save({ source: "cluster-1", target: "cluster-2", verdict: "withdrawn", note: "" }).catch(() => {})}
      >
        save without a token
      </button>
      {feedback.saveError && <p role="alert">{feedback.saveError}</p>}
    </>
  );
};

describe("useRelationFeedback", () => {
  it("says why nothing was saved when there is no session token yet", async () => {
    const requests = stubFetch(() => undefined);

    renderWithQuery(<Probe />);
    await userEvent.click(screen.getByRole("button", { name: "save without a token" }));

    // 예전에는 아무 요청도 아무 말도 없이 끝나서, 눌렀는데 왜 그대로인지 알 수 없었다.
    expect(await screen.findByRole("alert")).toHaveTextContent("You can save once the earlier answers have loaded.");
    expect(requests).toHaveLength(0);
  });
});
