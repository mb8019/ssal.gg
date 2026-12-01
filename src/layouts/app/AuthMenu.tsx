import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";

import { LoginDialog } from "./LoginDialog";
import { SignUpDialog } from "./SignUpDialog";

export const AuthMenu = () => {
  const { user, logIn, signUp, logOut } = useAuth();
  const { copy } = useLanguage();
  const [loginOpen, setLoginOpen] = useState(false);
  const [signUpOpen, setSignUpOpen] = useState(false);

  if (user) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button type="button" variant="ghost" size="sm" />}
        >
          <span className="max-w-32 truncate">{user.nickname}</span>
          <ChevronDown aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          {/* 마이페이지 화면은 아직 없다. 라우트가 생기면 이 항목을 Link로 바꾼다. */}
          <DropdownMenuItem disabled>{copy.auth.myPage}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={logOut}>{copy.auth.logOut}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const handleLogIn = (nickname: string) => {
    logIn(nickname);
    setLoginOpen(false);
  };

  const handleSignUp = (nickname: string) => {
    signUp(nickname);
    setSignUpOpen(false);
  };

  return (
    <>
      {/* 두 버튼은 서로 다른 variant를 쓰되 둘 다 테마 토큰을 따르므로 라이트/다크 배경에 맞춰 바뀐다. */}
      <Button type="button" variant="outline" size="sm" onClick={() => setLoginOpen(true)}>
        {copy.auth.logIn}
      </Button>
      <Button type="button" size="sm" onClick={() => setSignUpOpen(true)}>
        {copy.auth.signUp}
      </Button>

      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} onSubmit={handleLogIn} />
      <SignUpDialog open={signUpOpen} onOpenChange={setSignUpOpen} onSubmit={handleSignUp} />
    </>
  );
};
