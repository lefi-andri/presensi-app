import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Button, Panel, Txt } from "@/components/attendance-ui";
import { palette as c, type AppNotification } from "@/constants/attendance";
import { useNotifications } from "@/context/notification-context";
import { api, errorMessage } from "@/lib/api";
import { LoadingSkeleton } from "@/components/loading-skeleton";

type InboxPage = { data: AppNotification[]; current_page: number; last_page: number };
export default function NotificationsScreen() {
  const { unreadCount, pushStatus, canRetryPush, refresh, markAllRead, retryPush } = useNotifications();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [page, setPage] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const invalidate = useCallback(() => { ++generation.current; }, []);
  const load = useCallback(async (number = 1) => {
    const current = ++generation.current;
    setLoading(true); setError("");
    try {
      const result = await api<InboxPage>(`/notifications?page=${number}`);
      if (current !== generation.current) return;
      setItems(previous => number === 1 ? result.data : [...previous, ...result.data.filter(item => !previous.some(old => old.id === item.id))]);
      setPage(result.current_page); setLastPage(result.last_page);
      void refresh();
    } catch (failure) { if (current === generation.current) setError(errorMessage(failure)); }
    finally { if (current === generation.current) setLoading(false); }
  }, [refresh]);
  // Refresh the visible inbox when the server reports a change in unread count.
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) void load(); });
    const listener = AppState.addEventListener("change", state => { if (state === "active") void load(); });
    return () => { active = false; invalidate(); listener.remove(); };
  }, [load, invalidate, unreadCount]);
  async function readAll() {
    setLoading(true);
    try { await markAllRead(); await load(); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { setLoading(false); }
  }
  return <View style={{ gap: 18 }}>
    <Txt style={{ fontSize: 25, fontWeight: "800" }}>Notifikasi</Txt>
    <Txt style={{ color: c.muted }}>{unreadCount} pengumuman belum dibaca</Txt>
    {!!pushStatus && <Panel><Txt style={{ fontWeight: "700", marginBottom: 8 }}>Notifikasi perangkat</Txt><Txt style={{ lineHeight: 22 }}>{pushStatus}</Txt>{canRetryPush && <View style={{ marginTop: 12 }}><Button secondary onPress={retryPush}>Coba aktifkan notifikasi Android</Button></View>}</Panel>}
    <View style={{ gap: 10 }}><Button secondary disabled={loading} onPress={() => { void load(); }}>Perbarui notifikasi</Button>{unreadCount > 0 && <Button secondary disabled={loading} onPress={() => { void readAll(); }}>Tandai semua dibaca</Button>}</View>
    {!!error && <Txt accessibilityRole="alert" style={{ color: c.amber }}>{error}</Txt>}
    {!loading && !error && items.length === 0 && <Panel><Txt>Belum ada notifikasi. Pengumuman baru akan muncul di sini saat tayang.</Txt></Panel>}
    {items.map(item => <Pressable accessibilityRole="button" accessibilityLabel={`${item.readAt ? "Sudah dibaca" : "Belum dibaca"}: ${item.announcement.title}`} key={item.id} onPress={() => router.push({ pathname: "/notifikasi/[id]", params: { id: item.id } })}>
      <Panel style={{ borderColor: item.readAt ? c.line : c.green }}>
        {!item.readAt && <Txt style={{ color: c.green, fontSize: 10, fontWeight: "800", marginBottom: 8 }}>BARU</Txt>}
        <Txt style={{ fontSize: 16, fontWeight: "700", lineHeight: 24 }}>{item.announcement.title}</Txt>
        <Txt numberOfLines={3} style={{ color: c.muted, lineHeight: 22, marginTop: 8 }}>{item.announcement.description}</Txt>
        <Txt style={{ color: c.muted, fontSize: 11, marginTop: 12 }}>{item.announcement.date}</Txt>
      </Panel>
    </Pressable>)}
    {loading && <LoadingSkeleton rows={items.length ? 1 : 3} label="Memuat notifikasi..." />}
    {page < lastPage && page > 0 && <Button secondary disabled={loading} onPress={() => { void load(page + 1); }}>Muat notifikasi berikutnya</Button>}
    <Button secondary onPress={() => router.navigate("/pengumuman")}>Lihat semua pengumuman</Button>
  </View>;
}
