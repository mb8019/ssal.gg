import { postJson } from "@/lib/http";

import type {
  FeedbackPayload,
  FeedbackResponse,
  SearchPayload,
  SearchResult,
} from "../model/search.types";

export const searchApi = {
  search: (payload: SearchPayload) => postJson<SearchResult>("/api/search", payload),
  saveFeedback: (payload: FeedbackPayload) => postJson<FeedbackResponse>("/api/feedback", payload),
};
