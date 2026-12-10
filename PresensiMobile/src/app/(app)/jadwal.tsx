import { useEffect, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { PageHeading } from "@/components/attendance-dashboard";
import {
  Badge,
  Button,
  Icon,
  Panel,
  SectionTitle,
  Txt,
  s,
} from "@/components/attendance-ui";
import { useAttendance } from "@/context/attendance-context";
import { dateKey, dateLabel, palette as c, type ScheduleMonth } from "@/constants/attendance";
import { api, errorMessage } from "@/lib/api";
import { LoadingSkeleton } from "@/components/loading-skeleton";

export default function ScheduleScreen() {
  const { dashboard } = useAttendance();
  const today = dashboard?.today ?? dateKey(new Date());
  const [schedule, setSchedule] = useState<ScheduleMonth | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const { width } = useWindowDimensions();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(today);
  const base = new Date(`${today}T12:00:00+07:00`);
  base.setUTCDate(1);
  base.setUTCMonth(base.getUTCMonth() + offset);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth();
  const monthDate = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const monthKey = monthDate.slice(0, 7);
  useEffect(() => {
    let active = true;
    void api<{ data: ScheduleMonth }>(`/work-schedule?month=${monthKey}`).then(result => {
      if (active) { setSchedule(result.data); setError(""); }
    }).catch(failure => { if (active) setError(errorMessage(failure)); });
    return () => { active = false; };
  }, [monthKey, revision]);
  const settings = schedule?.settings;
  function isOff(date: string) {
    return !schedule?.days.find(day => day.date === date)?.isWorkDay;
  }
  function moveMonth(change: number) {
    const target = new Date(`${monthDate}T12:00:00Z`);
    target.setUTCMonth(target.getUTCMonth() + change);
    setSelected(target.toISOString().slice(0, 10));
    setError(""); setOffset(value => value + change);
  }
  const leading = (base.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const weekend = isOff(selected);
  const approved = schedule?.days.find(day => day.date === selected)?.requestType;
  const nationalHoliday = schedule?.days.find(day => day.date === selected)?.nationalHoliday;
  if (error) return <Panel><Txt accessibilityRole="alert" style={{ marginBottom: 15 }}>{error}</Txt><Button onPress={() => { setError(""); setRevision(value => value + 1); }}>Coba muat jadwal kembali</Button></Panel>;
  if (!settings || schedule?.month !== monthKey) return <Panel><LoadingSkeleton variant="calendar" label="Memuat jadwal kerja..." /></Panel>;
  return (
    <>
      <PageHeading
        title="Jadwal kerja"
        subtitle="Kenali ritme kerjamu. Sisakan ruang untuk istirahat."
      />
      <View style={{ alignItems: "flex-start", marginBottom: 20 }}><Button secondary onPress={() => setRevision(value => value + 1)}>Perbarui jadwal</Button></View>
      <View
        style={{ flexDirection: width >= 1180 ? "row" : "column", gap: 22 }}
      >
        <Panel style={{ flex: 1.5 }}>
          <View
            style={[
              s.row,
              { justifyContent: "space-between", marginBottom: 25 },
            ]}
          >
            <Txt style={{ fontWeight: "700", fontSize: 17 }}>
              {dateLabel(monthDate, { month: "long", year: "numeric" })}
            </Txt>
            <View style={s.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bulan sebelumnya"
                onPress={() => moveMonth(-1)}
                style={{ padding: 8, transform: [{ rotate: "180deg" }] }}
              >
                <Icon name="right" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Bulan berikutnya"
                onPress={() => moveMonth(1)}
                style={{ padding: 8 }}
              >
                <Icon name="right" />
              </Pressable>
            </View>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((day) => (
              <View
                key={day}
                style={{
                  width: "14.2857%",
                  alignItems: "center",
                  paddingBottom: 13,
                }}
              >
                <Txt style={{ color: c.muted, fontSize: 11 }}>{day}</Txt>
              </View>
            ))}
            {Array.from({ length: leading + days }, (_, index) => {
              const day = index - leading + 1;
              const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const off = day > 0 && isOff(date);
              const requestType = schedule.days.find(item => item.date === date)?.requestType;
              const holiday = schedule.days.find(item => item.date === date)?.nationalHoliday;
              return (
                <View key={index} style={{ width: "14.2857%", padding: 3 }}>
                  {day > 0 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${dateLabel(date)}${requestType ? `, ${requestType} disetujui` : ""}${holiday ? `, Libur nasional: ${holiday}` : ""}`}
                      accessibilityState={{ selected: selected === date }}
                      onPress={() => setSelected(date)}
                      style={{
                        alignItems: "center",
                        justifyContent: "center",
                        minHeight: 58,
                        borderRadius: 10,
                        backgroundColor:
                          selected === date
                            ? c.green
                            : holiday
                              ? "#FFF0F0"
                              : off
                                ? "#F8F6F2"
                                : "#F6F9F4",
                        borderWidth: 1,
                        borderColor: date === today ? c.green : holiday ? "#E9AAA6" : "transparent",
                      }}
                    >
                      <Txt
                        style={{
                          color:
                            selected === date
                              ? c.white
                              : holiday
                                ? "#B33B36"
                                : requestType
                                  ? c.blue
                                  : off
                                    ? "#B5A590"
                                    : c.ink,
                          fontSize: 12,
                          fontWeight: date === today ? "800" : "500",
                        }}
                      >
                        {day}
                      </Txt>
                      <View
                        style={{
                          width: 4,
                          height: 4,
                          borderRadius: 3,
                          marginTop: 5,
                          backgroundColor:
                            selected === date
                              ? "#CCE3CE"
                              : requestType
                                ? c.blue
                                : off
                                  ? "#D9CDBD"
                                  : "#93AF88",
                        }}
                      />
                      {!!holiday && <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: "#D64B45" }} />}
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
          <View style={[s.row, { marginTop: 23, flexWrap: "wrap", gap: 20 }]}>
            <Badge>Hari kerja</Badge>
            <Badge amber>Hari libur</Badge>
            <Txt style={{ fontSize: 10, color: "#B33B36" }}>● Libur nasional</Txt>
            <Txt style={{ fontSize: 10, color: c.blue }}>● Pengajuan disetujui</Txt>
            <Txt style={{ fontSize: 10, color: c.muted }}>
              Jadwal kantor
            </Txt>
          </View>
          <View style={{ marginTop: 22, gap: 10 }}>
            <Txt style={{ fontWeight: "700" }}>Libur nasional bulan ini</Txt>
            {schedule.days.filter(day => day.nationalHoliday).map(day => <Pressable key={day.date} accessibilityRole="button" onPress={() => setSelected(day.date)} style={{ padding: 12, backgroundColor: "#FFF0F0", borderRadius: 8 }}><Txt style={{ color: "#A93833", fontSize: 12 }}>{dateLabel(day.date, { day: "numeric", month: "long" })} — {day.nationalHoliday}</Txt></Pressable>)}
            {!schedule.days.some(day => day.nationalHoliday) && <Txt style={{ color: c.muted, fontSize: 11 }}>Tidak ada data libur nasional pada bulan ini.</Txt>}
            <Txt style={{ color: c.muted, fontSize: 10 }}>{schedule.nationalHolidaySource?.official ? "Data nasional: Kemenko PMK." : "Tanggal nasional merupakan referensi kalender."} Hari kerja kantor mengikuti pengaturan admin.</Txt>
          </View>
        </Panel>
        <Panel
          style={{
            flex: 1,
            alignSelf: "flex-start",
            width: width >= 1180 ? undefined : "100%",
          }}
        >
          <SectionTitle>Detail jadwal</SectionTitle>
          <Txt style={{ color: c.muted, fontSize: 12, marginBottom: 18 }}>
            {dateLabel(selected)}
          </Txt>
          <Badge amber={weekend}>
            {approved ?? (weekend ? "Hari libur" : "Hari kerja kantor")}
          </Badge>
          {!!nationalHoliday && <View style={{ marginTop: 15, padding: 12, borderRadius: 8, backgroundColor: "#FFF0F0" }}><Txt style={{ color: "#A93833", fontWeight: "700" }}>Libur nasional: {nationalHoliday}</Txt></View>}
          <View style={{ marginVertical: 26, gap: 20 }}>
            <View style={s.row}>
              <Icon name={weekend ? "coffee" : "clock"} color={c.green} />
              <View>
                <Txt style={{ fontSize: 11, color: c.muted }}>
                  {weekend ? "Waktu untuk diri sendiri" : "Jam kerja reguler"}
                </Txt>
                <Txt
                  style={{ fontSize: 20, lineHeight: 32, fontWeight: "700" }}
                >
                  {weekend ? "Selamat beristirahat" : `${settings.startTime} - ${settings.endTime}`}
                </Txt>
              </View>
            </View>
            {!weekend && (
              <>
                <View style={s.row}>
                  <Icon name="coffee" color={c.green} />
                  <View>
                    <Txt style={{ fontSize: 11, color: c.muted }}>
                      Istirahat
                    </Txt>
                    <Txt>Sesuai kebijakan kantor</Txt>
                  </View>
                </View>
                <View style={s.row}>
                  <Icon name="pin" color={c.green} />
                  <View>
                    <Txt style={{ fontSize: 11, color: c.muted }}>
                      Lokasi kerja
                    </Txt>
                    <Txt>{settings.office}</Txt>
                  </View>
                </View>
              </>
            )}
          </View>
          <Txt style={{ color: c.muted, fontSize: 11 }}>
            Jadwal dan hari libur mengikuti konfigurasi kantor di server. Semua waktu ditampilkan dalam WIB.
          </Txt>
          {!!approved && <Txt style={{ color: c.green, marginTop: 12 }}>Pengajuan {approved.toLowerCase()} Anda sudah disetujui untuk tanggal ini.</Txt>}
        </Panel>
      </View>
    </>
  );
}
