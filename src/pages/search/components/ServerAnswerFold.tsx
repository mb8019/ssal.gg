import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { searchCopy } from "../i18n/search.copy";

/**
 * 서버 검색이 근거를 하나도 못 찾았을 때 그 답을 접어 둔다. 서버 검색은 준비된 자료만 찾아서, 뉴스를 찾으면 대개
 * "근거를 찾지 못했다"는 답과 빈 출처 카드가 뉴스 목록 아래로 길게 이어졌다. 한 줄로 사정을 알리고, 보고 싶으면 편다.
 */
export const ServerAnswerFold = ({ children }: { children: ReactNode }) => {
  const screen = useScreenCopy(searchCopy);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">{screen.serverFold.title}</CardTitle>
          <CardDescription className="mt-1">{screen.serverFold.note}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" size="sm" className="w-fit" aria-expanded={open} onClick={() => setOpen((now) => !now)}>
            <ChevronRight aria-hidden="true" className={`size-4 transition-transform${open ? " rotate-90" : ""}`} />
            {open ? screen.serverFold.hide : screen.serverFold.show}
          </Button>
        </CardContent>
      </Card>
      {open && children}
    </>
  );
};
