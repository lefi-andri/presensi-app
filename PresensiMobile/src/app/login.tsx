import { useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Panel, Txt, s } from "@/components/attendance-ui";
import { palette as c } from "@/constants/attendance";
import { useAuth } from "@/context/auth-context";
import { DEFAULT_API_URL, errorMessage, getApiUrl, normalizeApiUrl } from "@/lib/api";
import { useKeyboardScroll } from "@/hooks/use-keyboard-scroll";
export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { keyboardVisible, scrollProps } = useKeyboardScroll();
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [apiUrl, setApiUrl] = useState(getApiUrl);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const normalized = normalizeApiUrl(apiUrl);
      setApiUrl(normalized);
      await signIn(email, password, normalized);
    }
    catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS !== "web"} keyboardVerticalOffset={insets.top}>
      <ScrollView {...scrollProps} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: keyboardVisible ? "flex-start" : "center", padding: 24, paddingBottom: 40 }}>
        <Panel style={{ width: "100%", maxWidth: 450, alignSelf: "center", gap: 12 }}>
          <Txt style={{ fontSize: 38, color: c.green, fontWeight: "800" }}>hadir.</Txt>
          <Txt style={{ fontSize: 22, fontWeight: "700" }}>Masuk ke workspace</Txt>
          <Txt style={{ color: c.muted, marginBottom: 15 }}>Gunakan akun karyawan untuk mencatat kehadiran.</Txt>
          <Txt>URL API</Txt>
          <TextInput accessibilityLabel="URL API" value={apiUrl} onChangeText={setApiUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" autoComplete="off" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => emailInput.current?.focus()} placeholder="http://192.168.1.10:8000/api/v1" style={s.input} editable={!busy} />
          <Txt style={{ color: c.muted, fontSize: 11 }}>Untuk HP, isi IP komputer pada Wi-Fi yang sama. Contoh: http://192.168.1.10:8000/api/v1. Alamat akan disimpan saat menekan Masuk.</Txt>
          {Platform.OS !== "web" && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?=[:/]|$)/i.test(apiUrl.trim()) && <Txt style={{ color: "#B45952", fontSize: 11 }}>localhost menunjuk HP ini, bukan komputer server. Ganti dengan IP komputer Anda.</Txt>}
          <Button secondary disabled={busy} onPress={() => { setApiUrl(DEFAULT_API_URL); setError(""); }}>Gunakan URL bawaan</Button>
          <Txt>Email</Txt>
          <TextInput ref={emailInput} accessibilityLabel="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordInput.current?.focus()} style={s.input} editable={!busy} />
          <Txt>Password</Txt>
          <TextInput ref={passwordInput} accessibilityLabel="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" autoCapitalize="none" autoCorrect={false} returnKeyType="go" style={s.input} editable={!busy} onSubmitEditing={() => { void submit(); }} />
          {!!error && <Txt accessibilityRole="alert" style={{ color: "#B45952" }}>{error}</Txt>}
          <Button disabled={busy || !apiUrl.trim() || !email.trim() || !password} onPress={() => { void submit(); }}>{busy ? "Menghubungkan..." : "Masuk"}</Button>
          <View style={{ marginTop: 10 }}><Txt style={{ color: c.muted, fontSize: 11 }}>Belum memiliki akun atau lupa password? Hubungi admin perusahaan.</Txt></View>
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
