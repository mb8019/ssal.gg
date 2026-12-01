import { NavLink, useLocation } from "react-router-dom";

import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { cn } from "@/lib/utils";

import { newsLabelingCopy } from "../i18n/newsLabeling.copy";

const STEPS = [
  { id: "labeling", href: "/news-labeling/labeling" },
  { id: "training", href: "/news-labeling/training" },
  { id: "management", href: "/news-labeling/management" },
] as const;

/**
 * 뉴스 라벨링 세 화면의 순서와 하는 일. 세 화면 맨 위에 같이 둔다(routes/NewsLabelingRoute.tsx).
 * 사람이 라벨을 붙이고(1) → 그 라벨로 모델을 학습해 사람과 갈린 곳을 보고(2) → 라벨 단 사람의 가중치를 관리한다(3).
 * 메뉴에는 이름만 있어서 무엇부터 해야 하는지, 화면마다 무엇을 하는지 알 수 없었다.
 *
 * 휴대폰에서는 세 칸에 설명까지 넣으면 칸마다 네댓 줄이 된다. 이름만 두고 지금 화면의 설명을 아래 한 줄로 적는다.
 * 칸이 좁아 번호 옆에 이름을 두면 "라벨 달 / 기"처럼 낱말 가운데가 끊겨서, 휴대폰에서는 번호를 이름 위에 두고
 * 글자와 여백을 조금 줄인다(영어 "Management"도 한 줄에 든다).
 */
export const LabelingSteps = () => {
  const { copy } = useLanguage();
  const screen = useScreenCopy(newsLabelingCopy);
  const { pathname } = useLocation();
  const current = STEPS.find((step) => pathname.startsWith(step.href));

  return (
    <nav aria-label={screen.steps.label}>
      <ol className="grid grid-cols-3 gap-2 border-b sm:gap-4">
        {STEPS.map((step, index) => (
          <li key={step.id}>
            <NavLink
              to={step.href}
              className={({ isActive }) => cn(
                "group flex h-full flex-col items-start gap-1 border-b-2 border-transparent px-1 py-2 transition-colors hover:border-input sm:flex-row sm:gap-2 sm:px-2 sm:py-3",
                isActive && "border-primary text-primary hover:border-primary",
              )}
            >
              <span
                aria-hidden="true"
                className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground group-aria-[current=page]:text-primary sm:mt-0.5"
              >
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold break-keep sm:text-sm">{copy.nav[step.id]}</span>
                <span className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{screen.steps[step.id]}</span>
              </span>
            </NavLink>
          </li>
        ))}
      </ol>
      {current && <p className="mt-2 text-xs text-muted-foreground sm:hidden">{screen.steps[current.id]}</p>}
    </nav>
  );
};
