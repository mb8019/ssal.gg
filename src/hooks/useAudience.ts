import { useContext } from "react";

import { USER_FEATURES, type UserFeature } from "@/config/audience";
import { AudienceContext } from "@/contexts/audience.context";

/** 지금 앱이 유저용("user")인지 관리자용("admin")인지(config/audience.ts). */
export const useAudience = () => useContext(AudienceContext);

/** 이 화면에서 그 기능을 쓸 수 있는지. 관리자 앱은 모두 쓰고, 유저 앱은 서버가 유저에게 연 것만 쓴다(USER_FEATURES). */
export const useCanUse = (feature: UserFeature) => useAudience() === "admin" || USER_FEATURES[feature];
