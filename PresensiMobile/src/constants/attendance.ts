import { Platform } from "react-native";

export const palette = {
  background: "#F7F8FA",
  white: "#FFFFFF",
  ink: "#202922",
  muted: "#8A918D",
  green: "#33785B",
  greenDark: "#255D45",
  mint: "#EAF3EC",
  line: "#EDF0ED",
  amber: "#B47A32",
  amberLight: "#FBF2E5",
  blue: "#5C7FA1",
  blueLight: "#EDF3FA",
};
export const font = Platform.OS === "web" ? "Manrope, sans-serif" : "Manrope";
export const dateKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export const timeLabel = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
export const dateLabel = (
  value: string,
  options?: Intl.DateTimeFormatOptions,
) =>
  new Intl.DateTimeFormat(
    "id-ID",
    options ?? {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  ).format(new Date(`${value}T12:00:00+07:00`));
export const workModeLabels = { wfo: "Work from Office", wfh: "Work from Home", wfa: "Work from Anywhere" } as const;
export type WorkMode = keyof typeof workModeLabels;
export type AttendanceRecord = {
  id: number;
  date: string;
  checkIn: string;
  checkOut: string | null;
  late: boolean;
  workMode: WorkMode;
  workRequestId: number | null;
};
export type LeaveRequest = {
  id: string;
  type: string;
  date: string;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewNote: string | null;
  reviewer?: { id: number; name: string } | null;
  reviewedAt?: string | null;
  user?: { id: number; name: string };
};
export const leaveStatus = { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak", cancelled: "Dibatalkan" };
export type OfficeSettings = {
  timezone: string; company: string; office: string; startTime: string; endTime: string;
  workDays: number[]; holidays: string[]; latitude: number | null; longitude: number | null;
  radiusMeters: number; maxAccuracyMeters: number; locationConfigured: boolean;
};
export type Dashboard = {
  today: string; serverTime: string; settings: OfficeSettings; todayRecord: AttendanceRecord | null;
  recentRecords: AttendanceRecord[];
  stats: { present: number; leave: number; late: number; absent: number; onTimeRate: number };
  announcements: Announcement[];
  availableWorkModes: WorkMode[];
  todayWorkApproval: { id: string; type: string; reason: string } | null;
};
export type ScheduleMonth = {
  today: string; month: string; settings: OfficeSettings;
  days: { date: string; isWorkDay: boolean; requestType: string | null; nationalHoliday: string | null }[];
  nationalHolidaySource: { official: boolean; url: string | null };
};
export type Announcement = { id: string; category: string; title: string; description: string; date: string; color: string; publishedAt: string };
export type AppNotification = { id: string; readAt: string | null; announcement: Announcement };
export type AttendanceEvidence = {
  uri: string; latitude: number; longitude: number; accuracy: number; capturedAt: string; mocked: boolean;
  workMode?: WorkMode;
};
