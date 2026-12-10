import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { useRef, useState } from "react";
import { Image, Linking, View } from "react-native";
import { type AttendanceEvidence, type OfficeSettings, type WorkMode, workModeLabels, palette as c } from "@/constants/attendance";
import { errorMessage } from "@/lib/api";
import { Button, Txt } from "./attendance-ui";

export function AttendanceCapture({ settings, workMode, onSubmit, onBusy }: {
  settings: OfficeSettings;
  workMode: WorkMode;
  onSubmit: (evidence: AttendanceEvidence) => Promise<void>;
  onBusy: (busy: boolean) => void;
}) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [evidence, setEvidence] = useState<AttendanceEvidence | null>(null);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");
  const busyRef = useRef(false);
  async function capture() {
    if (busyRef.current || !ready) return;
    busyRef.current = true; setBusy(true); onBusy(true); setError("");
    try {
      const access = await Location.requestForegroundPermissionsAsync();
      if (!access.granted) throw new Error("Izin lokasi diperlukan. Aktifkan lokasi presisi di pengaturan aplikasi.");
      setStage("Mencari lokasi GPS...");
      const location = await new Promise<Location.LocationObject>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("GPS belum tersedia. Pastikan lokasi aktif, lalu coba di area terbuka.")), 20000);
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).then(resolve, reject).finally(() => clearTimeout(timeout));
      });
      if (location.mocked) throw new Error("Lokasi simulasi tidak dapat digunakan untuk presensi.");
      if (location.coords.accuracy === null || location.coords.accuracy > settings.maxAccuracyMeters) throw new Error("GPS belum akurat. Pindah ke area terbuka dan coba lagi.");
      setStage("Mengambil selfie...");
      const photo = await camera.current?.takePictureAsync({ quality: 0.5, exif: false });
      if (!photo) throw new Error("Selfie gagal diambil. Coba kembali.");
      setEvidence({
        uri: photo.uri, latitude: location.coords.latitude, longitude: location.coords.longitude,
        accuracy: location.coords.accuracy, capturedAt: new Date(location.timestamp).toISOString(), mocked: location.mocked ?? false,
        workMode,
      });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { busyRef.current = false; setBusy(false); onBusy(false); setStage(""); }
  }
  async function send() {
    if (!evidence || busyRef.current) return;
    busyRef.current = true; setBusy(true); onBusy(true); setError(""); setStage("Mengirim presensi...");
    try { await onSubmit(evidence); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { busyRef.current = false; setBusy(false); onBusy(false); setStage(""); }
  }
  if (workMode === "wfo" && !settings.locationConfigured) return <Txt accessibilityRole="alert">Koordinat kantor belum diatur. Hubungi admin untuk mengisi lokasi kantor.</Txt>;
  return <View style={{ gap: 14 }}>
    <Txt style={{ fontWeight: "700", color: c.green }}>{workModeLabels[workMode]}</Txt>
    <Txt style={{ color: c.muted }}>{workMode === "wfo" ? `Pastikan wajah terlihat jelas dan kamu berada di ${settings.office}, dalam radius ${settings.radiusMeters} meter.` : "Presensi jarak jauh memakai persetujuan untuk hari ini. Ambil GPS dan selfie dari lokasi kerja Anda; radius kantor tidak diterapkan."}</Txt>
    {!permission?.granted ? <>
      <Button onPress={() => { void requestPermission().catch(failure => setError(errorMessage(failure))); }}>Izinkan kamera selfie</Button>
      {permission && !permission.canAskAgain && <Button secondary onPress={() => { void Linking.openSettings().catch(() => setError("Buka pengaturan perangkat untuk mengaktifkan kamera.")); }}>Buka pengaturan izin</Button>}
    </> : evidence ? <>
      <Image source={{ uri: evidence.uri }} style={{ width: "100%", height: 260, borderRadius: 12 }} resizeMode="cover" />
      <Txt style={{ fontSize: 11 }}>GPS: {evidence.latitude.toFixed(6)}, {evidence.longitude.toFixed(6)} · Akurasi ±{Math.round(evidence.accuracy)} m</Txt>
      <Button disabled={busy} onPress={() => { void send(); }}>{busy ? stage : "Kirim presensi"}</Button>
      <Button secondary disabled={busy} onPress={() => { setEvidence(null); setReady(false); setError(""); }}>Ambil ulang GPS dan selfie</Button>
    </> : <>
      <CameraView ref={camera} facing="front" mirror mode="picture" style={{ width: "100%", height: 280, borderRadius: 12 }} onCameraReady={() => setReady(true)} onMountError={() => { setReady(false); setError("Kamera tidak tersedia. Pastikan kamera tidak digunakan aplikasi lain."); }} />
      <Button disabled={busy || !ready} onPress={() => { void capture(); }}>{busy ? stage : "Ambil GPS dan selfie"}</Button>
    </>}
    {!!error && <Txt accessibilityRole="alert" style={{ color: "#B45952" }}>{error}</Txt>}
    <Txt style={{ fontSize: 10, color: c.muted }}>GPS dan foto dikirim untuk bukti presensi. Waktu dan jarak ditentukan oleh server.</Txt>
  </View>;
}
