import { Link } from "react-router-dom";

import { buttonVariants } from "@/components/ui/button";
import { homeHref } from "@/config/navigation";
import { useAudience } from "@/hooks/useAudience";
import { useLanguage } from "@/hooks/useLanguage";

// 앱 틀(AppLayout)이 이미 <main>과 머리글의 <h1>을 두므로, 여기서는 그 안에 들어가는 한 칸으로만 그린다.
// <main>과 <h1>이 둘씩 생기면 화면 읽기 프로그램이 본문과 제목을 헷갈린다.
const NotFoundPage = () => {
  const { copy } = useLanguage();
  const home = homeHref(useAudience());

  return (
    <div className="flex min-h-[calc(100svh-3.5rem)] items-center justify-center px-5 py-12 text-center">
      <title>{`${copy.notFound.title} | SSAL.GG`}</title>
      <section aria-labelledby="not-found-title">
        <p className="text-sm font-medium text-muted-foreground">{copy.notFound.code}</p>
        <h2 id="not-found-title" className="mt-3 text-2xl font-semibold tracking-tight">
          {copy.notFound.title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {copy.notFound.description}
        </p>
        <Link to={home} className={`${buttonVariants()} mt-6`}>
          {copy.notFound.back}
        </Link>
      </section>
    </div>
  );
};

export default NotFoundPage;
