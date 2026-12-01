import type { PropsWithChildren } from "react";

import type { Audience } from "@/config/audience";

import { AudienceContext } from "./audience.context";

export const AudienceProvider = ({ audience, children }: PropsWithChildren<{ audience: Audience }>) => (
  <AudienceContext value={audience}>{children}</AudienceContext>
);
