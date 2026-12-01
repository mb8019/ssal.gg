import { useMemo, useState, type PropsWithChildren } from "react";

import { NewsLabelingContext } from "./newsLabeling.context";

export const NewsLabelingProvider = ({ children }: PropsWithChildren) => {
  const [selectedSnapshotId, selectSnapshot] = useState<string | null>(null);
  const selection = useMemo(
    () => ({ selectedSnapshotId, selectSnapshot }),
    [selectedSnapshotId],
  );

  return <NewsLabelingContext.Provider value={selection}>{children}</NewsLabelingContext.Provider>;
};
