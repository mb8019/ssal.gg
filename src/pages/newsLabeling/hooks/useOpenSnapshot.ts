import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useNewsLabelingContext } from "../context/newsLabeling.context";

const LABELING_PATH = "/news-labeling/labeling";
const REVIEW_WORKSPACE_ID = "review-workspace";

export const useOpenSnapshot = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { selectSnapshot } = useNewsLabelingContext();

  return useCallback((snapshotId: string) => {
    selectSnapshot(snapshotId);

    // 같은 라우트에서는 location이 그대로라 hash navigation이 스크롤을 다시 트리거하지
    // 못한다. 대상 element는 이미 mount되어 있으므로 직접 스크롤한다.
    if (location.pathname === LABELING_PATH) {
      const target = document.getElementById(REVIEW_WORKSPACE_ID);

      if (target) {
        target.scrollIntoView({ block: "start" });
        return;
      }
    }

    // 다른 라우트에서 진입하거나 대상이 아직 없으면 hash로 넘긴다.
    // AppLayout의 useHashScroll이 mount를 기다렸다가 스크롤한다.
    navigate(`${LABELING_PATH}#${REVIEW_WORKSPACE_ID}`);
  }, [location.pathname, navigate, selectSnapshot]);
};