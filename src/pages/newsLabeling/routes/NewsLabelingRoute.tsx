import { Outlet } from "react-router-dom";

import { LabelingSteps } from "../components/LabelingSteps";
import { NewsLabelingProvider } from "../context/NewsLabelingProvider";

// 세 화면 모두 맨 위에 순서 안내(라벨 달기 → 학습 → 관리)를 둔다.
export const NewsLabelingRoute = () => (
  <NewsLabelingProvider>
    <LabelingSteps />
    <Outlet />
  </NewsLabelingProvider>
);
