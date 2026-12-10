import { router, usePathname, type Href } from "expo-router";
import { useState, type PropsWithChildren } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/auth-context";
import { useAttendance } from "@/context/attendance-context";
import { useNotifications } from "@/context/notification-context";
import { palette as c } from "@/constants/attendance";
import { Button, Dialog, Icon, type IconName, Txt, s } from "./attendance-ui";
import { useKeyboardScroll } from "@/hooks/use-keyboard-scroll";
import { LoadingSkeleton } from "./loading-skeleton";

const navigation: {
  label: string;
  short: string;
  icon: IconName;
  href: Href;
}[] = [
  { label: "Beranda", short: "Beranda", icon: "home", href: "/" },
  {
    label: "Riwayat presensi",
    short: "Riwayat",
    icon: "history",
    href: "/riwayat",
  },
  {
    label: "Pengajuan",
    short: "Pengajuan",
    icon: "request",
    href: "/pengajuan",
  },
  { label: "Jadwal kerja", short: "Jadwal", icon: "calendar", href: "/jadwal" },
  { label: "Profil saya", short: "Profil", icon: "profile", href: "/profil" },
];
export function AppShell({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  const { keyboardVisible, scrollProps } = useKeyboardScroll();
  const { user } = useAuth();
  const { dashboard, loading, error, refresh } = useAttendance();
  const { unreadCount, refresh: refreshNotifications } = useNotifications();
  const initials = user?.name.split(" ").filter(Boolean).slice(0, 2).map(part => part[0]).join("") ?? "";
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const path = usePathname();
  const current = navigation.find((item) => item.href === path) ?? { label: path.startsWith("/notifikasi") ? "Notifikasi" : path === "/pengumuman" ? "Pengumuman" : "Beranda" };
  const [dialog, setDialog] = useState<"help" | null>(null);
  function navItems(mobile: boolean) {
    return navigation.map((item) => {
      const active = path === item.href;
      return (
        <Pressable
          key={item.label}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          onPress={() => router.navigate(item.href)}
          style={({ pressed }) => [
            mobile ? styles.mobileItem : styles.navItem,
            active && !mobile && styles.navActive,
            pressed && { opacity: 0.65 },
          ]}
        >
          <Icon
            name={item.icon}
            size={mobile ? 22 : 20}
            color={active ? c.green : "#939A95"}
          />
          <Txt
            style={{
              fontSize: mobile ? 9 : 12,
              fontWeight: active ? "700" : "500",
              color: active ? c.green : "#858D87",
            }}
          >
            {mobile ? item.short : item.label}
          </Txt>
          {active && !mobile && <View style={styles.activeDot} />}
        </Pressable>
      );
    });
  }
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS !== "web"} keyboardVerticalOffset={insets.top}>
      <View style={styles.app}>
        {desktop && (
          <View style={styles.sidebar}>
            <View style={styles.brand}>
              <View style={styles.brandIcon}>
                <Icon name="check" color="white" size={24} />
              </View>
              <Txt style={styles.brandText}>
                hadir<Txt style={{ color: c.green, fontSize: 32 }}>.</Txt>
              </Txt>
            </View>
            <View style={styles.workspace}>
              <View style={styles.companyIcon}>
                <Icon name="building" color={c.green} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontSize: 11, fontWeight: "700" }}>
                  {dashboard?.settings.company ?? "Workspace"}
                </Txt>
                <Txt style={{ fontSize: 10, color: c.muted }}>
                  Employee workspace
                </Txt>
              </View>
              <Icon name="down" size={15} />
            </View>
            <Txt style={styles.menuLabel}>WORKSPACE</Txt>
            <View style={{ gap: 7 }}>{navItems(false)}</View>
            <View style={{ flex: 1 }} />
            <View style={styles.helpBox}>
              <View style={styles.helpIcon}>
                <Icon name="help" color={c.green} size={23} />
              </View>
              <Txt style={{ fontWeight: "700", fontSize: 12, marginTop: 13 }}>
                Butuh bantuan?
              </Txt>
              <Txt
                style={{
                  fontSize: 10,
                  color: c.muted,
                  lineHeight: 18,
                  marginTop: 4,
                }}
              >
                Tim HR siap membantu{"\n"}hari kerjamu.
              </Txt>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDialog("help")}
                style={[s.row, { marginTop: 13 }]}
              >
                <Txt
                  style={{ fontSize: 10, fontWeight: "700", color: c.green }}
                >
                  Hubungi HR
                </Txt>
                <Icon name="arrow" size={14} color={c.green} />
              </Pressable>
            </View>
            <View style={styles.sidebarFooter}>
              <View style={styles.smallDot} />
              <Txt style={{ fontSize: 9, color: c.muted }}>
                Presensi Karyawan · v1.0
              </Txt>
            </View>
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={[
              styles.header,
              !desktop && { paddingHorizontal: 22, height: 72 },
            ]}
          >
            {desktop ? (
              <View style={s.row}>
                <Txt style={{ fontSize: 11, color: c.muted }}>Workspace</Txt>
                <Icon name="right" size={13} />
                <Txt style={{ fontSize: 11, fontWeight: "600" }}>
                  {current.label}
                </Txt>
              </View>
            ) : (
              <Txt
                style={{ fontSize: 27, fontWeight: "800", letterSpacing: -1.4 }}
              >
                hadir<Txt style={{ color: c.green, fontSize: 27 }}>.</Txt>
              </Txt>
            )}
            <View style={[s.row, { gap: desktop ? 23 : 16 }]}>
              {desktop && (
                <View style={s.row}>
                  <View style={styles.smallDot} />
                  <Txt style={{ fontSize: 10, color: c.muted }}>
                    Selamat bekerja!
                  </Txt>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Notifikasi, ${unreadCount} belum dibaca`}
                onPress={() => {
                  router.navigate("/notifikasi");
                }}
                style={styles.bell}
              >
                <Icon name="bell" size={21} color="#5E6861" />
                {unreadCount > 0 && <View style={styles.notificationDot} />}
              </Pressable>
              <View style={styles.headerDivider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buka profil saya"
                onPress={() => router.navigate("/profil")}
                style={[s.row, { gap: 10 }]}
              >
                <View style={styles.avatar}>
                  <Txt
                    style={{ fontSize: 12, fontWeight: "800", color: c.green }}
                  >
                    {initials}
                  </Txt>
                </View>
                {desktop && (
                  <>
                    <View>
                      <Txt style={{ fontSize: 11, fontWeight: "700" }}>
                        {user?.name}
                      </Txt>
                      <Txt
                        style={{ fontSize: 9, color: c.muted, lineHeight: 16 }}
                      >
                        {user?.roles.join(", ")}
                      </Txt>
                    </View>
                    <Icon name="down" size={15} />
                  </>
                )}
              </Pressable>
            </View>
          </View>
          <ScrollView
            {...scrollProps}
            style={{ flex: 1 }}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void refresh(); void refreshNotifications(); }} />}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingHorizontal: desktop ? 36 : 20,
                paddingTop: desktop ? 31 : 24,
              },
            ]}
          >
            <View
              style={{ width: "100%", maxWidth: 1260, alignSelf: "center" }}
            >
              {!!error && <View style={{ backgroundColor: "#FBF2E5", padding: 15, marginBottom: 20, gap: 10 }}><Txt accessibilityRole="alert">{error}</Txt><Button secondary disabled={loading} onPress={() => { void refresh(); }}>Coba lagi</Button></View>}
              {loading && !dashboard ? <LoadingSkeleton variant="dashboard" label="Memuat data presensi..." /> : children}
              <View style={styles.footer}>
                <Txt style={{ fontSize: 9, color: "#A0A6A1" }}>
                  © 2026 hadir. Semua langkahmu berarti.
                </Txt>
                <View style={s.row}>
                  <View style={[styles.smallDot, { width: 4, height: 4 }]} />
                  <Txt style={{ fontSize: 9, color: "#A0A6A1" }}>
                    Dibuat untuk hari kerja yang lebih baik
                  </Txt>
                </View>
              </View>
            </View>
          </ScrollView>
          {!desktop && !keyboardVisible && (
            <SafeAreaView edges={["bottom"]} style={styles.mobileNav}>
              <View style={{ flexDirection: "row" }}>{navItems(true)}</View>
            </SafeAreaView>
          )}
        </View>
      </View>
      </KeyboardAvoidingView>
      <Dialog
        visible={dialog !== null}
        title="Kami siap membantu"
        onClose={() => setDialog(null)}
      >
        <Txt style={{ color: c.muted, marginBottom: 24 }}>Hubungi admin atau HR perusahaan untuk bantuan akun, jadwal, lokasi kantor, dan pengajuan. Lokasi kerja: {dashboard?.settings.office ?? "belum tersedia"}.</Txt>
        <Button onPress={() => setDialog(null)}>Mengerti</Button>
      </Dialog>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.white },
  app: { flex: 1, flexDirection: "row" },
  sidebar: {
    width: 225,
    paddingHorizontal: 22,
    paddingTop: 35,
    borderRightWidth: 1,
    borderRightColor: c.line,
    backgroundColor: c.white,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingLeft: 10,
    marginBottom: 35,
  },
  brandIcon: {
    width: 31,
    height: 32,
    borderRadius: 10,
    backgroundColor: c.green,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-7deg" }],
  },
  brandText: {
    fontSize: 33,
    fontWeight: "800",
    lineHeight: 43,
    letterSpacing: -1.9,
  },
  workspace: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: c.line,
    padding: 10,
    borderRadius: 9,
    marginBottom: 31,
  },
  companyIcon: {
    backgroundColor: "#F1F5F0",
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
  },
  menuLabel: {
    fontSize: 9,
    fontWeight: "600",
    color: "#A5ABA6",
    letterSpacing: 1.5,
    paddingLeft: 13,
    marginBottom: 14,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 13,
    height: 46,
    borderRadius: 8,
  },
  navActive: { backgroundColor: "#EAF2EB" },
  activeDot: {
    width: 5,
    height: 5,
    backgroundColor: c.green,
    borderRadius: 3,
    marginLeft: "auto",
  },
  helpBox: {
    padding: 17,
    backgroundColor: "#F7F9F5",
    borderRadius: 12,
    marginTop: 60,
  },
  helpIcon: {
    backgroundColor: "#EAF0E5",
    borderRadius: 9,
    height: 35,
    width: 35,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 23,
    paddingLeft: 8,
  },
  smallDot: {
    width: 6,
    height: 6,
    backgroundColor: "#79A285",
    borderRadius: 4,
  },
  header: {
    height: 84,
    backgroundColor: c.white,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
    paddingHorizontal: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bell: { padding: 5 },
  notificationDot: {
    position: "absolute",
    top: 4,
    right: 6,
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#D49A6A",
    borderWidth: 1,
    borderColor: c.white,
  },
  headerDivider: { height: 26, width: 1, backgroundColor: c.line },
  avatar: {
    width: 37,
    height: 37,
    borderRadius: 20,
    backgroundColor: "#E8EFE2",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#F5F7F0",
  },
  scrollContent: {
    paddingBottom: 10,
    flexGrow: 1,
    backgroundColor: c.background,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 26,
  },
  mobileNav: {
    backgroundColor: c.white,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  mobileItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 12,
    minHeight: 63,
  },
});
