import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import {
  dateLabel,
  palette as c,
  timeLabel,
  workModeLabels,
  type WorkMode,
  type Dashboard,
} from "@/constants/attendance";
import { AttendanceCapture } from "./attendance-capture";
import { useAuth } from "@/context/auth-context";
import { useAttendance } from "@/context/attendance-context";
import {
  Badge,
  Button,
  Dialog,
  Icon,
  type IconName,
  Panel,
  SectionTitle,
  Txt,
  s,
} from "./attendance-ui";
import { AttendanceTable } from "./attendance-table";
import { LoadingSkeleton } from "./loading-skeleton";

function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    second: "2-digit",
  })
    .format(now)
    .padStart(2, "0");
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 7 }}>
      <Txt style={styles.clock}>
        {timeLabel(now).replace(":", ".")}
        <Txt style={[styles.clock, { color: "#86A18D" }]}>.{seconds}</Txt>
      </Txt>
      <Txt style={{ color: "#799080", fontSize: 11 }}>WIB</Txt>
    </View>
  );
}
export function PageHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <View style={{ marginBottom: 26 }}>
      <Txt
        style={{
          fontSize: 27,
          lineHeight: 38,
          fontWeight: "700",
          letterSpacing: -1,
        }}
      >
        {title}
      </Txt>
      <Txt style={{ fontSize: 12, color: c.muted, marginTop: 6 }}>
        {subtitle}
      </Txt>
    </View>
  );
}
export default function AttendanceDashboard() {
  const { dashboard, loading } = useAttendance();
  if (!dashboard) return loading ? <LoadingSkeleton variant="dashboard" label="Memuat data presensi..." /> : <Txt>Data presensi belum tersedia. Coba muat kembali.</Txt>;
  return <LoadedDashboard dashboard={dashboard} />;
}
function LoadedDashboard({ dashboard }: { dashboard: Dashboard }) {
  const { width } = useWindowDimensions();
  const wide = width >= 1180;
  const mobile = width < 650;
  const { recordAttendance } = useAttendance();
  const { user } = useAuth();
  const name = user?.name.split(" ")[0] ?? "";
  const records = dashboard.recentRecords;
  const today = dashboard.today;
  const record = dashboard.todayRecord;
  const [selectedMode, setSelectedMode] = useState<WorkMode>("wfo");
  const availableModes = dashboard.availableWorkModes ?? ["wfo"];
  const workMode = record?.workMode ?? (availableModes.includes(selectedMode) ? selectedMode : "wfo");
  const canUseLocation = workMode !== "wfo" || dashboard.settings.locationConfigured;
  const announcements = dashboard.announcements;
  const [captureBusy, setCaptureBusy] = useState(false);
  const [dialog, setDialog] = useState<
    "in" | "out" | "success" | "announcements" | null
  >(null);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<
    string | null
  >(null);
  const [checkedOut, setCheckedOut] = useState(false);
  const monthName = dateLabel(today, { month: "long", year: "numeric" });
  const onTimeRate = dashboard.stats.onTimeRate;
  const shortcuts: {
    label: string;
    note: string;
    icon: IconName;
    color: string;
    bg: string;
    type: string;
  }[] = [
    {
      label: "Ajukan cuti",
      note: "Waktunya rehat sejenak",
      icon: "leaf",
      color: "#6B8B56",
      bg: "#EEF3E8",
      type: "Cuti tahunan",
    },
    {
      label: "Izin & sakit",
      note: "Kabari kondisi kamu",
      icon: "medical",
      color: "#BA8B55",
      bg: "#FAF1E6",
      type: "Izin sakit",
    },
    {
      label: "Dinas luar",
      note: "Tetap produktif di luar",
      icon: "briefcase",
      color: "#708EB6",
      bg: "#EEF2FA",
      type: "Dinas luar",
    },
    {
      label: "Jadwal kerja",
      note: "Atur langkah minggu ini",
      icon: "calendar",
      color: "#9C86AF",
      bg: "#F3EFF8",
      type: "schedule",
    },
  ];
  const stats: {
    label: string;
    value: number;
    icon: IconName;
    color: string;
    bg: string;
  }[] = [
    {
      label: "Hadir",
      value: dashboard.stats.present,
      icon: "checkCircle",
      color: c.green,
      bg: "#EDF4ED",
    },
    {
      label: "Izin / Cuti",
      value: dashboard.stats.leave,
      icon: "request",
      color: c.blue,
      bg: c.blueLight,
    },
    {
      label: "Terlambat",
      value: dashboard.stats.late,
      icon: "clock",
      color: c.amber,
      bg: c.amberLight,
    },
    {
      label: "Tanpa kabar",
      value: dashboard.stats.absent,
      icon: "profile",
      color: "#AC8390",
      bg: "#F9EEF1",
    },
  ];
  const announcement = announcements.find(
    (item) => item.id === selectedAnnouncement,
  );
  return (
    <>
      <View
        style={[
          styles.greeting,
          mobile && { alignItems: "flex-start", gap: 17 },
        ]}
      >
        <View>
          <View style={s.row}>
            <Txt
              style={{
                fontSize: mobile ? 24 : 28,
                lineHeight: 39,
                fontWeight: "700",
                letterSpacing: -1,
              }}
            >
              Halo, {name}! <Txt style={{ fontSize: 25 }}>☀️</Txt>
            </Txt>
          </View>
          <Txt style={{ color: c.muted, fontSize: 12, marginTop: 4 }}>
            Hari baru, kesempatan baru. Yuk, mulai dengan semangat.
          </Txt>
        </View>
        <View style={styles.dateChip}>
          <Icon name="calendar" size={16} color="#7E887E" />
          <Txt style={{ fontSize: 10, fontWeight: "500" }}>
            {dateLabel(today)}
          </Txt>
        </View>
      </View>
      <View style={[styles.heroRow, !wide && { flexDirection: "column" }]}>
        <View
          style={[styles.attendanceCard, { flex: wide ? 1.15 : undefined }]}
        >
          <View pointerEvents="none" style={styles.orbitOne} />
          <View pointerEvents="none" style={styles.orbitTwo} />
          <View pointerEvents="none" style={styles.orbitThree} />
          <View
            style={[
              s.row,
              {
                justifyContent: "space-between",
                marginBottom: 10,
                flexWrap: "wrap",
              },
            ]}
          >
            <View style={s.row}>
              <View style={styles.miniIcon}>
                <Icon name="clock" size={17} color={c.green} />
              </View>
              <Txt style={{ fontSize: 13, fontWeight: "700" }}>
                Presensi hari ini
              </Txt>
            </View>
            <View style={styles.workBadge}>
              <View style={styles.dot} />
              <Txt style={{ fontSize: 9, color: "#52705B", fontWeight: "600" }}>
                {workModeLabels[workMode]}
              </Txt>
            </View>
          </View>
          {!record && <View style={{ marginTop: 15, gap: 10 }}>
            <Txt style={{ color: c.green, fontSize: 11 }}>Mode presensi hari ini</Txt>
            <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>{availableModes.map(mode => <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: workMode === mode }} onPress={() => setSelectedMode(mode)} style={{ paddingHorizontal: 13, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: workMode === mode ? c.green : c.line, backgroundColor: workMode === mode ? c.mint : c.white }}><Txt style={{ color: c.green, fontSize: 11 }}>{mode.toUpperCase()}</Txt></Pressable>)}</View>
            {dashboard.todayWorkApproval ? <Txt style={{ color: c.green, fontSize: 11 }}>{dashboard.todayWorkApproval.type} sudah disetujui untuk hari ini.</Txt> : <Txt style={{ color: c.muted, fontSize: 11 }}>WFH/WFA tersedia setelah pengajuan disetujui untuk hari ini.</Txt>}
            <Button secondary onPress={() => router.push({ pathname: "/pengajuan", params: { type: "Work from home" } })}>Ajukan WFH / WFA</Button>
          </View>}
          {!canUseLocation && <Txt accessibilityRole="alert" style={{ color: c.amber, marginVertical: 10 }}>Koordinat kantor belum diatur oleh admin untuk WFO.</Txt>}
          <LiveClock />
          <View style={[s.row, { marginTop: 5, gap: 5 }]}>
            <Icon name="pin" size={14} color="#78907A" />
            <Txt style={{ color: "#728475", fontSize: 10 }}>
              {workMode === "wfo" ? dashboard.settings.office : workMode === "wfh" ? "Bekerja dari rumah" : "Bekerja dari lokasi pilihan"}
            </Txt>
          </View>
          <View style={styles.timeSlots}>
            <View style={{ flex: 1 }}>
              <View style={s.row}>
                <Icon name="login" size={14} color="#7B8E7D" />
                <Txt style={{ color: "#748377", fontSize: 10 }}>Jam masuk</Txt>
              </View>
              <Txt style={styles.slotTime}>
                {record?.checkIn ?? "-- : --"}
                <Txt style={styles.slotHint}> / {dashboard.settings.startTime}</Txt>
              </Txt>
            </View>
            <View style={styles.slotDivider} />
            <View style={{ flex: 1 }}>
              <View style={s.row}>
                <Icon name="logout" size={14} color="#7B8E7D" />
                <Txt style={{ color: "#748377", fontSize: 10 }}>Jam pulang</Txt>
              </View>
              <Txt style={styles.slotTime}>
                {record?.checkOut ?? "-- : --"}
                <Txt style={styles.slotHint}> / {dashboard.settings.endTime}</Txt>
              </Txt>
            </View>
          </View>
          <View style={[s.row, { gap: 10 }]}>
            <Button
              style={{ flex: 1 }}
              icon={record ? "checkCircle" : "login"}
              disabled={!!record || !canUseLocation}
              onPress={() => setDialog("in")}
            >
              {record ? "Sudah masuk" : mobile ? "Masuk" : "Presensi masuk"}
            </Button>
            <Button
              style={{ flex: 1 }}
              secondary
              icon="logout"
              disabled={!record || !!record.checkOut || !canUseLocation}
              onPress={() => setDialog("out")}
            >
              {record?.checkOut
                ? "Sudah pulang"
                : mobile
                  ? "Pulang"
                  : "Presensi pulang"}
            </Button>
          </View>
          <View
            style={[s.row, { justifyContent: "center", marginTop: 13, gap: 5 }]}
          >
            <Icon
              name={record ? "checkCircle" : "shield"}
              size={12}
              color="#7D927F"
            />
            <Txt style={{ fontSize: 9, color: "#7D927F" }}>
              {record?.checkOut
                ? "Terima kasih untuk kerja kerasmu hari ini."
                : record
                  ? "Presensi masuk tercatat. Semangat bekerja!"
                  : "Siap untuk hari yang produktif? Catat kehadiranmu."}
            </Txt>
          </View>
        </View>
        <Panel style={{ flex: wide ? 1 : undefined, padding: 23 }}>
          <View
            style={[
              s.row,
              { justifyContent: "space-between", marginBottom: 21 },
            ]}
          >
            <Txt style={{ fontSize: 13, fontWeight: "700" }}>
              Ringkasan bulan ini
            </Txt>
            <View style={[s.row, { gap: 5 }]}>
              <Txt style={{ fontSize: 10, color: c.muted }}>{monthName}</Txt>
              <Icon name="calendar" size={13} />
            </View>
          </View>
          <View style={styles.statsGrid}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.stat}>
                <View style={[styles.statIcon, { backgroundColor: stat.bg }]}>
                  <Icon name={stat.icon} size={17} color={stat.color} />
                </View>
                <View>
                  <Txt
                    style={{
                      fontSize: 25,
                      lineHeight: 32,
                      fontWeight: "700",
                      letterSpacing: -1,
                    }}
                  >
                    {stat.value}
                    <Txt
                      style={{
                        color: c.muted,
                        fontSize: 10,
                        fontWeight: "400",
                        letterSpacing: 0,
                      }}
                    >
                      {" "}
                      hari
                    </Txt>
                  </Txt>
                  <Txt style={{ color: c.muted, fontSize: 10 }}>
                    {stat.label}
                  </Txt>
                </View>
              </View>
            ))}
          </View>
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: c.line,
              paddingTop: 17,
              marginTop: 18,
            }}
          >
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Txt style={{ fontSize: 10, color: c.muted }}>
                Ketepatan waktu
              </Txt>
              <Txt style={{ fontSize: 11, color: c.green, fontWeight: "700" }}>
                {onTimeRate}%
              </Txt>
            </View>
            <View style={styles.progress}>
              <View
                style={{
                  height: 5,
                  width: `${onTimeRate}%`,
                  backgroundColor: "#7A9B75",
                  borderRadius: 4,
                }}
              />
            </View>
            <View style={[s.row, { marginTop: 8, gap: 5 }]}>
              <Icon name="leaf" size={12} color="#8C9F7C" />
              <Txt style={{ fontSize: 9, color: "#939D90" }}>
                Langkah kecil, kontribusi besar. Terus semangat!
              </Txt>
            </View>
          </View>
        </Panel>
      </View>
      <View style={{ marginTop: 27 }}>
        <SectionTitle>Akses cepat</SectionTitle>
        <View
          style={[styles.shortcuts, mobile && { flexWrap: "wrap", gap: 11 }]}
        >
          {shortcuts.map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              onPress={() =>
                item.type === "schedule"
                  ? router.navigate("/jadwal")
                  : router.push({
                      pathname: "/pengajuan",
                      params: { type: item.type },
                    })
              }
              style={({ pressed }) => [
                styles.shortcut,
                mobile && { width: "48%", flex: undefined, padding: 15 },
                pressed && { backgroundColor: "#F0F4EE" },
              ]}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: item.bg }]}>
                <Icon name={item.icon} color={item.color} size={21} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontSize: 11, fontWeight: "700" }}>
                  {item.label}
                </Txt>
                <Txt style={{ fontSize: 9, color: c.muted, lineHeight: 16 }}>
                  {item.note}
                </Txt>
              </View>
              {!mobile && <Icon name="right" size={15} color="#AAB0AB" />}
            </Pressable>
          ))}
        </View>
      </View>
      <View style={[styles.bottomRow, !wide && { flexDirection: "column" }]}>
        <Panel
          style={{
            flex: wide ? 1.6 : undefined,
            paddingHorizontal: mobile ? 17 : 23,
          }}
        >
          <SectionTitle
            action="Lihat semua"
            onPress={() => router.navigate("/riwayat")}
          >
            Riwayat presensi
          </SectionTitle>
          <AttendanceTable records={records.slice(0, 4)} compact />
        </Panel>
        <Panel style={{ flex: wide ? 1 : undefined }}>
          <SectionTitle
            action="Semua"
            onPress={() => router.navigate("/pengumuman")}
          >
            Pengumuman
          </SectionTitle>
          {announcements.length === 0 && <Txt style={{ color: c.muted }}>Belum ada pengumuman.</Txt>}
          {announcements.map((item, index) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedAnnouncement(item.id)}
              key={item.id}
              style={[
                styles.announcement,
                index === 0 && {
                  borderBottomWidth: 1,
                  borderBottomColor: c.line,
                  paddingBottom: 18,
                  marginBottom: 18,
                },
              ]}
            >
              <View
                style={[
                  styles.announcementIcon,
                  { backgroundColor: item.color },
                ]}
              >
                <Icon
                  name={index === 0 ? "megaphone" : "coffee"}
                  color={index === 0 ? "#87986B" : "#BE9B79"}
                  size={25}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Txt
                  style={{
                    fontSize: 8,
                    color: index === 0 ? "#83916C" : "#B49777",
                    letterSpacing: 0.8,
                    fontWeight: "700",
                    lineHeight: 15,
                  }}
                >
                  {item.category}
                </Txt>
                <Txt
                  style={{ fontSize: 11, fontWeight: "700", lineHeight: 20 }}
                >
                  {item.title}
                </Txt>
                <Txt
                  numberOfLines={2}
                  style={{
                    fontSize: 9,
                    color: c.muted,
                    lineHeight: 17,
                    marginTop: 2,
                  }}
                >
                  {item.description}
                </Txt>
                <Txt style={{ fontSize: 8, color: "#A7ADA7", marginTop: 7 }}>
                  {item.date}
                </Txt>
              </View>
            </Pressable>
          ))}
        </Panel>
      </View>
      <View style={styles.reminder}>
        <View style={styles.reminderIcon}>
          <Icon name="leaf" size={21} color="#84996B" />
        </View>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontSize: 11, fontWeight: "700", color: "#647653" }}>
            Kerja yang baik dimulai dari diri yang baik.
          </Txt>
          <Txt style={{ fontSize: 10, color: "#98A08D", lineHeight: 18 }}>
            Jangan lupa istirahat sejenak, minum air, dan rayakan progres
            kecilmu hari ini.
          </Txt>
        </View>
        {!mobile && <Txt style={{ fontSize: 28 }}>🌱</Txt>}
      </View>
      <Dialog
        visible={dialog === "in" || dialog === "out" || dialog === "success"}
        title={
          dialog === "success"
            ? "Presensi berhasil!"
            : dialog === "out"
              ? "Selesai bekerja hari ini?"
              : "Siap memulai hari?"
        }
        onClose={() => { if (!captureBusy) setDialog(null); }}
      >
        {dialog === "success" ? (
          <>
            <View style={{ alignItems: "center", padding: 22 }}>
              <View
                style={[
                  styles.statIcon,
                  {
                    width: 65,
                    height: 65,
                    backgroundColor: c.mint,
                    borderRadius: 35,
                  },
                ]}
              >
                <Icon name="checkCircle" size={35} color={c.green} />
              </View>
              <Txt style={{ marginTop: 18, fontWeight: "700", fontSize: 17 }}>
                {checkedOut ? `Terima kasih, ${name}!` : `Selamat bekerja, ${name}!`}
              </Txt>
              <Txt
                style={{ color: c.muted, textAlign: "center", marginTop: 8 }}
              >
                Presensi {checkedOut ? "pulang" : "masuk"} kamu sudah tercatat
                di server dan riwayat presensi.
              </Txt>
            </View>
            <Button onPress={() => setDialog(null)}>Kembali ke beranda</Button>
          </>
        ) : (
          <>
            <Txt style={{ color: c.muted, marginBottom: 20 }}>
              Konfirmasi presensi {dialog === "out" ? "pulang" : "masuk"} untuk{" "}
              {dateLabel(today)}.
            </Txt>
            {(dialog === "in" || dialog === "out") && <AttendanceCapture
              key={`${dialog}-${workMode}`}
              settings={dashboard.settings}
              workMode={workMode}
              onBusy={setCaptureBusy}
              onSubmit={async (evidence) => {
                const isOut = dialog === "out";
                await recordAttendance(isOut, evidence);
                setCheckedOut(isOut);
                setDialog("success");
              }}
            />}

          </>
        )}
      </Dialog>
      <Dialog
        visible={dialog === "announcements" || !!announcement}
        title={announcement ? "Pengumuman tim" : "Semua pengumuman"}
        onClose={() => {
          setDialog(null);
          setSelectedAnnouncement(null);
        }}
      >
        {(announcement ? [announcement] : announcements).map((item) => (
          <View key={item.id} style={{ marginBottom: 24 }}>
            <Badge>{item.category}</Badge>
            <Txt
              style={{
                fontSize: 19,
                fontWeight: "700",
                lineHeight: 28,
                marginVertical: 12,
              }}
            >
              {item.title}
            </Txt>
            <Txt style={{ color: c.muted }}>{item.description}</Txt>
            <Txt style={{ fontSize: 10, color: c.muted, marginTop: 14 }}>
              People & Culture · {item.date}
            </Txt>
          </View>
        ))}
      </Dialog>
    </>
  );
}
const styles = StyleSheet.create({
  greeting: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 27,
    flexWrap: "wrap",
    gap: 15,
  },
  dateChip: {
    backgroundColor: c.white,
    borderColor: "#E7EBE6",
    borderWidth: 1,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  heroRow: { flexDirection: "row", gap: 21 },
  attendanceCard: {
    backgroundColor: "#EAF1E5",
    borderRadius: 17,
    padding: 23,
    borderWidth: 1,
    borderColor: "#E4ECDD",
    overflow: "hidden",
  },
  miniIcon: {
    width: 29,
    height: 29,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#DCE8D7",
  },
  workBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F6F9F1",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
  },
  dot: { width: 5, height: 5, borderRadius: 4, backgroundColor: "#71926F" },
  clock: {
    fontSize: 45,
    lineHeight: 57,
    fontWeight: "600",
    letterSpacing: -1.7,
    fontVariant: ["tabular-nums"],
    color: "#2D4D36",
  },
  timeSlots: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 14,
    paddingVertical: 8,
    paddingHorizontal: 15,
    backgroundColor: "#F8FAF488",
    borderColor: "#FFFFFF80",
    borderWidth: 1,
    borderRadius: 9,
  },
  slotTime: {
    fontSize: 21,
    lineHeight: 29,
    fontWeight: "600",
    marginTop: 3,
    color: "#3C5843",
    fontVariant: ["tabular-nums"],
  },
  slotHint: { fontSize: 9, fontWeight: "400", color: "#92A08D" },
  slotDivider: {
    width: 1,
    height: 35,
    backgroundColor: "#DCE5D6",
    marginHorizontal: 21,
  },
  orbitOne: {
    position: "absolute",
    width: 280,
    height: 280,
    borderWidth: 1,
    borderColor: "#D8E4D2",
    borderRadius: 160,
    top: 19,
    right: -157,
  },
  orbitTwo: {
    position: "absolute",
    width: 330,
    height: 330,
    borderWidth: 1,
    borderColor: "#DDE7D6",
    borderRadius: 180,
    top: -6,
    right: -182,
  },
  orbitThree: {
    position: "absolute",
    width: 225,
    height: 225,
    borderWidth: 1,
    borderColor: "#D8E4D2",
    borderRadius: 140,
    top: 47,
    right: -130,
  },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 24 },
  stat: { width: "50%", flexDirection: "row", alignItems: "center", gap: 12 },
  statIcon: {
    width: 37,
    height: 37,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  progress: {
    width: "100%",
    height: 5,
    backgroundColor: "#F0F3EC",
    borderRadius: 4,
    marginTop: 11,
  },
  shortcuts: { flexDirection: "row", gap: 15 },
  shortcut: {
    flex: 1,
    backgroundColor: c.white,
    borderColor: c.line,
    borderWidth: 1,
    padding: 15,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  shortcutIcon: {
    width: 39,
    height: 43,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomRow: { flexDirection: "row", gap: 21, marginTop: 26 },
  announcement: { flexDirection: "row", gap: 12 },
  announcementIcon: {
    width: 51,
    height: 65,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  reminder: {
    backgroundColor: "#F0F3E9",
    borderWidth: 1,
    borderColor: "#E7ECDD",
    borderRadius: 11,
    paddingHorizontal: 21,
    paddingVertical: 16,
    marginTop: 23,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  reminderIcon: {
    width: 36,
    height: 36,
    borderRadius: 20,
    backgroundColor: "#E4EBD9",
    alignItems: "center",
    justifyContent: "center",
  },
});
