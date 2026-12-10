import "@/global.css";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { Button, Txt } from "@/components/attendance-ui";

function Navigator() {
  const { user, loading, error, restore, changeServer } = useAuth();
  if (loading) return <View style={{ flex: 1, justifyContent: "center", padding: 28 }}><LoadingSkeleton variant="page" label="Memuat akun..." /></View>;
  if (error) return <View style={{ flex: 1, justifyContent: "center", padding: 30, gap: 20 }}><Txt accessibilityRole="alert">{error}</Txt><Button onPress={() => { void restore(); }}>Coba hubungkan kembali</Button><Button secondary onPress={() => { void changeServer(); }}>Ubah URL API dan login ulang</Button></View>;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Protected guard={!!user}><Stack.Screen name="(app)" /></Stack.Protected>
    <Stack.Protected guard={!user}><Stack.Screen name="login" /></Stack.Protected>
  </Stack>;
}
export default function RootLayout() {
  const [loaded, error] = useFonts({ Manrope: require("../../assets/fonts/Manrope.ttf") });
  if (!loaded && !error) return null;
  return <SafeAreaProvider><AuthProvider><StatusBar style="dark" /><Navigator /></AuthProvider></SafeAreaProvider>;
}
