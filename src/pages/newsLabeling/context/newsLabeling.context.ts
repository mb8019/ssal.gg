import { createContext, useContext, type Dispatch, type SetStateAction } from "react";

export type NewsLabelingSelectionState = {
  selectedSnapshotId: string | null;
  selectSnapshot: Dispatch<SetStateAction<string | null>>;
};

export const NewsLabelingContext = createContext<NewsLabelingSelectionState | null>(null);

export const useNewsLabelingContext = () => {
  const context = useContext(NewsLabelingContext);

  if (!context) {
    throw new Error("useNewsLabelingContext must be used within NewsLabelingProvider.");
  }

  return context;
};
