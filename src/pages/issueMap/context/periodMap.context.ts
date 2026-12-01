import { createContext } from "react";

import type { MapPeriod } from "../model/mapPeriod";

/**
 * 지금 그리는 지도가 지난 기간(주간·월간)의 것이면 그 기간, 실시간 지도면 null.
 *
 * 지난 기간의 지도는 같은 그림·같은 목록으로 그리지만 읽는 법이 다르다. 이슈의 수는 관심도가 아니라 그 기간에 관측된
 * 횟수이고, 시간 막대는 날짜별로만 나눈다. 그림과 스토리라인 목록의 안쪽까지 값을 일일이 넘기지 않고 여기서 읽는다.
 */
export const PeriodMapContext = createContext<MapPeriod | null>(null);
