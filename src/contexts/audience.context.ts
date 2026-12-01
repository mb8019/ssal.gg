import { createContext } from "react";

import type { Audience } from "@/config/audience";

/**
 * 지금 앱이 유저용인지 관리자용인지. App이 주소를 보고 정해 넣는다.
 *
 * 넣어 주는 곳이 없으면 "admin"이다. 화면 하나만 따로 그리는 시험들은 모든 기능이 다 있는 화면을 본다.
 * 앱은 늘 App.tsx에서 값을 넣으므로, 유저에게 관리자 기능이 이 기본값 때문에 보이는 일은 없다.
 */
export const AudienceContext = createContext<Audience>("admin");
