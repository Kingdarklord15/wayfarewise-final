import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { TOKEN_KEY } from "../services/api";
import { authService } from "../services/authService";

const AuthContext = createContext(null);
const USER_KEY = "ww_user";

function decodeExp(token) {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000;
  } catch {
    return 0;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const t = localStorage.getItem(TOKEN_KEY);
    return t && decodeExp(t) > Date.now() ? t : null;
  });
  const [user, setUser] = useState(() => {
    try {
      return token ? JSON.parse(localStorage.getItem(USER_KEY) || "null") : null;
    } catch {
      return null;
    }
  });

  const persist = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!token) localStorage.removeItem(TOKEN_KEY);
    const onExpired = () => logout();
    window.addEventListener("ww:session-expired", onExpired);
    return () => window.removeEventListener("ww:session-expired", onExpired);
  }, [token, logout]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthed: Boolean(token),
      login: (p) => authService.login(p).then(persist),
      signup: (p) => authService.signup(p).then(persist),
      logout
    }),
    [user, token, persist, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
