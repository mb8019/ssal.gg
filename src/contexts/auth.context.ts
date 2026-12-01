import { createContext, useContext } from "react";

export type AuthUser = {
  nickname: string;
};

export type AuthState = {
  user: AuthUser | null;
  logIn: (nickname: string) => void;
  signUp: (nickname: string) => void;
  logOut: () => void;
};

export const AuthContext = createContext<AuthState | null>(null);

export const useAuthContext = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuthContext must be used within AuthProvider.");
  }

  return context;
};
