import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { Platform } from "react-native";
import { api, ApiError, errorMessage, normalizeApiUrl, setApiToken, setApiUrl, setUnauthorizedHandler } from "@/lib/api";
import { readToken, saveToken } from "@/lib/token-storage";
import { readApiUrl, saveApiUrl } from "@/lib/api-url-storage";
export type MobileUser = { id: number; name: string; email: string; roles: string[]; canReview: boolean; joinedAt: string };
const AuthContext = createContext<{
  user: MobileUser | null; loading: boolean; error: string;
  restore: () => Promise<void>; signIn: (email: string, password: string, apiUrl: string) => Promise<void>;
  changeServer: () => Promise<void>;
  signOut: () => Promise<void>; setUser: (user: MobileUser) => void;
} | null>(null);
export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const restore = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const storedUrl = await readApiUrl();
      if (storedUrl) setApiUrl(storedUrl);
      const stored = await readToken();
      setApiToken(stored);
      if (stored) setUser((await api<{ data: MobileUser }>("/me")).data);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        setApiToken(null); setUser(null);
        await saveToken(null).catch(() => {});
      } else setError(errorMessage(failure));
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setApiToken(null); setUser(null);
      void saveToken(null).catch(() => {});
    });
    let active = true;
    void Promise.resolve().then(() => { if (active) void restore(); });
    return () => { active = false; setUnauthorizedHandler(undefined); };
  }, [restore]);
  async function changeServer() {
    setLoading(true);
    try {
      await saveToken(null);
      setApiToken(null); setUser(null); setError("");
    } catch { setError("Sesi tidak dapat dihapus. Periksa izin penyimpanan perangkat, lalu coba lagi."); }
    finally { setLoading(false); }
  }
  async function signIn(email: string, password: string, apiUrl: string) {
    const nextUrl = normalizeApiUrl(apiUrl);
    // Clear the old session before persisting another server, including after an offline restore.
    try {
      await saveToken(null);
      setApiToken(null);
      await saveApiUrl(nextUrl);
    } catch { throw new Error("URL API tidak dapat disimpan. Periksa izin penyimpanan perangkat, lalu coba lagi."); }
    setApiUrl(nextUrl);
    const result = await api<{ token: string; user: MobileUser }>("/auth/login", {
      method: "POST", body: { email: email.trim(), password, device_name: `PresensiMobile ${Platform.OS}` },
    });
    setApiToken(result.token);
    try { await saveToken(result.token); }
    catch {
      await api("/auth/logout", { method: "POST" }).catch(() => {});
      setApiToken(null);
      throw new Error("Sesi tidak dapat disimpan. Periksa izin penyimpanan perangkat.");
    }
    setError(""); setUser(result.user);
  }
  async function signOut() {
    await api("/auth/logout", { method: "POST" });
    setApiToken(null); setUser(null);
    await saveToken(null);
  }
  return <AuthContext.Provider value={{ user, loading, error, restore, signIn, signOut, changeServer, setUser }}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is required");
  return value;
}
