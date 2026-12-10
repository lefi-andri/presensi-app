import { useRef, useState, type ComponentRef } from "react";
import { Keyboard, TextInput, View } from "react-native";
import { PageHeading } from "@/components/attendance-dashboard";
import { Badge, Button, Panel, SectionTitle, Txt, s } from "@/components/attendance-ui";
import { palette as c } from "@/constants/attendance";
import { useAuth, type MobileUser } from "@/context/auth-context";
import { useAttendance } from "@/context/attendance-context";
import { api, errorMessage } from "@/lib/api";

export default function ProfileScreen() {
  const newPasswordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInput = useRef<ComponentRef<typeof TextInput>>(null);
  const { user, setUser, signOut } = useAuth();
  const { dashboard } = useAttendance();
  const [name, setName] = useState(user?.name ?? "");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function act(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage("");
    try { await action(); } catch (failure) { setMessage(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <>
    <PageHeading title="Profil saya" subtitle="Kelola akun dan keamanan akses presensimu." />
    <View style={{ gap: 22 }}>
      <Panel>
        <SectionTitle>Informasi akun</SectionTitle>
        <Txt style={{ fontSize: 22, fontWeight: "700" }}>{user?.name}</Txt>
        <Txt style={{ color: c.muted }}>{user?.email}</Txt>
        <View style={[s.row, { flexWrap: "wrap", marginVertical: 15 }]}>{user?.roles.map(role => <Badge key={role}>{role}</Badge>)}</View>
        <Txt>ID pengguna: {user?.id}</Txt>
        <Txt>Perusahaan: {dashboard?.settings.company ?? "-"}</Txt>
        <Txt>Kantor: {dashboard?.settings.office ?? "-"}</Txt>
        <Txt>Terdaftar sejak: {user?.joinedAt}</Txt>
      </Panel>
      <Panel>
        <SectionTitle>Ubah nama</SectionTitle>
        <TextInput accessibilityLabel="Nama lengkap" value={name} onChangeText={setName} maxLength={255} style={s.input} editable={!busy} />
        <Button disabled={busy || !name.trim()} onPress={() => { void act(async () => {
          const result = await api<{ data: MobileUser }>("/me", { method: "PATCH", body: { name: name.trim() } });
          setUser(result.data); setMessage("Nama berhasil diperbarui.");
        }); }}>Simpan nama</Button>
      </Panel>
      <Panel>
        <SectionTitle>Ubah password</SectionTitle>
        <Txt>Password saat ini</Txt>
        <TextInput accessibilityLabel="Password saat ini" value={current} onChangeText={setCurrent} secureTextEntry style={s.input} editable={!busy} autoComplete="current-password" autoCapitalize="none" autoCorrect={false} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => newPasswordInput.current?.focus()} />
        <Txt>Password baru (minimal 8 karakter)</Txt>
        <TextInput ref={newPasswordInput} accessibilityLabel="Password baru" value={password} onChangeText={setPassword} secureTextEntry style={s.input} editable={!busy} autoComplete="new-password" autoCapitalize="none" autoCorrect={false} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => confirmationInput.current?.focus()} />
        <Txt>Ulangi password baru</Txt>
        <TextInput ref={confirmationInput} accessibilityLabel="Konfirmasi password baru" value={confirmation} onChangeText={setConfirmation} secureTextEntry style={s.input} editable={!busy} autoComplete="new-password" autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={Keyboard.dismiss} />
        <Button disabled={busy || !current || password.length < 8 || password !== confirmation} onPress={() => { void act(async () => {
          await api("/me/password", { method: "PUT", body: { current_password: current, password, password_confirmation: confirmation } });
          setCurrent(""); setPassword(""); setConfirmation(""); setMessage("Password diperbarui. Sesi perangkat lain telah dicabut.");
        }); }}>Perbarui password</Button>
      </Panel>
      {!!message && <Txt accessibilityRole="alert">{message}</Txt>}
      <Button secondary icon="logout" disabled={busy} onPress={() => { void act(signOut); }}>{busy ? "Memproses..." : "Keluar dari akun"}</Button>
    </View>
  </>;
}
