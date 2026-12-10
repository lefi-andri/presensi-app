import { Slot } from "expo-router";
import { AttendanceProvider } from "@/context/attendance-context";
import { AppShell } from "@/components/app-shell";
import { NotificationProvider } from "@/context/notification-context";
export default function WorkspaceLayout() {
  return <AttendanceProvider><NotificationProvider><AppShell><Slot /></AppShell></NotificationProvider></AttendanceProvider>;
}
