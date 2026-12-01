import { useLanguage } from "@/hooks/useLanguage";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { HistoryOverview } from "../components/HistoryOverview";
import { HistoryLatest } from "../components/HistoryLatest";
import { HistoryPhases } from "../components/HistoryPhases";
import { HistoryTimeline } from "../components/HistoryTimeline";
import { projectHistoryContent } from "../model/projectHistory";

// 서버에서 받아오는 것이 없는 정적인 글이라 조회 상태나 오류 화면이 필요 없다.
const ProjectHistoryPage = () => {
  const { copy } = useLanguage();
  const content = useScreenCopy(projectHistoryContent);

  return (
    <>
      <title>{`${copy.nav["project-history"]} | SSAL.GG`}</title>
      <HistoryLatest latest={content.latest} entries={content.entries} />
      <HistoryOverview overview={content.overview} />
      <HistoryPhases phases={content.phases} />
      <HistoryTimeline key={content.timeline.heading} timeline={content.timeline} entries={content.entries} />
    </>
  );
};

export default ProjectHistoryPage;
