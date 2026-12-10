import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { type AttendanceRecord, type AttendanceEvidence, type Dashboard } from "@/constants/attendance";
import { api, errorMessage } from "@/lib/api";
import { createAttendanceForm } from "@/lib/attendance-form";

type AttendanceContextValue = {
  dashboard: Dashboard | null; loading: boolean; error: string;
  refresh: () => Promise<void>;
  recordAttendance: (checkout: boolean, evidence: AttendanceEvidence) => Promise<void>;
};
const AttendanceContext = createContext<AttendanceContextValue | null>(null);
export function AttendanceProvider({ children }: PropsWithChildren) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    try {
      const result = await api<{ data: Dashboard }>("/dashboard");
      if (current === generation.current) { setDashboard(result.data); setError(""); }
    } catch (failure) {
      if (current === generation.current) setError(errorMessage(failure));
    } finally { if (current === generation.current) setLoading(false); }
  }, []);
  const invalidate = useCallback(() => { ++generation.current; }, []);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) void refresh(); });
    const listener = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    const interval = setInterval(() => { void refresh(); }, 60000);
    return () => { active = false; invalidate(); listener.remove(); clearInterval(interval); };
  }, [refresh, invalidate]);
  async function recordAttendance(checkout: boolean, evidence: AttendanceEvidence) {
    const form = await createAttendanceForm(evidence);
    const result = await api<{ data: AttendanceRecord }>(`/attendances/check-${checkout ? "out" : "in"}`, { method: "POST", form });
    if (!result?.data || typeof result.data.id !== "number" || typeof result.data.date !== "string") {
      throw new Error("Respons presensi tidak valid. Periksa Riwayat sebelum mencoba mengirim presensi lagi.");
    }
    const { data } = result;
    setDashboard(previous => previous ? { ...previous, todayRecord: data, recentRecords: [data, ...previous.recentRecords.filter(item => item.date !== data.date)].slice(0, 5) } : previous);
    await refresh();
  }
  return <AttendanceContext.Provider value={{ dashboard, loading, error, refresh, recordAttendance }}>{children}</AttendanceContext.Provider>;
}
export function useAttendance() {
  const value = useContext(AttendanceContext);
  if (!value) throw new Error("AttendanceProvider is required");
  return value;
}
