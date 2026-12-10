import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, TextInput, useWindowDimensions, View } from "react-native";
import { PageHeading } from "@/components/attendance-dashboard";
import {
  Badge,
  Button,
  Dialog,
  Icon,
  Panel,
  SectionTitle,
  Txt,
  s,
} from "@/components/attendance-ui";
import { dateKey, dateLabel, leaveStatus, type LeaveRequest, palette as c } from "@/constants/attendance";
import { useAuth } from "@/context/auth-context";
import { usePaginated } from "@/hooks/use-paginated";
import { api, errorMessage } from "@/lib/api";
import { useAttendance } from "@/context/attendance-context";
import { DatePicker } from "@/components/date-picker";
import { LoadingSkeleton } from "@/components/loading-skeleton";

const types = ["Cuti tahunan", "Izin sakit", "Izin pribadi", "Dinas luar", "Work from home", "Work from anywhere"];
export default function RequestScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  return (
    <RequestForm key={params.type ?? "default"} initialType={params.type} />
  );
}
function RequestForm({ initialType }: { initialType?: string }) {
  const { width } = useWindowDimensions();
  const { dashboard, refresh } = useAttendance();
  const { user } = useAuth();
  const list = usePaginated<LeaveRequest>("/leave-requests");
  const requests = list.items;
  const reviews = usePaginated<LeaveRequest>(user?.canReview ? "/leave-reviews" : null);
  const [busy, setBusy] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError("");
    try { await action(); await Promise.all([list.reload(), reviews.reload(), refresh()]); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  const [type, setType] = useState(
    initialType && types.includes(initialType) ? initialType : types[0],
  );
  const [date, setDate] = useState(dashboard?.today ?? dateKey(new Date()));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const category = type.startsWith("Work from") ? "remote" : type === "Cuti tahunan" ? "cuti" : type === "Dinas luar" ? "dinas" : "izin";
  const activeTypes = category === "remote" ? ["Work from home", "Work from anywhere"] : category === "izin" ? ["Izin pribadi", "Izin sakit"] : [type];
  const menus = [
    { title: "Ajukan Cuti", note: "Rencanakan waktu istirahat", icon: "leaf" as const, type: "Cuti tahunan", category: "cuti" },
    { title: "Izin & Sakit", note: "Izin pribadi atau sakit", icon: "medical" as const, type: "Izin pribadi", category: "izin" },
    { title: "Dinas Luar", note: "Keperluan di luar kantor", icon: "briefcase" as const, type: "Dinas luar", category: "dinas" },
    { title: "WFH & WFA", note: "Ajukan kerja jarak jauh", icon: "home" as const, type: "Work from home", category: "remote" },
  ];
  const title = menus.find(item => item.category === category)?.title ?? "Ajukan Cuti";
  async function submit() {
    if (busy) return;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(`${date}T12:00:00+07:00`)) ||
      dateKey(new Date(`${date}T12:00:00+07:00`)) !== date
    ) {
      setError("Masukkan tanggal valid dengan format YYYY-MM-DD.");
      return;
    }
    if (date < (dashboard?.today ?? dateKey(new Date()))) {
      setError("Tanggal pengajuan tidak boleh sebelum hari ini.");
      return;
    }
    if (reason.trim().length < 10) {
      setError("Tuliskan alasan pengajuan minimal 10 karakter.");
      return;
    }
    await perform(async () => {
      await api("/leave-requests", { method: "POST", body: { type, date, reason: reason.trim() } });
      setReason(""); setSuccess(true);
    });
  }
  return (
    <>
      <PageHeading
        title="Pengajuan"
        subtitle="Rencanakan waktu istirahat dan kebutuhan kerjamu di sini."
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 22 }}>
        {menus.map(item => <Pressable key={item.category} accessibilityRole="button" accessibilityState={{ selected: category === item.category, disabled: busy }} disabled={busy} onPress={() => { setType(item.type); setError(""); }} style={{ width: width < 650 ? "48%" : "23%", padding: 15, gap: 8, borderRadius: 12, borderWidth: 1, borderColor: category === item.category ? c.green : c.line, backgroundColor: category === item.category ? c.mint : c.white }}>
          <Icon name={item.icon} color={c.green} /><Txt style={{ fontWeight: "700" }}>{item.title}</Txt><Txt style={{ color: c.muted, fontSize: 10 }}>{item.note}</Txt>
        </Pressable>)}
        <Pressable accessibilityRole="button" onPress={() => router.push("/jadwal")} style={{ width: width < 650 ? "48%" : "23%", padding: 15, gap: 8, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.white }}><Icon name="calendar" color={c.green} /><Txt style={{ fontWeight: "700" }}>Jadwal Kerja</Txt><Txt style={{ color: c.muted, fontSize: 10 }}>Lihat jadwal dan libur kantor</Txt></Pressable>
      </View>
      {!!error && <Txt accessibilityRole="alert" style={{ color: "#B45952", marginBottom: 15 }}>{error}</Txt>}
      <View
        style={{
          flexDirection: width >= 1180 ? "row" : "column",
          gap: 22,
          alignItems: "flex-start",
        }}
      >
        <Panel style={{ flex: 1, width: "100%" }}>
          <SectionTitle>{title}</SectionTitle>
          <Txt style={{ color: c.muted, fontSize: 11, marginBottom: 15 }}>Pengajuan berlaku untuk satu hari kerja dan menunggu persetujuan admin atau manager.</Txt>
          <Txt style={s.label}>Jenis pengajuan</Txt>
          <View
            style={[
              s.row,
              { flexWrap: "wrap", marginTop: 10, marginBottom: 23 },
            ]}
          >
            {activeTypes.map((item) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: type === item }}
                key={item}
                disabled={busy}
                onPress={() => setType(item)}
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                  borderWidth: 1,
                  borderRadius: 8,
                  borderColor: type === item ? c.green : c.line,
                  backgroundColor: type === item ? c.mint : c.white,
                }}
              >
                <Txt
                  style={{
                    fontSize: 11,
                    color: type === item ? c.green : c.muted,
                  }}
                >
                  {item}
                </Txt>
              </Pressable>
            ))}
          </View>
          <Txt style={s.label}>Tanggal {category === "cuti" ? "cuti" : category === "dinas" ? "dinas luar" : category === "remote" ? "WFH / WFA" : "izin / sakit"}</Txt>
          <DatePicker
            label="Tanggal pengajuan"
            value={date}
            disabled={busy}
            onChange={setDate}
            min={dashboard?.today ?? dateKey(new Date())}
            workDays={dashboard?.settings.workDays}
            holidays={dashboard?.settings.holidays}
          />
          <Txt style={s.label}>{category === "dinas" ? "Tujuan dan keperluan dinas" : category === "remote" ? "Lokasi dan rencana kerja" : "Alasan pengajuan"}</Txt>
          <TextInput
            accessibilityLabel="Alasan pengajuan"
            value={reason}
            editable={!busy}
            onChangeText={setReason}
            placeholder={category === "dinas" ? "Tuliskan lokasi tujuan dan keperluan dinas..." : category === "remote" ? "Tuliskan lokasi, alasan, dan rencana pekerjaan..." : "Ceritakan alasan pengajuanmu..."}
            placeholderTextColor={c.muted}
            multiline
            maxLength={500}
            textAlignVertical="top"
            style={[s.input, { minHeight: 120 }]}
          />
          <Button icon="plus" disabled={busy} onPress={() => { void submit(); }}>
            {busy ? "Memproses..." : "Kirim pengajuan"}
          </Button>
          <Txt style={{ color: c.muted, fontSize: 10, marginTop: 12 }}>
            Pengajuan tersimpan di server dan menunggu persetujuan admin atau manager.
          </Txt>
        </Panel>
        <View style={{ flex: 1, width: "100%", gap: 20 }}>
          <Panel style={{ backgroundColor: "#EEF3E9", borderColor: "#E5EBDD" }}>
            <View style={s.row}>
              <Icon name={category === "cuti" ? "leaf" : category === "izin" ? "medical" : "briefcase"} color={c.green} />
              <Txt style={{ fontWeight: "700" }}>{category === "cuti" ? "Rencanakan cuti bersama tim" : category === "izin" ? "Kabari kondisi dan kebutuhanmu" : category === "remote" ? "Tunggu persetujuan sebelum presensi" : "Jelaskan tujuan dinasmu"}</Txt>
            </View>
            <Txt style={{ fontSize: 12, color: "#7E8B78", marginTop: 12 }}>
              {category === "cuti" ? "Diskusikan rencana cuti bersama tim. Pilih tanggal pada hari kerja kantor." : category === "izin" ? "Pilih izin pribadi atau izin sakit, lalu tuliskan alasan yang jelas agar pengajuan dapat ditinjau." : category === "remote" ? "Setelah disetujui untuk tanggal tersebut, pilih WFH/WFA pada Beranda saat presensi. GPS dan selfie tetap wajib; radius kantor berlaku untuk WFO." : "Sertakan lokasi tujuan dan keperluan dinas pada alasan pengajuan. Dinas yang disetujui akan muncul pada jadwalmu."}
            </Txt>
          </Panel>
          <Panel>
            <SectionTitle action="Perbarui" onPress={() => { void list.reload(); }}>Riwayat pengajuan</SectionTitle>
            {list.loading && <LoadingSkeleton rows={requests.length ? 1 : 3} label="Memuat pengajuan..." />}
            {!!list.error && <Txt accessibilityRole="alert">{list.error}</Txt>}
            {!list.loading && !list.error && requests.length === 0 ? (
              <View
                style={{ alignItems: "center", gap: 10, paddingVertical: 24 }}
              >
                <Icon name="request" size={34} color="#B9C8B9" />
                <Txt style={{ fontWeight: "600" }}>Belum ada pengajuan</Txt>
                <Txt style={{ fontSize: 11, color: c.muted }}>
                  Pengajuan barumu akan muncul di sini.
                </Txt>
              </View>
            ) : (
              requests.map((item) => (
                <View
                  key={item.id}
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: c.line,
                    paddingVertical: 17,
                    gap: 7,
                  }}
                >
                  <View style={[s.row, { justifyContent: "space-between" }]}>
                    <Txt style={{ fontWeight: "700", fontSize: 12 }}>
                      {item.type}
                    </Txt>
                    <Badge amber={item.status !== "approved"}>{leaveStatus[item.status]}</Badge>
                  </View>
                  <Txt style={{ color: c.muted, fontSize: 10 }}>
                    {dateLabel(item.date)}
                  </Txt>
                  <Txt style={{ fontSize: 12 }}>{item.reason}</Txt>
                  {!!item.reviewNote && <Txt style={{ color: c.muted }}>Catatan: {item.reviewNote}</Txt>}
                  {!!item.reviewer && <Txt style={{ color: c.muted, fontSize: 10 }}>Diproses oleh {item.reviewer.name}</Txt>}
                  {item.status === "pending" && <Button secondary disabled={busy} onPress={() => setCancelling(item)}>Batalkan pengajuan</Button>}
                </View>
              ))
            )}
            {list.hasMore && <Button secondary disabled={list.loading} onPress={() => { void list.loadMore(); }}>Muat pengajuan berikutnya</Button>}
          </Panel>
        </View>
      </View>
      {user?.canReview && <Panel style={{ marginTop: 22 }}>
        <SectionTitle action="Perbarui" onPress={() => { void reviews.reload(); }}>Persetujuan pengajuan tim</SectionTitle>
        <Txt style={{ color: c.muted, marginBottom: 12 }}>Admin dan manager dapat memproses pengajuan pegawai lain.</Txt>
        {!!reviews.error && <Txt accessibilityRole="alert">{reviews.error}</Txt>}
        {reviews.loading && <LoadingSkeleton rows={reviews.items.length ? 1 : 3} label="Memuat pengajuan tim..." />}
        {!reviews.loading && !reviews.error && reviews.items.length === 0 && <Txt>Tidak ada pengajuan yang menunggu persetujuan.</Txt>}
        {reviews.items.map(item => <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingVertical: 18, gap: 10 }}>
          <Txt style={{ fontWeight: "700" }}>{item.user?.name} - {item.type}</Txt>
          <Txt>{dateLabel(item.date)}</Txt><Txt>{item.reason}</Txt>
          <TextInput accessibilityLabel={`Catatan untuk ${item.user?.name ?? "pegawai"}`} placeholder="Catatan keputusan (opsional)" editable={!busy} value={reviewNotes[item.id] ?? ""} onChangeText={value => setReviewNotes(previous => ({ ...previous, [item.id]: value }))} maxLength={500} style={s.input} />
          <View style={s.row}>
            {(["approved", "rejected"] as const).map(status => <Button key={status} secondary={status === "rejected"} disabled={busy} onPress={() => { void perform(async () => {
              await api(`/leave-reviews/${item.id}`, { method: "PATCH", body: { status, review_note: reviewNotes[item.id] || null } });
              setReviewNotes(previous => ({ ...previous, [item.id]: "" }));
            }); }}>{status === "approved" ? "Setujui" : "Tolak"}</Button>)}
          </View>
        </View>)}
        {reviews.hasMore && <Button secondary disabled={reviews.loading} onPress={() => { void reviews.loadMore(); }}>Muat pengajuan tim berikutnya</Button>}
      </Panel>}
      <Dialog visible={!!cancelling} title="Batalkan pengajuan?" onClose={() => { if (!busy) setCancelling(null); }}>
        {cancelling && <Txt style={{ marginBottom: 20 }}>Batalkan {cancelling.type.toLowerCase()} untuk {dateLabel(cancelling.date)}?</Txt>}
        <Button disabled={busy} onPress={() => { if (cancelling) void perform(async () => { await api(`/leave-requests/${cancelling.id}`, { method: "DELETE" }); setCancelling(null); }); }}>{busy ? "Memproses..." : "Ya, batalkan pengajuan"}</Button>
      </Dialog>
      <Dialog
        visible={success}
        title="Pengajuan berhasil dibuat"
        onClose={() => setSuccess(false)}
      >
        <View style={{ alignItems: "center", paddingVertical: 20, gap: 17 }}>
          <Icon name="checkCircle" color={c.green} size={45} />
          <Txt style={{ color: c.muted, textAlign: "center" }}>
            Pengajuan {type.toLowerCase()} untuk {dateLabel(date)} tersimpan di
            server dengan status menunggu persetujuan.
          </Txt>
        </View>
        <Button onPress={() => setSuccess(false)}>
          Lihat riwayat pengajuan
        </Button>
      </Dialog>
    </>
  );
}
