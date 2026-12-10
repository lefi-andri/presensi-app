import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Badge, Button, Panel, Txt } from "@/components/attendance-ui";
import { palette as c, type AppNotification } from "@/constants/attendance";
import { useNotifications } from "@/context/notification-context";
import { api, errorMessage } from "@/lib/api";
import { LoadingSkeleton } from "@/components/loading-skeleton";

export default function NotificationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { markRead } = useNotifications();
  const [item, setItem] = useState<AppNotification | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setError(""); setItem(null);
      try {
        const result = await api<{ data: AppNotification }>(`/notifications/${encodeURIComponent(id)}`);
        if (!active) return;
        setItem(result.data);
        await markRead(id);
      } catch (failure) { if (active) setError(errorMessage(failure)); }
    });
    return () => { active = false; };
  }, [id, markRead, attempt]);
  return <View style={{ gap: 18 }}>
    <Button secondary onPress={() => router.replace("/notifikasi")}>Kembali ke notifikasi</Button>
    {!!error && <><Txt accessibilityRole="alert" style={{ color: c.amber }}>{error}</Txt><Button secondary onPress={() => setAttempt(value => value + 1)}>Coba lagi</Button></>}
    {!item && !error && <LoadingSkeleton variant="detail" label="Memuat pengumuman..." />}
    {item && <Panel>
      <Badge>{item.announcement.category}</Badge>
      <Txt style={{ fontSize: 23, fontWeight: "800", lineHeight: 32, marginVertical: 16 }}>{item.announcement.title}</Txt>
      <Txt style={{ lineHeight: 25 }}>{item.announcement.description}</Txt>
      <Txt style={{ color: c.muted, marginTop: 20, fontSize: 11 }}>{item.announcement.date}</Txt>
    </Panel>}
  </View>;
}
