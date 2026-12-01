import { useRef, useState, type FormEvent } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/hooks/useLanguage";
import { checkAdminSignIn, rememberInBrowser } from "@/lib/adminSignIn";

type Problem = "empty" | "wrong" | "unreachable";

/**
 * 관리자 로그인 화면. 관리자 앱을 열었는데 이 빌드에서 로그인을 확인한 적이 없으면 관리자 화면 대신 이것이 뜬다.
 *
 * 적어 넣은 아이디·비밀번호는 서버에 물어 확인한다(lib/adminSignIn.ts). 맞으면 onSignedIn을 부르고, 그때부터
 * 관리자 화면이 그려진다. 틀리면 그 자리에서 알리고 비밀번호 칸만 비운다.
 */
export const AdminSignIn = ({ expired, onSignedIn }: {
  /** 로그인해 있다가 서버가 로그인을 거절해서 다시 온 것인지. */
  expired: boolean;
  onSignedIn: () => void;
}) => {
  const { copy } = useLanguage();
  const words = copy.app.adminSignIn;
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const passwordBox = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (checking) return;

    const who = name.trim();
    if (!who || !password) {
      setProblem("empty");
      return;
    }

    setChecking(true);
    setProblem(null);
    const outcome = await checkAdminSignIn(who, password);
    if (outcome === "ok") {
      await rememberInBrowser(who, password);
      onSignedIn();
      return;
    }

    setChecking(false);
    setProblem(outcome);
    if (outcome === "wrong") {
      setPassword("");
      passwordBox.current?.focus();
    }
  };

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4">
      <title>{`${words.title} | SSAL.GG`}</title>
      <Card className="w-full max-w-sm">
        <CardHeader>
          {/* 이 화면에는 머리글이 없어서 카드의 제목이 화면의 제목이다. */}
          <h1 data-slot="card-title" className="font-heading text-xl leading-normal font-bold">{words.title}</h1>
          <CardDescription>{expired ? words.expired : words.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={(event) => { void submit(event); }} noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="admin-sign-in-name">{words.name}</Label>
              <Input
                id="admin-sign-in-name"
                value={name}
                onChange={(event) => { setName(event.target.value); setProblem(null); }}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="admin-sign-in-password">{words.password}</Label>
              <Input
                ref={passwordBox}
                id="admin-sign-in-password"
                type="password"
                value={password}
                onChange={(event) => { setPassword(event.target.value); setProblem(null); }}
                autoComplete="current-password"
              />
            </div>

            {problem && <p role="alert" className="text-sm text-destructive">{words[problem]}</p>}

            <Button type="submit" disabled={checking}>{checking ? words.checking : words.submit}</Button>
            {/* 유저 앱은 따로 켜지는 앱이라 주소를 새로 연다(lib/leave.ts). */}
            <a href="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>{words.toUser}</a>
          </form>
        </CardContent>
      </Card>
    </main>
  );
};
