import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { DataBlock } from "@/components/DataBlock";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { headingSkips, termValue } from "@/test/outline";

/**
 * 화면 읽기 프로그램은 제목만 골라 건너뛰며 읽는다. 목차가 "화면 이름(h1) → 카드 제목(h2) → 카드 안 소제목(h3)"이
 * 되도록, 공용 부품이 어느 단계를 쓰는지 여기서 정해 둔다.
 */
describe("heading outline", () => {
  it("makes every card title a second-level heading", () => {
    render(<Card><CardHeader><CardTitle>Labeling</CardTitle></CardHeader></Card>);

    expect(screen.getByRole("heading", { level: 2, name: "Labeling" })).toHaveAttribute("data-slot", "card-title");
  });

  it("reads a number cell as a label and its value, not as a heading", () => {
    render(<DataBlock label="Labeled" value={5} />);

    // 예전에는 이름표가 h4라서, 제목 목록이 "Labeled", "Remaining" 같은 이름표로 가득 찼다.
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.getByRole("term")).toHaveTextContent("Labeled");
    expect(screen.getByRole("definition")).toHaveTextContent("5");
    expect(termValue("Labeled")).toBe("5");
  });

  it("finds a skipped level", () => {
    render(
      <Card>
        <CardHeader><CardTitle>Card</CardTitle></CardHeader>
        <CardContent><h4>Too deep</h4></CardContent>
      </Card>,
    );

    expect(headingSkips()).toEqual(["h2 → h4"]);
  });
});
