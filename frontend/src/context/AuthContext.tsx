import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, token } from "../api/client";
import type { User } from "../api/types";

interface Auth {
  user: User | null;
  loading: boolean;
  notice: string;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  setUser(user: User): void;
}
const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => !!token.get());
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const expired = () => {
      token.clear();
      setUser(null);
      setNotice("Your session has ended. Please sign in again.");
    };
    window.addEventListener("session-expired", expired);
    // Restores the session after a browser refresh.
    if (token.get()) {
      api
        .get<User>("/auth/me")
        .then(setUser)
        .catch((e: ApiError) => e.status !== 401 && setNotice(e.message))
        .finally(() => setLoading(false));
    }
    return () => window.removeEventListener("session-expired", expired);
  }, []);

  async function login(email: string, password: string) {
    const res = await api.post<{ token: string; user: User }>("/auth/login", { email, password });
    token.set(res.token);
    setNotice("");
    setUser(res.user);
  }

  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    token.clear();
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, notice, login, logout, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
