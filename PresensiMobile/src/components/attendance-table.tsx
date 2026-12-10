import { StyleSheet, useWindowDimensions, View } from "react-native";
import {
  dateLabel,
  palette as c,
  workModeLabels,
  type AttendanceRecord,
} from "@/constants/attendance";
import { Badge, Icon, Txt, s } from "./attendance-ui";

export function AttendanceTable({
  records,
  compact = false,
}: {
  records: AttendanceRecord[];
  compact?: boolean;
}) {
  const { width } = useWindowDimensions();
  const mobile = width < 650;
  return (
    <View>
      {!mobile && (
        <View style={styles.tableHeader}>
          <Txt style={[styles.column, { flex: 1.5 }]}>TANGGAL</Txt>
          <Txt style={styles.column}>MASUK</Txt>
          <Txt style={styles.column}>PULANG</Txt>
          <Txt style={[styles.column, { flex: 1.2 }]}>STATUS</Txt>
        </View>
      )}
      {records.map((record, index) => (
        <View
          key={record.date}
          style={[
            styles.tableRow,
            index === records.length - 1 && { borderBottomWidth: 0 },
            mobile && { gap: 8 },
          ]}
        >
          <View style={{ flex: mobile ? 1.25 : 1.5 }}>
            <Txt style={{ fontWeight: "600", fontSize: 10 }}>
              {dateLabel(record.date, {
                day: "numeric",
                month: "short",
                year: compact ? undefined : "numeric",
              })}
            </Txt>
            <Txt style={{ fontSize: 9, color: c.muted, lineHeight: 16 }}>
              {dateLabel(record.date, { weekday: "long" })}
            </Txt>
            <Txt style={{ fontSize: 9, color: c.green }}>{workModeLabels[record.workMode ?? "wfo"]}</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <View style={[s.row, { gap: 4 }]}>
              {!mobile && <Icon name="login" size={12} color="#82A58B" />}
              <Txt style={{ fontSize: 11, fontWeight: "500" }}>
                {record.checkIn}
              </Txt>
            </View>
            {mobile && <Txt style={{ fontSize: 8, color: c.muted }}>Masuk</Txt>}
          </View>
          <View style={{ flex: 1 }}>
            <View style={[s.row, { gap: 4 }]}>
              {!mobile && <Icon name="logout" size={12} color="#B7A690" />}
              <Txt style={{ fontSize: 11, fontWeight: "500" }}>
                {record.checkOut ?? "--:--"}
              </Txt>
            </View>
            {mobile && (
              <Txt style={{ fontSize: 8, color: c.muted }}>Pulang</Txt>
            )}
          </View>
          <View style={{ flex: mobile ? 1.15 : 1.2 }}>
            <Badge amber={record.late}>
              {record.late ? "Terlambat" : "Tepat waktu"}
            </Badge>
          </View>
        </View>
      ))}
      {records.length === 0 && (
        <View style={{ paddingVertical: 40, alignItems: "center", gap: 10 }}>
          <Icon name="history" size={32} />
          <Txt style={{ color: c.muted }}>
            Belum ada presensi untuk filter ini.
          </Txt>
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F8FAF8",
    borderRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginBottom: 2,
  },
  column: {
    flex: 1,
    fontSize: 8,
    lineHeight: 15,
    color: "#939C94",
    letterSpacing: 0.7,
    fontWeight: "600",
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2EF",
    paddingHorizontal: 10,
    paddingVertical: 13,
  },
});
