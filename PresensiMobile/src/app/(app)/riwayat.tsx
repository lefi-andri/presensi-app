import { useState } from "react";
import { Pressable, View } from "react-native";
import { AttendanceTable } from "@/components/attendance-table";
import { PageHeading } from "@/components/attendance-dashboard";
import { Button, Panel, Txt, s } from "@/components/attendance-ui";
import { dateKey, palette as c, type AttendanceRecord } from "@/constants/attendance";
import { usePaginated } from "@/hooks/use-paginated";
import { DatePicker } from "@/components/date-picker";
import { LoadingSkeleton } from "@/components/loading-skeleton";

export default function HistoryScreen() {
  const [filter, setFilter] = useState("Semua");
  const [input, setInput] = useState(dateKey(new Date()).slice(0, 7));
  const [month, setMonth] = useState(input);
  const [validation, setValidation] = useState("");
  const list = usePaginated<AttendanceRecord>(`/attendances${month ? `?month=${month}` : ""}`);
  const filtered = list.items.filter(record => filter === "Semua" || (filter === "Terlambat" ? record.late : !record.late));
  return <>
    <PageHeading title="Riwayat presensi" subtitle="Data kehadiran yang tersimpan di server, dalam WIB." />
    <Panel>
      <View style={[s.row, { gap: 12, flexWrap: "wrap", marginBottom: 18 }]}>
        <View style={{ minWidth: 210 }}><DatePicker label="Bulan riwayat" value={input} onChange={setInput} monthOnly disabled={list.loading} /></View>
        <Button disabled={list.loading} onPress={() => {
          if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input)) { setValidation("Gunakan format YYYY-MM."); return; }
          setValidation(""); if (month === input) void list.reload(); else setMonth(input);
        }}>Tampilkan</Button>
        <Button secondary disabled={list.loading} onPress={() => { setMonth(""); setValidation(""); }}>Semua bulan</Button>
      </View>
      {!!validation && <Txt accessibilityRole="alert">{validation}</Txt>}
      <View style={[s.row, { flexWrap: "wrap", marginBottom: 18 }]}>
        {["Semua", "Tepat waktu", "Terlambat"].map(item => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === filter }} onPress={() => setFilter(item)} style={{ padding: 10, backgroundColor: filter === item ? c.mint : c.background, borderRadius: 8 }}><Txt style={{ color: filter === item ? c.green : c.muted }}>{item}</Txt></Pressable>)}
      </View>
      <Txt style={{ color: c.muted, marginBottom: 12, fontSize: 11 }}>{list.items.length} dari {list.meta?.total ?? 0} data dimuat. Filter status berlaku pada data yang dimuat.</Txt>
      {!!list.error && <Txt accessibilityRole="alert" style={{ color: "#B45952" }}>{list.error}</Txt>}
      {(!list.loading || filtered.length > 0) && <AttendanceTable records={filtered} />}
      {list.loading && <LoadingSkeleton rows={filtered.length ? 1 : 3} label="Memuat riwayat..." />}
      <View style={{ gap: 10, marginTop: 18 }}>
        {list.hasMore && <Button disabled={list.loading} onPress={() => { void list.loadMore(); }}>Muat lebih banyak</Button>}
        <Button secondary disabled={list.loading} onPress={() => { void list.reload(); }}>Perbarui riwayat</Button>
      </View>
    </Panel>
  </>;
}
