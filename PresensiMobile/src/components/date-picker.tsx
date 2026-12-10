import { useState } from "react";
import { Pressable, View } from "react-native";
import { dateKey, palette as c } from "@/constants/attendance";
import { Button, Dialog, Icon, Txt, s } from "./attendance-ui";
import {
  calendarCells, calendarLabel, canSelectDate, shiftCalendarMonth,
  MAX_CALENDAR_DATE, MIN_CALENDAR_DATE, type CalendarLimits,
} from "@/lib/calendar-dates";

type DatePickerProps = CalendarLimits & {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  monthOnly?: boolean;
};

export function DatePicker({ value, onChange, label, disabled = false, monthOnly = false, ...limits }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => `${(value || dateKey(new Date())).slice(0, 7)}-01`);
  const [choosingMonth, setChoosingMonth] = useState(monthOnly);
  const min = limits.min ?? MIN_CALENDAR_DATE;
  const max = limits.max ?? MAX_CALENDAR_DATE;
  const year = Number(month.slice(0, 4));
  function show() {
    const current = value || dateKey(new Date());
    const bounded = current < min.slice(0, current.length) ? min : current > max.slice(0, current.length) ? max : current;
    setMonth(`${bounded.slice(0, 7)}-01`);
    setChoosingMonth(monthOnly);
    setOpen(true);
  }
  function choose(date: string) {
    if (disabled) return;
    onChange(monthOnly ? date.slice(0, 7) : date);
    setOpen(false);
  }
  function move(delta: number) {
    setMonth(previous => shiftCalendarMonth(previous, delta));
  }
  const previous = shiftCalendarMonth(month, choosingMonth ? -12 : -1);
  const next = shiftCalendarMonth(month, choosingMonth ? 12 : 1);
  const navigationPart = choosingMonth ? 4 : 7;
  const previousDisabled = previous.slice(0, navigationPart) < min.slice(0, navigationPart);
  const nextDisabled = next.slice(0, navigationPart) > max.slice(0, navigationPart);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value ? calendarLabel(value, monthOnly) : "Pilih tanggal"}`} accessibilityState={{ disabled, expanded: open }} disabled={disabled} onPress={show} style={[s.input, s.row, { justifyContent: "space-between", minHeight: 48, opacity: disabled ? 0.5 : 1 }]}>
      <Txt style={{ flexShrink: 1 }}>{value ? calendarLabel(value, monthOnly) : monthOnly ? "Pilih bulan" : "Pilih tanggal"}</Txt>
      <Icon name="calendar" size={20} color={c.green} />
    </Pressable>
    <Dialog visible={open && !disabled} title={label} onClose={() => setOpen(false)}>
      <View style={[s.row, { justifyContent: "space-between", marginBottom: 12 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={choosingMonth ? "Tahun sebelumnya" : "Bulan sebelumnya"} disabled={previousDisabled} accessibilityState={{ disabled: previousDisabled }} onPress={() => move(choosingMonth ? -12 : -1)} style={{ padding: 10, opacity: previousDisabled ? 0.3 : 1, transform: [{ rotate: "180deg" }] }}><Icon name="right" color={c.green} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Pilih bulan dan tahun" onPress={() => setChoosingMonth(true)} style={{ paddingVertical: 10, flexShrink: 1 }}><Txt style={{ color: c.green, fontWeight: "700", textAlign: "center" }}>{choosingMonth ? year : calendarLabel(month, true)}</Txt></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={choosingMonth ? "Tahun berikutnya" : "Bulan berikutnya"} disabled={nextDisabled} accessibilityState={{ disabled: nextDisabled }} onPress={() => move(choosingMonth ? 12 : 1)} style={{ padding: 10, opacity: nextDisabled ? 0.3 : 1 }}><Icon name="right" color={c.green} /></Pressable>
      </View>
      {choosingMonth ? <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 14 }}>
        {Array.from({ length: 12 }, (_, index) => {
          const date = `${year}-${String(index + 1).padStart(2, "0")}-01`;
          const off = date.slice(0, 7) < min.slice(0, 7) || date.slice(0, 7) > max.slice(0, 7);
          const selected = value.slice(0, 7) === date.slice(0, 7);
          return <View key={date} style={{ width: "33.3333%", padding: 3 }}><Pressable accessibilityRole="button" accessibilityLabel={calendarLabel(date, true)} accessibilityState={{ selected, disabled: off }} disabled={off} onPress={() => { if (monthOnly) choose(date); else { setMonth(date); setChoosingMonth(false); } }} style={{ minHeight: 48, paddingVertical: 12, alignItems: "center", borderRadius: 8, backgroundColor: selected ? c.green : c.background, opacity: off ? 0.3 : 1 }}><Txt style={{ fontSize: 11, color: selected ? c.white : c.ink }}>{new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))}</Txt></Pressable></View>;
        })}
      </View> : <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 14 }}>
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map(day => <View key={day} style={{ width: "14.2857%", alignItems: "center", paddingVertical: 8 }}><Txt style={{ fontSize: 10, color: c.muted }}>{day}</Txt></View>)}
        {calendarCells(month).map((date, index) => {
          const off = !date || !canSelectDate(date, limits);
          const selected = date === value;
          return <View key={date ?? `blank-${index}`} style={{ width: "14.2857%", padding: 1 }}>{date && <Pressable accessibilityRole="button" accessibilityLabel={calendarLabel(date)} accessibilityState={{ selected, disabled: off }} disabled={off} onPress={() => choose(date)} style={{ minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: selected ? c.green : c.white, borderWidth: date === dateKey(new Date()) ? 1 : 0, borderColor: c.green, opacity: off ? 0.3 : 1 }}><Txt style={{ color: selected ? c.white : c.ink, fontSize: 12 }}>{Number(date.slice(8))}</Txt></Pressable>}</View>;
        })}
      </View>}
      {!monthOnly && <Txt style={{ color: c.muted, fontSize: 10, marginBottom: 14 }}>Ketuk tanggal untuk memilih. Tanggal abu-abu tidak dapat dipilih. Ketuk judul bulan untuk mengganti bulan dan tahun.</Txt>}
      <Button secondary onPress={() => setOpen(false)}>Batal</Button>
    </Dialog>
  </>;
}
