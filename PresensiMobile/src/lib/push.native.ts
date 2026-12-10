import Constants from "expo-constants";
import { isRunningInExpoGo } from "expo";
import { AppState, Platform } from "react-native";
import { api } from "@/lib/api";
import type { NotificationResponse, DevicePushToken } from "expo-notifications";

type PushCallbacks = { received: () => void; opened: (id: string) => void; status: (message: string, canRetry?: boolean) => void };

export function startPush(callbacks: PushCallbacks) {
  let active = true;
  let registering = false;
  const cleanup: (() => void)[] = [];
  let retry = () => {};
  if (Platform.OS !== "android") return { stop: () => {}, retry };
  if (isRunningInExpoGo()) {
    callbacks.status("Anda memakai Expo Go. Pengumuman dan notifikasi dapat dibaca di aplikasi ini. Notifikasi di layar Android saat aplikasi ditutup memerlukan aplikasi hasil build dengan konfigurasi Firebase.");
    return { stop: () => {}, retry };
  }
  void import("expo-notifications").then(Notifications => {
    if (!active) return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    async function register(requestPermission: boolean, devicePushToken?: DevicePushToken) {
      if (!active || registering) return;
      registering = true;
      try {
        await Notifications.setNotificationChannelAsync("announcements", {
          name: "Pengumuman", importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250], lightColor: "#33785B",
        });
        let permission = await Notifications.getPermissionsAsync();
        if (!permission.granted && permission.canAskAgain && requestPermission) permission = await Notifications.requestPermissionsAsync();
        if (!active) return;
        if (!permission.granted) {
          callbacks.status("Izin notifikasi Android belum aktif. Aktifkan melalui pengaturan aplikasi agar menerima notifikasi di layar Android. Pengumuman tetap dapat dibaca di aplikasi.", permission.canAskAgain);
          return;
        }
        const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
        if (!projectId) throw new Error("Missing project ID");
        const token = (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data;
        if (!active) return;
        await api("/push-devices", { method: "POST", body: { token } });
        if (active) callbacks.status("Notifikasi perangkat Android aktif. Pengumuman baru akan dikirim ke perangkat ini saat tayang.");
      } catch {
        if (active) callbacks.status("Notifikasi perangkat Android belum terhubung. Coba aktifkan kembali atau hubungi admin. Pengumuman tetap dapat dibaca di aplikasi.", true);
      } finally { registering = false; }
    }
    retry = () => { void register(true); };
    function opened(response: NotificationResponse) {
      const id = response.notification.request.content.data?.notificationId;
      if (active && typeof id === "string" && /^\d+$/.test(id)) callbacks.opened(id);
      Notifications.clearLastNotificationResponse();
    }
    const received = Notifications.addNotificationReceivedListener(() => { if (active) callbacks.received(); });
    const response = Notifications.addNotificationResponseReceivedListener(opened);
    const tokenListener = Notifications.addPushTokenListener(token => { void register(false, token); });
    const state = AppState.addEventListener("change", value => { if (value === "active") void register(false); });
    cleanup.push(() => received.remove(), () => response.remove(), () => tokenListener.remove(), () => state.remove());
    const last = Notifications.getLastNotificationResponse();
    if (last) opened(last);
    void register(true);
  }).catch(() => { if (active) callbacks.status("Notifikasi perangkat Android belum tersedia pada versi aplikasi ini. Hubungi admin untuk memperbarui aplikasi. Pengumuman tetap dapat dibaca di aplikasi."); });
  return { stop: () => { active = false; cleanup.forEach(remove => remove()); }, retry: () => retry() };
}
