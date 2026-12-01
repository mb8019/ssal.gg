import { getJson } from "@/lib/http";

import { readableDatabaseStatus, readableHealth } from "../model/readableStatus";
import type { DatabaseStatus, ServerHealth } from "../model/systemStatus.types";

// 받는 자리에서 모양을 채운다. 머리글의 상태 칩도 이 답을 읽어서, 값이 빠진 채로 넘기면 화면 전체가 멈춘다.
export const systemStatusApi = {
  health: async () => readableHealth(await getJson<ServerHealth>("/api/health")),
  database: async () => readableDatabaseStatus(await getJson<DatabaseStatus>("/api/database-status")),
};
