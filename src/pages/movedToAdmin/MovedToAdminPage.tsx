import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ADMIN_BASE } from "@/config/audience";
import { useLanguage } from "@/hooks/useLanguage";
import { leaveTo } from "@/lib/leave";

/**
 * 유저 앱에서 관리자 화면의 예전 주소(/dashboard, /trend-monitor 같은 것)를 열었을 때.
 * 관리자 화면은 /admin 뒤로 옮겼다. 저장해 둔 주소나 예전 링크로 온 사람을 같은 화면의 새 주소로 보낸다.
 * 저절로 옮겨 가지 않을 때를 위해 링크도 둔다.
 */
const MovedToAdminPage = () => {
  const { copy } = useLanguage();
  const location = useLocation();
  const target = `${ADMIN_BASE}${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    leaveTo(target);
  }, [target]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.app.movedToAdmin.title}</CardTitle>
        <CardDescription>{copy.app.movedToAdmin.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <a href={target} className={buttonVariants({ variant: "outline", size: "sm", className: "w-fit" })}>
          {copy.app.movedToAdmin.open}
        </a>
      </CardContent>
    </Card>
  );
};

export default MovedToAdminPage;
