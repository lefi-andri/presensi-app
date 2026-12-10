import { View } from "react-native";
import { Badge, Button, Panel, Txt } from "@/components/attendance-ui";
import { palette as c, type Announcement } from "@/constants/attendance";
import { usePaginated } from "@/hooks/use-paginated";
import { LoadingSkeleton } from "@/components/loading-skeleton";

export default function AnnouncementsScreen() {
  const { items, loading, error, reload, loadMore, hasMore } = usePaginated<Announcement>("/announcements");
  return <View style={{ gap: 18 }}>
    <Txt style={{ fontSize: 25, fontWeight: "800" }}>Pengumuman</Txt>
    <Button secondary onPress={() => { void reload(); }} disabled={loading}>Perbarui pengumuman</Button>
    {!!error && <Txt accessibilityRole="alert" style={{ color: c.amber }}>{error}</Txt>}
    {!loading && !error && items.length === 0 && <Panel><Txt>Belum ada pengumuman.</Txt></Panel>}
    {items.map(item => <Panel key={item.id}>
      <Badge>{item.category}</Badge>
      <Txt style={{ fontSize: 19, lineHeight: 28, fontWeight: "700", marginVertical: 12 }}>{item.title}</Txt>
      <Txt style={{ lineHeight: 24 }}>{item.description}</Txt>
      <Txt style={{ color: c.muted, marginTop: 16, fontSize: 11 }}>{item.date}</Txt>
    </Panel>)}
    {loading && <LoadingSkeleton rows={items.length ? 1 : 3} label="Memuat pengumuman..." />}
    {hasMore && <Button secondary disabled={loading} onPress={() => { void loadMore(); }}>Muat pengumuman berikutnya</Button>}
  </View>;
}
