import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { router } from "expo-router";
import { api } from "@/lib/api";
import { startPush } from "@/lib/push";
import { useAuth } from "@/context/auth-context";
import { useAttendance } from "@/context/attendance-context";

const NotificationContext = createContext<{
  unreadCount: number; pushStatus: string; canRetryPush: boolean; refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>; markAllRead: () => Promise<void>; retryPush: () => void;
} | null>(null);

export function NotificationProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const { refresh: refreshDashboard } = useAttendance();
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushStatus, setPushStatus] = useState("");
  const [canRetryPush, setCanRetryPush] = useState(false);
  const generation = useRef(0);
  const push = useRef<ReturnType<typeof startPush> | null>(null);
  const invalidate = useCallback(() => { ++generation.current; }, []);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    try {
      const result = await api<{ unreadCount: number }>("/notifications?page=1");
      if (current === generation.current) setUnreadCount(result.unreadCount);
    } catch { /* The inbox screen displays request errors and offers retry. */ }
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) void refresh(); });
    push.current = startPush({
      received: () => { void refresh(); void refreshDashboard(); },
      opened: id => { void refresh(); void refreshDashboard(); router.push({ pathname: "/notifikasi/[id]", params: { id } }); },
      status: (message, canRetry = false) => { setPushStatus(message); setCanRetryPush(canRetry); },
    });
    const listener = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    const interval = setInterval(() => { void refresh(); }, 60000);
    const connection = push.current;
    return () => { active = false; invalidate(); connection.stop(); push.current = null; listener.remove(); clearInterval(interval); };
  }, [user?.id, refresh, refreshDashboard, invalidate]);
  const markRead = useCallback(async (id: string) => {
    await api(`/notifications/${id}/read`, { method: "PATCH" });
    await refresh();
  }, [refresh]);
  const markAllRead = useCallback(async () => {
    await api("/notifications/read-all", { method: "PATCH" });
    await refresh();
  }, [refresh]);
  return <NotificationContext.Provider value={{ unreadCount, pushStatus, canRetryPush, refresh, markRead, markAllRead, retryPush: () => push.current?.retry() }}>{children}</NotificationContext.Provider>;
}
export function useNotifications() {
  const value = useContext(NotificationContext);
  if (!value) throw new Error("NotificationProvider is required");
  return value;
}
